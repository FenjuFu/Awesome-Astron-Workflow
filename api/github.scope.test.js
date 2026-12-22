import test from 'node:test';
import assert from 'node:assert/strict';
import handler from './github.js';

function createResponse() {
  return {
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

const firstTopic = 'topic:iflytek-astron is:public';
const sparkTopic = 'topic:sparkllm is:public org:XHToken';
const repoResults = (names, headers) => Response.json({
  items: names.map((full_name) => ({ full_name })),
}, { headers });

test('public scope and contribution snapshots share paginated repository discovery', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => {
    const { pathname, searchParams } = new URL(url);
    if (pathname === '/user') return Response.json({ login: 'devstats-tester' });
    if (pathname === '/graphql') return Response.json({ data: {} });
    if (pathname === '/users/devstats-tester/starred') {
      return Response.json([
        { repo: { full_name: 'xhtoken/future-spark-tool' }, starred_at: '2026-06-01T00:00:00Z' },
        { repo: { full_name: 'community/outside-spark' }, starred_at: '2026-06-01T00:00:00Z' },
      ]);
    }
    if (pathname !== '/search/repositories') return Response.json([]);

    const query = searchParams.get('q');
    if (query === firstTopic) return repoResults(['community/astron-extension', 'xhtoken/spark-ace-harness']);
    assert.equal(query, sparkTopic);
    assert.equal(searchParams.get('per_page'), '100');
    if (searchParams.get('page') === '1') {
      return repoResults(['XHToken/Spark-X2.6', 'community/outside-spark'], {
        Link: '<https://api.github.com/search/repositories?page=2>; rel="next"',
      });
    }
    assert.equal(searchParams.get('page'), '2');
    return repoResults(['XHToken/future-spark-tool']);
  });

  const publicResponse = createResponse();
  await handler({ query: { action: 'scope' } }, publicResponse);
  assert.equal(publicResponse.statusCode, 200);
  assert.equal(publicResponse.body.complete, true);
  assert.deepEqual(publicResponse.body.topicRules, [
    { topic: 'iflytek-astron' }, { topic: 'sparkllm', owner: 'XHToken' },
  ]);
  const { repos } = publicResponse.body;
  assert.equal(repos.filter((repo) => repo.toLowerCase() === 'xhtoken/spark-ace-harness').length, 1);
  assert.ok(repos.includes('XHToken/spark-ace-harness'));
  assert.ok(repos.includes('community/astron-extension'));
  assert.ok(repos.includes('XHToken/future-spark-tool'));
  assert.ok(!repos.includes('community/outside-spark'));

  const contributionsResponse = createResponse();
  await handler({
    query: { action: 'contributions', from: '2026-01-01', to: '2026-12-31' },
    headers: { cookie: 'gh_token=test-token' },
  }, contributionsResponse);
  assert.equal(contributionsResponse.statusCode, 200);
  assert.deepEqual(Object.keys(contributionsResponse.body.repos), repos);
  assert.deepEqual(contributionsResponse.body.contribution_dates['XHToken/future-spark-tool'].star_date_list,
    ['2026-06-01T00:00:00Z']);
  assert.equal(contributionsResponse.body.total_contributions, 1);
});

test('public scope retains fixed repos and the successful topic when one topic fails', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => {
    const query = new URL(url).searchParams.get('q');
    if (query === firstTopic) return repoResults(['community/astron-extension']);
    assert.equal(query, sparkTopic);
    return new Response(null, { status: 429 });
  });

  const response = createResponse();
  await handler({ query: { action: 'scope' } }, response);
  assert.equal(response.statusCode, 200);
  assert.equal(response.body.complete, false);
  assert.ok(response.body.repos.includes('XHToken/spark-ace-harness'));
  assert.ok(response.body.repos.includes('community/astron-extension'));
  assert.equal(response.headers['Cache-Control'], 'public, s-maxage=60');
});
