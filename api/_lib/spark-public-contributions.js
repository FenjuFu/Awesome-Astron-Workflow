import { deviceRuleFiles, pocketPalRulesConsumer } from './spark-device-rules.js';

const SEARCH_LIMIT = 25;
const MAX_FILES_PAGES = 2;
const CACHE_LIMIT = 160;
const CACHE_TTL = 15 * 60_000;
const REPO_ENDPOINT = /^https:\/\/api\.github\.com\/repos\/([a-z\d_.-]+\/[a-z\d_.-]+)$/i;
const MODEL = /\bspark[-_. ]?x2[._]([56])[-_. ](1[._]7b|4b)(?=$|[^\w])/gi;
const RUNTIME_FILE = /\.(?:[cm]?[jt]sx?|py|swift|kt|cpp|cc|c|h|hpp|go|rs|json|ya?ml|toml)$/i;
const NON_RUNTIME = /(?:^|\/)(?:docs?|tests?|__tests__|fixtures|benchmarks?|assets|notebooks)\/|(?:^|\/)(?:test_|.*[._](?:test|spec)\.)/i;
const MODEL_REFERENCE = /^(?:["']?[\w.-]+["']?\s*[:=]\s*["']?)(?:hf:\/\/|https:\/\/huggingface\.co\/)?XHToken\/Spark[-_. ]?X2/i;
const MODEL_REGISTRATION = /^(?:[\w.]+\s*=\s*)?["']spark[-_.]?x2[._][56][-_.](?:1[._]7b|4b)["'](?:\s*[:,]|\s*$)/i;
const REGRESSION_FILE = /(?:^|\/)(?:tests?|__tests__)\/|(?:^|\/)(?:test_|.*[._](?:test|spec)\.)/i;
const REGRESSION_MODEL = /\b(?:model_uri|model_id|model_path|repo_id|hf_repo)\s*[:=]\s*["'](?:hf:\/\/)?XHToken\/Spark[-_. ]?X2/i;

const normalizeModel = (_, version, size) => 'Spark-X2.' + version + '-' + size.replace('_', '.').toUpperCase();

function linesChanged(file, includeRemoved) {
  return (typeof file.patch === 'string' ? file.patch : '').split('\n').flatMap((line) => {
    if (!(line.startsWith('+') || (includeRemoved && line.startsWith('-'))) || /^[+-]{3}/.test(line)) return [];
    const code = line.slice(1).trim();
    return !code || /^(?:#|\/\/|\/\*|\*|<!--)/.test(code) ? [] : [code];
  });
}

function changedModels(lines) {
  return lines.flatMap((line) => Array.from(line.matchAll(MODEL), (match) => normalizeModel(...match)));
}

export function sparkPullEvidence(repository, files) {
  const rulePaths = deviceRuleFiles(repository);
  const deviceModels = new Set();
  const runtimeModels = new Set();
  const regressionModels = new Set();
  let runtimeChanged = false;

  for (const file of files) {
    const path = file?.filename;
    if (typeof path !== 'string') continue;
    if (rulePaths.length && (rulePaths.includes(path) || path === 'tools/check_rules.py')) {
      const lines = linesChanged(file, true);
      const rules = rulePaths.includes(path)
        ? lines.filter((line) => /^"(?:model|hf_repo|hf_filename)"\s*:/.test(line))
        : lines.filter((line) => /^["']spark-x2\.[56]-[\d.b]+["']\s*:\s*["']\d+\.\d+\.\d+["']/.test(line));
      for (const model of changedModels(rules)) deviceModels.add(model);
      continue;
    }
    if (RUNTIME_FILE.test(path) && REGRESSION_FILE.test(path)) {
      const configured = linesChanged(file, false).filter((line) => REGRESSION_MODEL.test(line));
      for (const model of changedModels(configured)) regressionModels.add(model);
      continue;
    }
    if (!RUNTIME_FILE.test(path) || NON_RUNTIME.test(path)) continue;
    for (const line of linesChanged(file, false)) {
      runtimeChanged = true;
      if (MODEL_REFERENCE.test(line) || MODEL_REGISTRATION.test(line)) {
        for (const model of changedModels([line])) runtimeModels.add(model);
      }
      if (/\.(?:cpp|cc|c|h|hpp)$/i.test(path) && /(?:\bLLM_ARCH_SPARK2_5\b|["']spark2_5["'])/.test(line)) {
        runtimeModels.add('Spark (spark2_5)');
      }
    }
  }
  if (deviceModels.size) return { mode: 'device_rules', models: [...deviceModels] };
  if (runtimeModels.size) return { mode: 'runtime', models: [...runtimeModels] };
  if (runtimeChanged && regressionModels.size) return { mode: 'compatibility', models: [...regressionModels] };
  return null;
}

async function pullFiles(github, repository, number) {
  const files = [];
  for (let page = 1; page <= MAX_FILES_PAGES; page += 1) {
    const result = await github('/repos/' + repository + '/pulls/' + number + '/files?per_page=100&page=' + page);
    if (!Array.isArray(result)) throw new Error('GitHub PR files unavailable');
    files.push(...result);
    if (result.length < 100) return { files, partial: false };
  }
  return { files, partial: true };
}

export function createSparkPublicContributionReader(github) {
  const cache = new Map();

  async function discover(login, range) {
    const dateFilter = range?.from ? ' merged:' + range.from + '..' + range.to : range ? ' merged:<=' + range.to : '';
    const query = new URLSearchParams({
      q: 'author:' + login + ' is:pr is:merged is:public archived:false Spark' + dateFilter,
      per_page: String(SEARCH_LIMIT),
    });
    const search = await github('/search/issues?' + query);
    if (!Array.isArray(search.items)) throw new Error('GitHub PR search unavailable');
    let partial = search.incomplete_results === true || search.total_count > search.items.length;
    const candidates = search.items.flatMap((item) => {
      const repo = item.repository_url?.match(REPO_ENDPOINT)?.[1];
      const merged = item.pull_request?.merged_at;
      if (!repo || !Number.isSafeInteger(item.number) || item.number < 1 || item.user?.login?.toLowerCase() !== login ||
          !Number.isFinite(Date.parse(merged)) || typeof item.title !== 'string') return [];
      return [{ repo, number: item.number, title: item.title, date: new Date(merged).toISOString().slice(0, 10) }];
    });
    const contributions = [];
    for (let i = 0; i < candidates.length; i += 5) {
      const results = await Promise.allSettled(candidates.slice(i, i + 5).map(async (item) => {
        const { files, partial: incompleteFiles } = await pullFiles(github, item.repo, item.number);
        const proof = sparkPullEvidence(item.repo, files);
        return { item, proof, incompleteFiles };
      }));
      for (const result of results) {
        if (result.status === 'rejected') {
          partial = true;
          continue;
        }
        const { item, proof, incompleteFiles } = result.value;
        if (incompleteFiles && !proof) partial = true;
        if (!proof) continue;
        const url = 'https://github.com/' + item.repo;
        contributions.push({ ...item, ...proof, url: url + '/pull/' + item.number });
      }
    }
    return { contributions, partial };
  }

  return async (login, range, { refresh = false } = {}) => {
    const key = [login, range?.from, range?.to].join(':');
    let entry = cache.get(key);
    if (!entry || (!entry.pending && (refresh || entry.until <= Date.now()))) {
      if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value);
      entry = { until: Date.now() + CACHE_TTL, pending: true };
      entry.promise = discover(login, range).catch(() => ({ contributions: [], partial: true })).then((result) => {
        if (result.partial) entry.until = Date.now() + 30_000;
        return result;
      }).finally(() => {
        entry.pending = false;
      });
      cache.set(key, entry);
    }
    return entry.promise;
  };
}

export function attachSparkContributions(projects, contributions, login, range) {
  const lookup = new Map(projects.map((project) => [project.repository.toLowerCase(), { ...project }]));
  for (const item of contributions) {
    const key = item.repo.toLowerCase();
    const { repo, ...record } = item;
    const project = lookup.get(key) ?? {
      repository: repo,
      url: 'https://github.com/' + repo,
      model: item.models[0],
      models: [],
      mode: item.mode,
      evidence: item.url,
      verifiedOn: new Date().toISOString().slice(0, 10),
      kind: key.split('/')[0] === login ? 'owner' : 'contributor',
      supportingEvidence: item.mode === 'device_rules' ? pocketPalRulesConsumer : undefined,
    };
    const records = new Map((project.contributions ?? []).map((entry) => [entry.url, entry]));
    records.set(item.url, record);
    project.contributions = [...records.values()];
    project.models = [...new Set([...(project.models ?? [project.model]), ...item.models])];
    lookup.set(key, project);
  }
  return [...lookup.values()].flatMap((project) => {
    if (!project.contributions) return [project];
    const visible = project.contributions.filter(({ date }) => (!range?.from || date >= range.from) && (!range || date <= range.to))
      .sort((a, b) => b.date.localeCompare(a.date) || b.number - a.number);
    return visible.length ? [{ ...project, contributions: visible }] : [];
  });
}
