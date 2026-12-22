const YEAR = '2026';
const DAY_MS = 86_400_000;
const THREAD_LIMIT = 18;
const PAGE_SIZE = 100;
const SEARCH_LIMIT = 1_000;
const KINDS = ['commit', 'pr', 'issue'];

const day = (value) => new Date(value).toISOString().slice(0, 10);
const shiftDay = (value, offset) => day(Date.parse(value) + offset * DAY_MS);

function isDay(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && Number.isFinite(Date.parse(value)) && day(value) === value;
}

export function parseContributorCardRequest(query, now = new Date()) {
  const login = typeof query.login === 'string' ? query.login.trim().replace(/^@/, '').toLowerCase() : '';
  if (!/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/.test(login)) return null;

  const period = query.period ?? YEAR;
  const today = day(now);
  if (period === YEAR) return { login, period, from: YEAR + '-01-01', to: [today, YEAR + '-12-31'].sort()[0] };
  if (period === 'all') return { login, period, from: null, to: today };
  if (period === 'custom' && isDay(query.from) && isDay(query.to) && query.from <= query.to && query.to <= today) {
    return { login, period, from: query.from, to: query.to };
  }
  return null;
}

function countKinds() {
  return Object.fromEntries(KINDS.map((kind) => [kind, 0]));
}

function getBuckets(events, from, to) {
  const first = from ?? events[0]?.date ?? to;
  const spanDays = (Date.parse(to) - Date.parse(first)) / DAY_MS + 1;
  const unit = spanDays <= 31 ? 'day' : spanDays <= 400 ? 'month' : spanDays <= 1_460 ? 'quarter' : 'year';
  const bucketKey = (value) => {
    if (unit === 'year') return value.slice(0, 4);
    if (unit === 'quarter') return value.slice(0, 4) + '-Q' + Math.ceil(Number(value.slice(5, 7)) / 3);
    if (unit === 'month') return value.slice(0, 7);
    return value;
  };
  const buckets = new Map();
  let cursor = new Date(first + 'T00:00:00Z');
  if (unit !== 'day') cursor.setUTCDate(1);
  if (unit === 'quarter') cursor.setUTCMonth(Math.floor(cursor.getUTCMonth() / 3) * 3);
  if (unit === 'year') cursor.setUTCMonth(0);
  while (day(cursor) <= to) {
    const key = bucketKey(day(cursor));
    buckets.set(key, { key, ...countKinds() });
    if (unit === 'day') cursor = new Date(cursor.getTime() + DAY_MS);
    else cursor.setUTCMonth(cursor.getUTCMonth() + (unit === 'year' ? 12 : unit === 'quarter' ? 3 : 1));
  }
  for (const event of events) {
    const bucket = buckets.get(bucketKey(event.date));
    if (bucket) bucket[event.kind] += 1;
  }
  return { unit, buckets: [...buckets.values()] };
}

function summarize(events, range) {
  const counts = countKinds();
  const repositories = new Map();
  const activeDays = [...new Set(events.map(({ date }) => date))];
  let previous = null;
  let streak = 0;
  let longestStreak = 0;
  for (const current of activeDays) {
    streak = previous && shiftDay(previous, 1) === current ? streak + 1 : 1;
    longestStreak = Math.max(longestStreak, streak);
    previous = current;
  }
  for (const event of events) {
    counts[event.kind] += 1;
    repositories.set(event.repo, (repositories.get(event.repo) ?? 0) + 1);
  }
  return {
    counts,
    total: events.length,
    activeDays: activeDays.length,
    longestStreak,
    repoCount: repositories.size,
    topRepos: [...repositories].map(([repo, count]) => ({ repo, count }))
      .sort((a, b) => b.count - a.count || a.repo.localeCompare(b.repo)).slice(0, 3),
    chart: getBuckets(events, range.from, range.to),
    first: events[0] ?? null,
    latest: events.length > 1 ? events.at(-1) : null,
  };
}

const dateFilter = (key, from, to) => from ? key + ':' + from + '..' + to : key + ':<=' + to;

async function collectSearch(fetchJson, kind, prefix, from, to, depth = 0) {
  const dateKey = kind === 'commits' ? 'author-date' : 'created';
  const query = encodeURIComponent(prefix + ' ' + dateFilter(dateKey, from, to));
  const base = '/search/' + kind + '?q=' + query + '&per_page=' + PAGE_SIZE;
  const first = await fetchJson(base + '&page=1');
  if (first.total_count > SEARCH_LIMIT && depth < 3) {
    const lower = Date.parse(from ?? '1900-01-01');
    const upper = Date.parse(to);
    if (upper > lower) {
      const mid = day(Math.floor((lower + upper) / (2 * DAY_MS)) * DAY_MS);
      const parts = await Promise.all([
        collectSearch(fetchJson, kind, prefix, from, mid, depth + 1),
        collectSearch(fetchJson, kind, prefix, shiftDay(mid, 1), to, depth + 1),
      ]);
      return { items: parts.flatMap((part) => part.items), complete: parts.every((part) => part.complete) };
    }
  }
  const length = Math.ceil(Math.min(first.total_count, SEARCH_LIMIT) / PAGE_SIZE);
  const pages = await Promise.allSettled(Array.from({ length: Math.max(0, length - 1) },
    (_, index) => fetchJson(base + '&page=' + (index + 2))));
  const items = [...first.items];
  let complete = !first.incomplete_results && first.total_count <= SEARCH_LIMIT;
  for (const page of pages) {
    if (page.status === 'fulfilled') items.push(...page.value.items);
    if (page.status === 'rejected' || page.value.incomplete_results) complete = false;
  }
  return { items, complete: complete && items.length === first.total_count };
}

function readActivity(kind, item, repoMap, from, to) {
  const commit = kind === 'commits';
  const repo = repoMap.get((commit ? item.repository?.full_name : item.repository_url?.split('/').slice(-2).join('/'))?.toLowerCase());
  const timestamp = commit ? item.commit?.author?.date : item.created_at;
  if (!repo || !timestamp || !Number.isFinite(Date.parse(timestamp))) return null;
  const date = day(timestamp);
  if ((from && date < from) || date > to) return null;
  const sha = commit ? item.sha : null;
  if (commit ? !/^[a-f\d]{40}$/i.test(sha) : !Number.isInteger(item.number)) return null;
  const eventKind = commit ? 'commit' : item.pull_request ? 'pr' : 'issue';
  const path = commit ? 'commit/' + sha : (eventKind === 'pr' ? 'pull/' : 'issues/') + item.number;
  const title = commit ? item.commit.message?.split('\n')[0] : item.title;
  return {
    key: repo + '/' + path, kind: eventKind, repo, date, timestamp: new Date(timestamp).toISOString(),
    title: (title || '').slice(0, 180),
    url: 'https://github.com/' + repo + '/' + path,
    number: commit ? null : item.number,
    comments: commit ? 0 : item.comments ?? 0,
  };
}

async function readCollaborators(fetchJson, threads, login, to) {
  const sampled = threads.slice(-THREAD_LIMIT);
  let complete = true;
  let scanned = 0;
  const people = new Map();
  await Promise.all(sampled.map(async ({ kind, repo, number, comments }) => {
    const paths = [];
    if (kind === 'pr') paths.push('/repos/' + repo + '/pulls/' + number + '/reviews');
    if (comments > 0) paths.push('/repos/' + repo + '/issues/' + number + '/comments');
    const results = await Promise.allSettled(paths.map((path) => fetchJson(path + '?per_page=100', true)));
    if (results.every((result) => result.status === 'fulfilled')) scanned += 1;
    const threadPeople = new Map();
    for (const result of results) {
      if (result.status === 'rejected') { complete = false; continue; }
      if (result.value.hasNext) complete = false;
      for (const interaction of result.value.data) {
        const user = interaction.user;
        const timestamp = interaction.submitted_at ?? interaction.created_at;
        if (!user?.login || user.type !== 'User' || user.login.toLowerCase() === login || !timestamp || timestamp.slice(0, 10) > to) continue;
        threadPeople.set(user.login.toLowerCase(), user.login);
      }
    }
    for (const [key, name] of threadPeople) {
      const previous = people.get(key);
      people.set(key, { login: name, threads: (previous?.threads ?? 0) + 1 });
    }
  }));
  return {
    top: [...people.values()].sort((a, b) => b.threads - a.threads || a.login.localeCompare(b.login)).slice(0, 3),
    checked: scanned,
    sampled: sampled.length,
    total: threads.length,
    complete,
  };
}

export async function buildContributorCard({ fetchJson, repos, range, profile }) {
  const repoMap = new Map(repos.map((repo) => [repo.toLowerCase(), repo]));
  const searches = [];
  // Keep the Search API query size predictable as the public topic grows.
  for (let i = 0; i < repos.length; i += 20) {
    const group = repos.slice(i, i + 20).map((repo) => 'repo:' + repo).join(' ');
    const prefix = 'author:' + range.login + ' is:public ' + group;
    for (const kind of ['issues', 'commits']) {
      // Search can index a commit against its source timezone. Expand one day and then filter by UTC.
      const from = kind === 'commits' && range.from ? shiftDay(range.from, -1) : range.from;
      const to = kind === 'commits' ? shiftDay(range.to, 1) : range.to;
      searches.push(collectSearch(fetchJson, kind, prefix, from, to).then((result) => ({ kind, ...result })));
    }
  }
  const results = await Promise.allSettled(searches);
  if (results.length && results.every((result) => result.status === 'rejected')) throw new Error('Public GitHub search is temporarily unavailable');
  const found = new Map();
  let complete = true;
  for (const result of results) {
    if (result.status === 'rejected') { complete = false; continue; }
    const { kind, items, complete: searchComplete } = result.value;
    if (!searchComplete) complete = false;
    for (const item of items) {
      const event = readActivity(kind, item, repoMap, range.from, range.to);
      if (event) found.set(event.key, event);
    }
  }
  const events = [...found.values()].sort((a, b) => a.timestamp.localeCompare(b.timestamp) || a.key.localeCompare(b.key));
  const collaborators = await readCollaborators(fetchJson, events.filter((event) => event.kind !== 'commit'), range.login, range.to);
  return {
    profile: { login: profile.login, name: profile.name || profile.login, avatar: profile.avatar_url },
    period: range.period,
    from: range.from,
    to: range.to,
    scopeCount: repos.length,
    complete,
    ...summarize(events, range),
    collaborators,
  };
}
