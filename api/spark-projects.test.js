import test from 'node:test';
import assert from 'node:assert/strict';
import { createSparkProjectHandler, parseProjectURL, parseSourceURL } from './_lib/spark-projects.js';
import { readRuntimeProof } from './_lib/spark-project-verifier.js';
import { verifiedSparkProjects } from './_lib/verified-spark-projects.js';

const sha = 'a'.repeat(40);
const repository = 'alice/example';
const url = 'https://github.com/' + repository;
const requestLink = 'https://maas-api.cn-huabei-1.xf-yun.com/v2/chat/completions';
const runtime = 'const MODEL = "spark-x2.6-4b";\nawait fetch("' + requestLink +
  '", { method: "POST", body: JSON.stringify({ model: MODEL, messages }) });';

function fixture(code = runtime) {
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
