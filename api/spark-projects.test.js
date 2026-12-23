import test from 'node:test';
import assert from 'node:assert/strict';
import { createSparkProjectHandler, parseProjectURL, parseSourceURL } from './_lib/spark-projects.js';
import { readRuntimeProof, scanSparkIntegration } from './_lib/spark-project-verifier.js';
import { pocketPalRulesRepository, readDeviceRulesProof } from './_lib/spark-device-rules.js';
import { createSparkPublicContributionReader, sparkPullEvidence } from './_lib/spark-public-contributions.js';
import { verifiedSparkProjects } from './_lib/verified-spark-projects.js';

const sha = 'a'.repeat(40);
const repository = 'alice/example';
const url = 'https://github.com/' + repository;
const requestLink = 'https://maas-api.cn-huabei-1.xf-yun.com/v2/chat/completions';
const runtime = 'const MODEL = "spark-x2.6-4b";\nawait fetch("' + requestLink +
  '", { method: "POST", body: JSON.stringify({ model: MODEL, messages }) });';

function fixture(code = runtime, discover = {}) {
  const values = new Map();
  const collection = {
    findOne: async ({ _id }) => values.get(_id),
    find: ({ login, status }) => ({
      sort: () => ({ limit: (max) => ({ toArray: async () => [...values.values()]
        .filter((row) => row.login === login && row.status === status).slice(0, max) }) }),
    }),
    updateOne: async ({ _id }, { $set }) => { values.set(_id, $set); },
  };
  const metadata = { full_name: repository, html_url: url, owner: { login: 'alice', id: 91 }, id: 42, default_branch: 'main', private: false };
  const handler = createSparkProjectHandler({
    getDatabase: async () => ({ collection: () => collection }),
    getViewer: async (req) => req.viewer ?? null,
    github: async (path) => {
      if (path.startsWith('/search/issues?')) return discover.search ?? { total_count: 0, items: [] };
      if (path.startsWith('/repos/acme/runtime/pulls/6/files?')) return discover.files;
      if (path === '/repos/' + repository) return metadata;
      if (path.endsWith('/commits/main')) return { sha };
      if (path.endsWith('/git/trees/' + sha + '?recursive=1')) {
        return { tree: [{ type: 'blob', path: 'api/ai.js', size: code.length }] };
      }
      if (path.includes('/contents/api/ai.js?ref=' + sha)) return {
        type: 'file', encoding: 'base64', size: code.length,
        content: Buffer.from(code).toString('base64'),
      };
      if (path.endsWith('/pulls/7')) return { merged: true, user: { login: 'bob', id: 22 } };
      if (path.includes('/pulls/7/files?')) return [{ filename: 'api/ai.js', patch: '+const MODEL = "spark-x2.6-4b";' }];
      throw new Error('Unexpected API call ' + path);
    },
    seeds: verifiedSparkProjects,
  });

  const call = async ({ method = 'GET', query = {}, body, viewer }) => {
    const response = {
      setHeader() {},
      status(code) { this.code = code; return this; },
      json(result) { this.body = result; return this; },
    };
    await handler({ method, query, body, viewer, headers: { 'content-type': 'application/json' } }, response);
    return response;
  };
  return { call, values };
}

test('GitHub repository and source links stay within the canonical public repository', () => {
  assert.equal(parseProjectURL(url + '.git/'), repository);
  assert.equal(parseProjectURL('https://example.com/alice/example'), null);
  assert.equal(parseProjectURL(url + '/issues/1'), null);
  assert.equal(parseSourceURL(url + '/blob/main/api/ai.js#L2', repository, 'main'), 'api/ai.js');
  assert.equal(parseSourceURL(url + '/blob/main/%2e%2e%2fsecret.ts', repository, 'main'), null);
  assert.equal(parseSourceURL('https://github.com/bob/example/blob/main/ai.js', repository, 'main'), null);
});

test('detector requires the exact model to flow into a real request', () => {
  assert.equal(readRuntimeProof(runtime)?.model, 'Spark-X2.6-4B');
  assert.equal(readRuntimeProof('const model = process.env.MODEL || "spark-x2.6-4b";\nawait fetch("' + requestLink +
    '", {body: JSON.stringify({model, messages})});')?.mode, 'cloud');
  assert.equal(readRuntimeProof('upstreamBody.model = "spark-x2.6-4b";\nawait fetch(\x60' +
    '\x24{baseURL}/chat/completions\x60, {body: JSON.stringify(upstreamBody)});')?.mode, 'cloud');
  assert.equal(readRuntimeProof('const note = ' + JSON.stringify(runtime) + ';'), null);
  assert.equal(readRuntimeProof('/* ' + runtime + ' */'), null);
  assert.equal(readRuntimeProof('const MODEL = "spark-x2.6-4b";\nconsole.log(MODEL);'), null);
});

test('pasted links analyze anonymously and immediately, while recording verifies GitHub identity', async () => {
  const { call, values } = fixture();
  const checked = await call({ query: { analyze: '1', repository: url } });
  assert.equal(checked.code, 200);
  assert.equal(checked.body.status, 'verified');
  assert.equal(checked.body.model, 'Spark-X2.6-4B');
  assert.equal(checked.body.evidence, url + '/blob/' + sha + '/api/ai.js#L1');
  assert.equal(values.size, 0);
  const input = { login: 'alice', repository: url };
  assert.equal((await call({ method: 'POST', body: input })).code, 401);
  const alice = { login: 'Alice', id: 91 };
  assert.equal((await call({ method: 'POST', body: input, viewer: alice })).body.status, 'verified');
  assert.equal((await call({ method: 'POST', body: input, viewer: alice })).body.status, 'verified');
  assert.equal(values.size, 1);
  assert.equal((await call({ query: { login: 'ALICE' } })).body.projects[0].kind, 'owner');
  assert.equal((await call({ query: { login: 'FenjuFu' } })).body.projects.length, 4);
});

test('unsupported code is not recorded, and non-owners need a relevant merged pull request', async () => {
  const noCall = fixture('const runtime = {model: "spark-x2.6-4b"};');
  const result = await noCall.call({ query: { analyze: '1', repository: url } });
  assert.equal(result.body.status, 'needs_evidence');
  assert.equal(result.body.checkedFiles, 1);
  assert.equal((await noCall.call({ method: 'POST', body: { repository: url }, viewer: { login: 'alice', id: 91 } })).body.status, 'needs_evidence');
  assert.equal(noCall.values.size, 0);

  const { call } = fixture();
  const viewer = { login: 'bob', id: 22 };
  assert.equal((await call({ method: 'POST', body: { repository: url }, viewer })).body.error, 'contribution_proof_required');
  assert.equal((await call({ method: 'POST', body: { repository: url, sourcePull: url + '/pull/7' }, viewer })).body.project.kind, 'contributor');
});

const deviceRuleFile = 'rules.ios.v2.json';
const deviceRules = JSON.stringify({
  schema_version: '2.0.0', platform: 'ios', classifier: {},
  tiers: { mid: { candidates: [{
    model: 'spark-x2.6-1.7b', hf_repo: 'XHToken/Spark-X2.6-1.7B-GGUF',
    hf_filename: 'Spark-X2.6-1.7B-Q4_K_M.gguf', min_ram_gb: 2.8, min_app_version: '1.17.3',
  }] } },
}, null, 2);

test('published device rules are verified in the client-consumed repository', async () => {
  const github = async (path) => path.includes('/git/trees/')
    ? { tree: [{ type: 'blob', path: deviceRuleFile, size: deviceRules.length }] }
    : { type: 'file', encoding: 'base64', size: deviceRules.length, content: Buffer.from(deviceRules).toString('base64') };
  assert.equal(parseSourceURL('https://github.com/' + pocketPalRulesRepository + '/blob/main/' + deviceRuleFile,
    pocketPalRulesRepository, 'main'), deviceRuleFile);
  assert.equal(readDeviceRulesProof(deviceRules.replace('XHToken/', 'random/'), deviceRuleFile), null);
  const good = await scanSparkIntegration(github, { full_name: pocketPalRulesRepository, html_url: 'https://github.com/' + pocketPalRulesRepository }, sha);
  assert.equal(good.proof.mode, 'device_rules');
  assert.deepEqual(good.proof.models, ['Spark-X2.6-1.7B']);
  assert.match(good.proof.supportingEvidence, /pocketpal-ai/);
  const copy = await scanSparkIntegration(github, { full_name: repository, html_url: url }, sha);
  assert.equal(copy.proof, null);
});

test('automatic lookup uses public merged PR diffs without a user-submitted repository', async () => {
  const search = {
    total_count: 2,
    items: [6, 7].map((number) => ({
      number, title: 'Add Spark model support', repository_url: 'https://api.github.com/repos/acme/runtime',
      user: { login: 'Bob' }, pull_request: { merged_at: number === 6 ? '2026-06-12T01:00:00Z' : null },
    })),
  };
  const files = [{ filename: 'config/models.yaml', patch: '+model: hf://XHToken/Spark-X2.6-4B' }];
  const { call, values } = fixture(runtime, { search, files });
  const response = await call({ query: { login: 'BOB', period: 'custom', from: '2026-06-12', to: '2026-06-12' } });
  assert.equal(response.code, 200);
  assert.equal(values.size, 0);
  assert.equal(response.body.projects[0].repository, 'acme/runtime');
  assert.deepEqual(response.body.projects[0].contributions, [{
    number: 6, title: 'Add Spark model support', date: '2026-06-12', mode: 'runtime',
    models: ['Spark-X2.6-4B'], url: 'https://github.com/acme/runtime/pull/6',
  }]);
  const known = await call({ query: { login: 'dongjiang1989', period: 'all' } });
  assert.equal(known.body.projects[0].contributions[0].number, 11);
  const owner = await call({ query: { login: 'a-ghorbani', period: 'custom', from: '2026-11-01', to: '2026-11-30' } });
  assert.deepEqual(owner.body.projects[0].contributions.map(({ number }) => number), [12, 10]);
});

test('PR evidence distinguishes device rule changes and runtime work from mentions', async () => {
  assert.deepEqual(sparkPullEvidence(pocketPalRulesRepository, [{
    filename: deviceRuleFile, patch: '-    "model": "spark-x2.5-4b",\n+    "model": "spark-x2.6-4b",',
  }]), { mode: 'device_rules', models: ['Spark-X2.5-4B', 'Spark-X2.6-4B'] });
  assert.equal(sparkPullEvidence(repository, [
    { filename: 'README.md', patch: '+Tested with XHToken/Spark-X2.6-4B.' },
    { filename: 'tests/runtime.cpp', patch: '+const char* model = "Spark-X2.6-4B";' },
    { filename: 'src/runtime.cpp', patch: '+// Might help Spark-X2.6-4B' },
    { filename: 'src/debug.js', patch: '+console.log("Example: XHToken/Spark-X2.6-4B");' },
  ]), null);
  const regression = { filename: 'python/tests/test_downloader.py', patch: '+model_uri="XHToken/Spark-X2.5-4B",' };
  assert.equal(sparkPullEvidence(repository, [regression]), null);
  assert.deepEqual(sparkPullEvidence(repository, [
    regression, { filename: 'python/downloader.py', patch: '+download_manifest(model_uri)' },
  ]), { mode: 'compatibility', models: ['Spark-X2.5-4B'] });
  const unreadable = createSparkPublicContributionReader(async () => { throw new Error('rate limited'); });
  assert.deepEqual(await unreadable('bob'), { contributions: [], partial: true });
});

test('refresh reads the public PR search again instead of reusing the saved lookup', async () => {
  let searches = 0;
  let files = 0;
  const read = createSparkPublicContributionReader(async (path) => {
    if (path.startsWith('/search/issues?')) {
      searches += 1;
      return { total_count: 1, items: [{
        number: 8, title: 'Spark support pull ' + searches, repository_url: 'https://api.github.com/repos/acme/runtime',
        user: { login: 'bob' }, pull_request: { merged_at: '2026-06-12T01:00:00Z' },
      }] };
    }
    assert.match(path, /\/pulls\/8\/files/);
    files += 1;
    return [{ filename: 'config/models.yaml', patch: '+model: hf://XHToken/Spark-X2.6-4B' }];
  });
  const range = { from: '2026-01-01', to: '2026-12-31' };
  assert.equal((await read('bob', range)).contributions[0].title, 'Spark support pull 1');
  assert.equal((await read('bob', range)).contributions[0].title, 'Spark support pull 1');
  const fresh = await Promise.all([read('bob', range, { refresh: true }), read('bob', range, { refresh: true })]);
  assert.deepEqual(fresh.map((result) => result.contributions[0].title), ['Spark support pull 2', 'Spark support pull 2']);
  assert.deepEqual([searches, files], [2, 2]);
});

test('the bilingual Wiki catalog is complete and attributes cases independently of public PR search', async () => {
  const { call } = fixture();
  const catalog = await call({ query: { catalog: 'wiki' } });
  assert.equal(catalog.code, 200);
  const { revision, entries } = catalog.body;
  assert.match(revision, /^[a-f0-9]{40}$/);
  assert.equal(entries.length, 68);
  assert.equal(new Set(entries.map(({ id }) => id)).size, entries.length);
  assert.equal(entries.filter(({ historical }) => historical).length, 2);
  const publicRepos = new Set(entries.filter(({ historical }) => !historical)
    .flatMap(({ repositories }) => repositories.map((name) => name.toLowerCase())));
  assert.equal(publicRepos.size, 57);
  assert.ok(entries.every((item) => item.source.zh && item.source.en && item.evidence));
  const listed = await call({ query: { login: '47thTechCorner', period: '2026' } });
  assert.equal(listed.body.projects.length, 0);
  assert.equal(listed.body.wikiCases.length, 1);
  assert.match(listed.body.wikiCases[0].evidence, /\/47thtechcorner\/RayCodes_Spark-X2\.6-4B\/blob\//);
  const before = await call({ query: { login: '47thtechcorner', period: 'custom', from: '2026-12-01', to: '2026-12-22' } });
  assert.deepEqual(before.body.wikiCases, []);
  const mirrored = await call({ query: { login: 'cantkow', period: 'all' } });
  assert.ok(mirrored.body.wikiCases.every((item) => !item.id.startsWith('repo:bobclawblaw/')));
});
