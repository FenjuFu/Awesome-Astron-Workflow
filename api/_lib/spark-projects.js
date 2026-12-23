import { readRuntimeProof, scanSparkIntegration } from './spark-project-verifier.js';
import { deviceRuleFiles, readDeviceRulesProof } from './spark-device-rules.js';
import { attachSparkContributions, createSparkPublicContributionReader } from './spark-public-contributions.js';
import { parseContributorPeriod } from './contributor-card.js';
import { sparkWikiCatalog, wikiCasesForAccount } from './spark-wiki-cases.js';

const ID = /^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i;
const REPO = /^[a-z\d_.-]{1,100}$/i;
const SHA = /^[a-f\d]{40}$/i;
const COLLECTION = 'spark_project_submissions';
const SOURCE = /(?:\.(?:[cm]?[jt]sx?|py|html|swift|kt|cpp|c|go|rs)|\.env\.(?:example|sample|template))$/i;
const TTL = 3 * 60_000;
const MAX_CACHE = 120;
const lower = (value) => value.toLowerCase();

class ProjectError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
  }
}

function githubURL(input) {
  if (typeof input !== 'string' || input.length > 1500) return null;
  try {
    const url = new URL(input.trim());
    return url.protocol === 'https:' && ['github.com', 'www.github.com'].includes(url.hostname) &&
      !url.username && !url.password && !url.port ? url : null;
  } catch { return null; }
}

export function parseProjectURL(input) {
  const url = githubURL(input);
  if (!url) return null;
  const parts = url.pathname.replace(/^\/|\/$/g, '').split('/');
  if (parts.length !== 2 || !ID.test(parts[0])) return null;
  const name = parts[1].replace(/\.git$/i, '');
  if (!REPO.test(name) || name === '.' || name === '..') return null;
  return parts[0] + '/' + name;
}

function parsePullURL(input, repository) {
  const url = githubURL(input);
  const match = url?.pathname.match(/^\/([^/]+\/[^/]+)\/pull\/([1-9]\d{0,8})\/?$/);
  return match && lower(match[1]) === lower(repository) ? Number(match[2]) : null;
}

export function parseSourceURL(input, repository, branch) {
  const url = githubURL(input);
  if (!url) return null;
  let parts;
  try { parts = url.pathname.split('/').slice(1).map(decodeURIComponent); } catch { return null; }
  if (parts.length < 5 || lower(parts.slice(0, 2).join('/')) !== lower(repository) || parts[2] !== 'blob') return null;
  if (parts.some((part) => !part || part === '.' || part === '..' || /[\\/\x00-\x1f]/.test(part))) return null;
  const branchParts = branch.split('/');
  const pathStart = SHA.test(parts[3]) ? 4 :
    branchParts.every((item, i) => parts[3 + i] === item) ? 3 + branchParts.length : 0;
  const path = pathStart ? parts.slice(pathStart).join('/') : '';
  return path && (SOURCE.test(path) || deviceRuleFiles(repository).includes(path)) ? path : null;
}

async function readRepo(github, requested) {
  const repo = await github('/repos/' + requested);
  const knownName = parseProjectURL(repo.html_url);
  if (repo.private || repo.archived || !knownName || typeof repo.full_name !== 'string' ||
    lower(knownName) !== lower(repo.full_name) || typeof repo.default_branch !== 'string' || !Number.isInteger(repo.id)) {
    throw new ProjectError(422, 'repository_ineligible');
  }
  return repo;
}

function visibleProject({ repository, url, model, models, mode, evidence, verifiedOn, kind, context, supportingEvidence, contributions }) {
  return { repository, url, model, models, mode, evidence, verifiedOn, kind, context, supportingEvidence, contributions };
}

async function inheritedFromParent(github, repo, proof) {
  if (!repo.fork) return false;
  const parent = repo.parent;
  if (!parent || parent.private || !parent.default_branch || parseProjectURL(parent.html_url) !== parent.full_name) return true;
  const originalFile = async (path) => {
    const encoded = path.split('/').map(encodeURIComponent).join('/');
    try {
      return await github('/repos/' + parent.full_name + '/contents/' + encoded + '?ref=' + encodeURIComponent(parent.default_branch));
    } catch (error) {
      if (error.statusCode === 404) return null;
      throw error;
    }
  };
  const runtime = await originalFile(proof.evidencePath);
  if (!runtime) return false;
  if (proof.configPath) {
    const config = await originalFile(proof.configPath);
    return Boolean(runtime.sha && config?.sha && runtime.sha === proof.fileSha && config.sha === proof.configSha);
  }
  if (proof.fileSha && runtime.sha === proof.fileSha) return true;
  if (runtime.encoding !== 'base64' || typeof runtime.content !== 'string' || runtime.size > 240_000) return true;
  const content = Buffer.from(runtime.content, 'base64').toString('utf8');
  if (proof.mode === 'device_rules') return readDeviceRulesProof(content, proof.evidencePath)?.signature === proof.signature;
  const source = readRuntimeProof(content);
  return source?.model === proof.model && source.mode === proof.mode;
}

async function provesContribution(github, repo, pullNumber, viewer, proof) {
  if (!pullNumber || !proof.evidencePath) return false;
  const base = '/repos/' + repo.full_name + '/pulls/' + pullNumber;
  const pull = await github(base);
  if (!pull.merged || pull.user?.id !== viewer.id) return false;

  const markers = (proof.models ?? [proof.model]).map(lower);
  for (let page = 1; page <= 3; page += 1) {
    const files = await github(base + '/files?per_page=100&page=' + page);
    if (!Array.isArray(files)) return false;
    const matching = files.find((file) => file.filename === proof.evidencePath);
    if (matching) {
      return (matching.patch ?? '').split('\n').some((line) =>
        line.startsWith('+') && !line.startsWith('+++') && markers.some((marker) => lower(line).includes(marker)));
    }
    if (files.length < 100) break;
  }
  return false;
}

export function createSparkProjectHandler({ getDatabase, getViewer, github, seeds = [], scan = scanSparkIntegration }) {
  const cache = new Map();
  const readContributions = createSparkPublicContributionReader(github);

  async function runAnalysis(requested, sourceUrl) {
    const repo = await readRepo(github, requested);
    const base = { repository: repo.full_name, url: repo.html_url };
    const preferred = sourceUrl ? parseSourceURL(sourceUrl, repo.full_name, repo.default_branch) : '';
    if (sourceUrl && !preferred) throw new ProjectError(400, 'invalid_source_link');

    const seed = seeds.find((entry) => lower(entry.repository) === lower(repo.full_name));
    if (seed && !preferred && seed.mode !== 'device_rules') {
      return { repo, proof: { ...seed, existingEvidence: true }, result: { ...base, status: 'verified', ...visibleProject(seed) } };
    }
    const snapshot = await github('/repos/' + repo.full_name + '/commits/' + encodeURIComponent(repo.default_branch));
    if (!SHA.test(snapshot.sha)) throw new ProjectError(502, 'github_unavailable');

    const treeSha = SHA.test(snapshot.commit?.tree?.sha) ? snapshot.commit.tree.sha : snapshot.sha;
    const { proof, checkedFiles } = await scan(github, repo, snapshot.sha, preferred, treeSha);
    if (!proof) {
      return { repo, proof: null, result: { ...base, status: 'needs_evidence', reason: 'no_runtime_proof', checkedFiles } };
    }
    if (await inheritedFromParent(github, repo, proof)) {
      return { repo, proof: null, result: { ...base, status: 'needs_evidence', reason: 'fork_inherited', checkedFiles } };
    }
    const record = { ...proof, ...base, commit: snapshot.sha, verifiedOn: new Date().toISOString().slice(0, 10) };
    return {
      repo, proof: record, result: { ...base, status: 'verified', ...visibleProject(record), checkedFiles, mode: record.mode },
    };
  }

  async function analyze(input, requestedSource = '') {
    const repository = parseProjectURL(input);
    if (!repository) throw new ProjectError(400, 'invalid_repository_link');
    if (typeof requestedSource !== 'string' || requestedSource.length > 1500) throw new ProjectError(400, 'invalid_source_link');
    const source = requestedSource.trim();
    const key = lower(repository) + '\n' + source;
    const old = cache.get(key);
    if (old && old.expiresAt > Date.now()) return old.result;
    cache.delete(key);
    if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value);
    const entry = { expiresAt: Date.now() + TTL };
    entry.result = runAnalysis(repository, source).catch((error) => {
      if (cache.get(key) === entry) cache.delete(key);
      throw error;
    });
    cache.set(key, entry);
    return entry.result;
  }

  async function readPublic(login, query) {
    if (typeof login !== 'string' || !ID.test(login)) throw new ProjectError(400, 'invalid_login');
    const owner = lower(login);
    const range = parseContributorPeriod(query);
    if (!range) throw new ProjectError(400, 'invalid_card_range');
    const auto = readContributions(owner, range, { refresh: query.refresh === '1' });
    const known = new Map(seeds.filter((seed) => lower(seed.login) === owner)
      .map((seed) => [lower(seed.repository), visibleProject(seed)]));
    let storagePartial = false;
    try {
      const db = await getDatabase();
      if (!db) storagePartial = true;
      else {
        const additional = await db.collection(COLLECTION).find({ login: owner, status: 'verified' })
          .sort({ updatedAt: -1 }).limit(80).toArray();
        for (const row of additional) {
          const key = lower(row.repository);
          const curated = known.get(key);
          known.set(key, {
            ...visibleProject(row),
            mode: row.mode ?? curated?.mode,
            models: row.models ?? curated?.models,
            context: curated?.context ?? row.context,
            contributions: curated?.contributions,
          });
        }
      }
    } catch (error) {
      console.warn('Spark integration lookup unavailable:', error.message);
      storagePartial = true;
    }
    const { contributions, partial } = await auto;
    return {
      projects: attachSparkContributions([...known.values()], contributions, owner, range),
      wikiCases: wikiCasesForAccount('github', owner, range),
      partial: storagePartial || partial,
    };
  }

  async function submit(request) {
    const viewer = await getViewer(request);
    if (!viewer || !Number.isSafeInteger(viewer.id) || typeof viewer.login !== 'string' || !ID.test(viewer.login)) {
      throw new ProjectError(401, 'sign_in_required');
    }

    const login = lower(viewer.login);
    const input = request.body ?? {};
    if (input.login && (typeof input.login !== 'string' || lower(input.login) !== login)) {
      throw new ProjectError(403, 'account_mismatch');
    }

    const { repo, proof, result } = await analyze(input.repository, input.sourceUrl ?? '');
    if (!proof) return result;

    const existing = !input.sourceUrl && seeds.find((seed) =>
      lower(seed.repository) === lower(repo.full_name) && lower(seed.login) === login);
    if (existing) {
      return { status: 'verified', login, project: visibleProject(existing) };
    }

    const owner = repo.owner?.id === viewer.id;
    if (!owner) {
      const pull = parsePullURL(input.sourcePull, repo.full_name);
      if (!await provesContribution(github, repo, pull, viewer, proof)) {
        throw new ProjectError(422, 'contribution_proof_required');
      }
    }
    const db = await getDatabase();
    if (!db) throw new ProjectError(503, 'storage_unavailable');

    const record = {
      ...visibleProject(proof), login, githubUserId: viewer.id, repositoryId: repo.id,
      kind: owner ? 'owner' : 'contributor',
      status: 'verified', updatedAt: new Date().toISOString(),
    };
    const id = viewer.id + ':' + repo.id;
    try {
      await db.collection(COLLECTION).updateOne({ _id: id }, { $set: record }, { upsert: true });
    } catch (error) {
      if (error.code !== 11000) throw error;
      const saved = await db.collection(COLLECTION).findOne({ _id: id, status: 'verified' });
      if (!saved) throw error;
      return { status: 'verified', login, project: visibleProject(saved) };
    }
    return { status: 'verified', login, project: visibleProject(record) };
  }

  return async (request, response) => {
    response.setHeader('Cache-Control', 'no-store');
    try {
      if (request.method === 'GET' && request.query.analyze === '1') {
        const { result } = await analyze(request.query.repository, request.query.source ?? '');
        return response.status(200).json(result);
      }
      if (request.method === 'GET' && request.query.catalog === 'wiki') return response.status(200).json(sparkWikiCatalog);
      if (request.method === 'GET') return response.status(200).json(await readPublic(request.query.login, request.query));
      if (request.method === 'POST') {
        if (!(request.headers['content-type'] || '').toLowerCase().startsWith('application/json')) {
          return response.status(415).json({ error: 'json_required' });
        }
        return response.status(200).json(await submit(request));
      }
      return response.status(405).json({ error: 'method_not_allowed' });
    } catch (error) {
      if (error instanceof ProjectError) return response.status(error.status).json({ error: error.message });
      if (error.statusCode === 404 || error.statusCode === 422) {
        return response.status(422).json({ error: 'public_evidence_unavailable' });
      }
      console.warn('Spark integration request failed:', error.message);
      return response.status(503).json({ error: 'github_unavailable' });
    }
  };
}
