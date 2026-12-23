import { readModelCardHistory, summarizeHubCommits } from './spark-model-cards.js';
import { classifyRepositoryCommits } from './spark-repository-activity.js';

const ORIGIN = 'https://huggingface.co';
const OWNER = 'XHToken';
const TYPES = { model: 'models', dataset: 'datasets', space: 'spaces' };
const KINDS = Object.keys(TYPES);
const MAX_PAGES = 20;
const DISCUSSION_LIMIT = 400;
const CACHE_MS = 10 * 60_000;
const idPattern = /^[a-z\d][a-z\d._-]{0,63}\/[a-z\d][a-z\d._-]{0,127}$/i;
const handlePattern = /^[a-z\d](?:[a-z\d._-]{0,62}[a-z\d])?$/i;
const lower = (value) => typeof value === 'string' ? value.toLowerCase() : '';
const repoKey = (type, id) => type + ':' + lower(id);
const encodedID = (id) => id.split('/').map(encodeURIComponent).join('/');
const getDate = (value) => typeof value === 'string' && Number.isFinite(Date.parse(value))
  ? new Date(value).toISOString().slice(0, 10)
  : null;
const downloadCount = (value) => Number.isSafeInteger(value) && value >= 0 ? value : null;
const within = (date, { from, to }) => date && (!from || date >= from) && date <= to;
const webPath = (type, id) => '/' + (type === 'model' ? '' : TYPES[type] + '/') + encodedID(id);

export function isHuggingFaceHandle(value) {
  return typeof value === 'string' && handlePattern.test(value);
}

function repoListURL(type, owner, fields = []) {
  const query = new URLSearchParams({ author: owner, limit: '100' });
  for (const field of fields) query.append('expand[]', field);
  return '/api/' + TYPES[type] + '?' + query;
}

async function readPages(get, initial) {
  let next = initial;
  const items = [];
  const seen = new Set();
  for (let page = 0; next && page < MAX_PAGES && !seen.has(next); page += 1) {
    seen.add(next);
    try {
      const response = await get(next);
      if (!Array.isArray(response.data)) throw new Error('Expected a Hub repository list');
      items.push(...response.data);
      next = response.next;
    } catch (error) {
      if (!items.length) throw error;
      return { items, complete: false };
    }
  }
  return { items, complete: !next };
}

async function settleInBatches(items, fn, size = 8) {
  const results = [];
  for (let i = 0; i < items.length; i += size) {
    results.push(...await Promise.allSettled(items.slice(i, i + size).map(fn)));
  }
  return results;
}

function collect(results) {
  return {
    items: results.flatMap((result) => result.status === 'fulfilled' ? result.value.items : []),
    complete: results.every((result) => result.status === 'fulfilled' && result.value.complete),
    available: results.some((result) => result.status === 'fulfilled'),
  };
}

async function readOfficialCatalog(get) {
  const results = await Promise.allSettled(KINDS.map(async (type) => {
    const result = await readPages(get, repoListURL(type, OWNER));
    return { complete: result.complete, items: result.items.flatMap((item) =>
      idPattern.test(item.id) && lower(item.id).startsWith(lower(OWNER) + '/') && item.private !== true && item.disabled !== true
        ? [{ type, id: item.id }] : []) };
  }));
  const models = results[KINDS.indexOf('model')];
  return {
    ...collect(results),
    modelsAvailable: models.status === 'fulfilled',
    modelsComplete: models.status === 'fulfilled' && models.value.complete,
  };
}

async function readDiscussionList(get, repo) {
  const base = '/api/' + TYPES[repo.type] + '/' + encodedID(repo.id) + '/discussions';
  const items = [];
  for (let page = 0; page < MAX_PAGES; page += 1) {
    try {
      const { data } = await get(base + '?p=' + page);
      if (!Array.isArray(data.discussions) || !Number.isInteger(data.count) || !Number.isInteger(data.start)) {
        throw new Error('Invalid Hub discussion page');
      }
      for (const thread of data.discussions) {
        if (thread.isPullRequest || !Number.isInteger(thread.num) || thread.num < 1) continue;
        items.push({
          path: base + '/' + thread.num,
          url: ORIGIN + webPath(repo.type, repo.id) + '/discussions/' + thread.num,
          title: typeof thread.title === 'string' ? thread.title.slice(0, 160) : '',
          date: getDate(thread.createdAt),
          opener: lower(thread.author?.name),
          comments: thread.numComments,
        });
      }
      if (data.start + data.discussions.length >= data.count) return { items, complete: true };
      if (!data.discussions.length) break;
    } catch (error) {
      if (page === 0) throw error;
      break;
    }
  }
  return { items, complete: false };
}

async function readDiscussions(get, catalog) {
  const lists = collect(await settleInBatches(catalog.items, (repo) => readDiscussionList(get, repo)));
  const threads = [...new Map(lists.items.map((item) => [item.path, item])).values()];
  const withReplies = threads.filter((item) => item.comments > 1 || !Number.isInteger(item.comments))
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || a.path.localeCompare(b.path));
  const replies = await settleInBatches(withReplies.slice(0, DISCUSSION_LIMIT), async (item) => {
    const { data } = await get(item.path);
    if (!Array.isArray(data.events)) throw new Error('Invalid Hub discussion events');
    return [item.path, data.events.flatMap((event, index) => {
      if (index === 0 || event.type !== 'comment' || event.data?.hidden || event.data?.isReport) return [];
      const user = lower(event.author?.name);
      const date = getDate(event.createdAt);
      return user && date ? [{ user, date }] : [];
    })];
  });
  const byThread = new Map(replies.flatMap((result) => result.status === 'fulfilled' ? [result.value] : []));
  return {
    items: threads.map((thread) => ({ ...thread, replies: byThread.get(thread.path) ?? [] })),
    available: lists.available,
    complete: catalog.complete && lists.complete && withReplies.length <= DISCUSSION_LIMIT &&
      replies.every((result) => result.status === 'fulfilled'),
  };
}

function modelRefs(item) {
  const refs = [];
  for (const source of [item.models, item.cardData?.base_model, item.cardData?.model, item.cardData?.models]) {
    if (Array.isArray(source)) refs.push(...source);
    else if (typeof source === 'string') refs.push(source);
  }
  for (const tag of item.tags ?? []) {
    if (typeof tag === 'string' && tag.startsWith('base_model:')) refs.push(tag.split(':').at(-1));
  }
  return [...new Set(refs.filter((ref) => typeof ref === 'string' && idPattern.test(ref)))];
}

function findOwnProjects(resources, official, user, range) {
  const owned = resources.items.filter((item) => idPattern.test(item.id) && lower(item.id).startsWith(user + '/') &&
    item.private !== true && item.disabled !== true);
  const ownedModels = new Map(owned.filter(({ type }) => type === 'model').map((item) => [lower(item.id), item]));
  const bases = new Map(official.items.filter(({ type }) => type === 'model').map(({ id }) => [lower(id), id]));

  function resolveBase(id, visited = new Set()) {
    const key = lower(id);
    if (bases.has(key)) return bases.get(key);
    if (visited.has(key)) return null;
    const model = ownedModels.get(key);
    if (!model) return null;
    const path = new Set(visited).add(key);
    for (const ref of modelRefs(model)) {
      const base = resolveBase(ref, path);
      if (base) return base;
    }
    return null;
  }

  const projects = [];
  let missingDate = false;
  for (const item of owned) {
    const base = modelRefs(item).map((id) => resolveBase(id, new Set([lower(item.id)]))).find(Boolean);
    if (!base) continue;
    const date = getDate(item.createdAt);
    if (!date) { missingDate = true; continue; }
    if (!within(date, range)) continue;
    const format = ['gguf', 'mlx', 'onnx', 'coreml', 'executorch', 'tflite']
      .find((tag) => item.tags?.includes(tag));
    projects.push({
      id: item.id, type: item.type, format, base, date,
      url: ORIGIN + webPath(item.type, item.id),
      downloads30d: item.type === 'model' ? downloadCount(item.downloads) : null,
      downloadsAllTime: item.type === 'model' ? downloadCount(item.downloadsAllTime) : null,
    });
  }
  const unique = [...new Map(projects.map((item) => [repoKey(item.type, item.id), item])).values()]
    .sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
  return {
    count: resources.available && official.available ? unique.length : null,
    complete: resources.complete && official.complete && !missingDate,
    items: unique,
  };
}

function summarizeLikes(result, catalog, range) {
  if (result.status === 'rejected' || !catalog.available) return { count: null, complete: false };
  const targets = new Set(catalog.items.map(({ type, id }) => repoKey(type, id)));
  const liked = new Set();
  let missingDate = false;
  for (const item of result.value.items) {
    const key = repoKey(item.repo?.type, item.repo?.name);
    if (!targets.has(key)) continue;
    const date = getDate(item.createdAt);
    if (!date) missingDate = true;
    if (within(date, range)) liked.add(key);
  }
  return { count: liked.size, complete: catalog.complete && result.value.complete && !missingDate };
}

function summarizeDiscussions(index, user, range) {
  let opened = 0;
  let replies = 0;
  const threads = [];
  if (!index.available) return { count: null, opened, replies, complete: false, highlights: [] };
  for (const thread of index.items) {
    const isOpener = thread.opener === user && within(thread.date, range);
    if (isOpener) opened += 1;
    const dates = thread.replies.filter((reply) => reply.user === user && within(reply.date, range)).map(({ date }) => date);
    replies += dates.length;
    if (isOpener) dates.push(thread.date);
    if (dates.length) threads.push({ title: thread.title, date: dates.sort().at(-1), url: thread.url });
  }
  threads.sort((a, b) => b.date.localeCompare(a.date) || a.url.localeCompare(b.url));
  return { count: threads.length, opened, replies, complete: index.complete, highlights: threads.slice(0, 2) };
}

export function createSparkEcosystemReader(fetcher = (...args) => fetch(...args)) {
  let cache;
  function makeGet(signal) {
    return async (path, { resolveUserCase = false } = {}) => {
      const url = new URL(path, ORIGIN);
      if (url.origin !== ORIGIN || !url.pathname.startsWith('/api/')) throw new Error('Invalid Hugging Face API URL');
      const options = { signal, headers: { Accept: 'application/json' }, redirect: 'error', cache: 'no-store' };
      let response = await fetcher(url, resolveUserCase ? { ...options, redirect: 'manual' } : options);
      if (resolveUserCase && [301, 302, 303, 307, 308].includes(response.status)) {
        const location = response.headers.get('location');
        const destination = location ? new URL(location, url) : null;
        const handle = destination?.pathname.match(/^\/api\/users\/([^/]+)\/overview$/)?.[1];
        // The Hub redirects case variants to the canonical profile. Follow only that profile.
        if (!destination || destination.origin !== ORIGIN || destination.username || destination.password ||
            destination.search || destination.hash || !isHuggingFaceHandle(handle) ||
            destination.pathname === url.pathname || lower(destination.pathname) !== lower(url.pathname)) {
          throw new Error('Unexpected Hugging Face profile redirect');
        }
        response = await fetcher(destination, options);
      }
      if (!response.ok) {
        const error = new Error('Hugging Face request returned ' + response.status);
        error.statusCode = response.status;
        throw error;
      }
      const link = response.headers.get('link')?.match(/<([^>]+)>;\s*rel=["']?next\b/i)?.[1];
      return { data: await response.json(), next: link ? new URL(link, url).href : null };
    };
  }

  function getIndex(refresh) {
    if (!cache || (!cache.pending && (refresh || cache.expiresAt < Date.now()))) {
      const entry = { expiresAt: Date.now() + CACHE_MS, pending: 1 };
      const get = makeGet(AbortSignal.timeout(32_000));
      entry.catalog = readOfficialCatalog(get);
      entry.discussions = entry.catalog.then((catalog) => readDiscussions(get, catalog)).then((discussions) => {
        if (!discussions.complete) entry.expiresAt = Date.now() + 30_000;
        return discussions;
      }).finally(() => {
        entry.pending -= 1;
      });
      cache = entry;
    }
    return cache;
  }

  function getCommitIndex(entry, legacyModelCards) {
    const field = legacyModelCards ? 'modelCards' : 'repositoryActivity';
    if (!entry[field]) {
      entry.pending += 1;
      entry[field] = entry.catalog.then(async (catalog) => {
        const repos = legacyModelCards ? catalog.items.filter(({ type }) => type === 'model') : catalog.items;
        const signal = AbortSignal.timeout(28_000);
        const get = makeGet(signal);
        const readReadme = async (path) => {
          const response = await fetcher(new URL(path, ORIGIN), { signal, redirect: 'error', cache: 'no-store' });
          if (!response.ok) throw new Error('Hugging Face README unavailable');
          return response.text();
        };
        const results = await settleInBatches(repos, async ({ type, id }) => {
          if (legacyModelCards) return readModelCardHistory(fetcher, id, signal);
          const apiPath = '/api/' + TYPES[type] + '/' + encodedID(id);
          const history = await readPages(get, apiPath + '/commits/main');
          return classifyRepositoryCommits({ get, readReadme, history, apiPath, webPath: ORIGIN + webPath(type, id), repo: id });
        }, 8);
        const histories = collect(results);
        const catalogAvailable = legacyModelCards ? catalog.modelsAvailable : catalog.available;
        const catalogComplete = legacyModelCards ? catalog.modelsComplete : catalog.complete;
        const complete = catalogComplete && histories.complete;
        if (!complete) entry.expiresAt = Math.min(entry.expiresAt, Date.now() + 30_000);
        return {
          ...histories,
          available: catalogAvailable && (!repos.length || histories.available),
          complete,
          covered: results.filter((result) => result.status === 'fulfilled' && result.value.complete).length,
          scope: repos.length,
        };
      }).finally(() => {
        entry.pending -= 1;
      });
    }
    return entry[field];
  }

  return async (login, range, { legacyModelCards = false, refresh = false } = {}) => {
    const get = makeGet(AbortSignal.timeout(18_000));
    const userPath = '/api/users/' + encodeURIComponent(login) + '/overview';
    const { data: profile } = await get(userPath, { resolveUserCase: true });
    if (profile?.type !== 'user' || !isHuggingFaceHandle(profile.user) || lower(profile.user) !== lower(login)) {
      const error = new Error('Hugging Face user not found');
      error.statusCode = 404;
      throw error;
    }
    const user = lower(profile.user);
    const index = getIndex(refresh);
    const [likeResults, resources, catalog, discussions, commitIndex] = await Promise.all([
      Promise.allSettled([readPages(get, '/api/users/' + encodeURIComponent(profile.user) + '/likes')]),
      Promise.allSettled(KINDS.map(async (type) => {
        const fields = type === 'model' ? ['cardData', 'tags', 'createdAt', 'downloads', 'downloadsAllTime'] :
          type === 'space' ? ['models', 'cardData', 'createdAt'] : ['cardData', 'tags', 'createdAt'];
        const result = await readPages(get, repoListURL(type, profile.user, fields));
        return { complete: result.complete, items: result.items.map((item) => ({ ...item, type })) };
      })).then(collect),
      index.catalog,
      index.discussions,
      getCommitIndex(index, legacyModelCards),
    ]);
    return {
      login: profile.user,
      name: typeof profile.fullname === 'string' && profile.fullname.trim()
        ? profile.fullname.trim().slice(0, 100) : profile.user,
      avatar: publicHfAvatar(profile.avatarUrl),
      from: range.from,
      to: range.to,
      scopeCount: catalog.items.length,
      observedAt: new Date().toISOString(),
      likes: summarizeLikes(likeResults[0], catalog, range),
      discussion: summarizeDiscussions(discussions, user, range),
      projects: findOwnProjects(resources, catalog, user, range),
      [legacyModelCards ? 'modelCards' : 'repositoryActivity']: summarizeHubCommits(commitIndex, user, range),
    };
  };
}

function publicHfAvatar(value) {
  if (typeof value !== 'string' || !value || value.length > 1200) return null;
  try {
    const url = new URL(value, ORIGIN);
    if (url.username || url.password || url.port || url.protocol !== 'https:') return null;
    const onHub = url.hostname === 'huggingface.co' && url.pathname.startsWith('/avatars/');
    const onCdn = url.hostname === 'cdn-avatars.huggingface.co' && url.pathname.startsWith('/v1/');
    return onHub || onCdn ? url.href : null;
  } catch {
    return null;
  }
}
