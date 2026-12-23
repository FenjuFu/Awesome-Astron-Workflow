import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSparkEcosystemReader, isHuggingFaceHandle } from './_lib/spark-ecosystem.js';
import { readModelCardHistory, summarizeModelCards } from './_lib/spark-model-cards.js';

const range = { from: '2026-10-01', to: '2026-10-31' };
const base = 'XHToken/Spark-X2.6-4B';
const stamp = '2026-10-04T09:00:00.000Z';
const payload = (data, headers) => Response.json(data, { headers });

function modelHistoryPage(repo, commits, next) {
  const value = JSON.stringify({ repo: { name: repo, type: 'model' }, commits });
  const escaped = value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  return new Response('<div data-target="CommitHistoryList" data-props="' + escaped + '"></div>' +
    (next ? '<a href="?p=' + next + '">Next</a>' : ''));
}

function modelChange(letter, user, date = stamp, subject = 'Update guidance & examples') {
  return { commit: { id: letter.repeat(40) }, authors: [{ user, _id: 'hub-account-' + user.toLowerCase() }], date, subject };
}

function fixtures({ makeLikesUnavailable = false, avatarUrl = '/avatars/example.svg' } = {}) {
  return async (url) => {
    assert.equal(url.hostname, 'huggingface.co');
    const { pathname, searchParams } = url;
    if (pathname === '/api/users/Example/overview') {
      return payload({ type: 'user', user: 'Example', fullname: 'Example Author', avatarUrl });
    }
    if (pathname === '/api/users/Example/likes') {
      if (makeLikesUnavailable) return new Response(null, { status: 429 });
      if (searchParams.has('cursor')) return payload([
        { repo: { type: 'dataset', name: 'XHToken/example-data' }, createdAt: stamp },
        { repo: { type: 'model', name: 'XHToken/Spark-X2.6-4B' }, createdAt: stamp },
      ]);
      return payload([
        { repo: { type: 'model', name: base }, createdAt: stamp },
        { repo: { type: 'model', name: 'thirdparty/model' }, createdAt: stamp },
        { repo: { type: 'model', name: 'XHToken/Future' }, createdAt: '2026-11-01T00:00:00.000Z' },
      ], { Link: '<https://huggingface.co/api/users/Example/likes?cursor=next>; rel="next"' });
    }
    if (pathname === '/' + base + '/commits/main/README.md') {
      return modelHistoryPage(base, [
        modelChange('b', 'Example', '2026-10-05T01:00:00Z'),
        modelChange('a', 'example'),
      ]);
    }
    if (pathname === '/XHToken/Future/commits/main/README.md') {
      return modelHistoryPage('XHToken/Future', [modelChange('c', 'Example', '2026-11-01T00:00:00Z')]);
    }
    if (searchParams.get('author') === 'XHToken') {
      if (pathname === '/api/models') return payload([{ id: base }, { id: 'XHToken/Future' }]);
      if (pathname === '/api/datasets') return payload([{ id: 'XHToken/example-data' }]);
      return payload([]);
    }
    if (searchParams.get('author') === 'Example') {
      if (pathname === '/api/models') {
        assert.ok(searchParams.getAll('expand[]').includes('downloadsAllTime'));
        return payload([
          { id: 'Example/old-parent', tags: ['base_model:' + base], createdAt: '2026-09-25T08:00:00Z' },
          { id: 'Example/gguf', tags: ['base_model:quantized:Example/old-parent', 'gguf'], createdAt: stamp, downloads: 0, downloadsAllTime: 17 },
          { id: 'Example/unrelated-spark-named', tags: ['gguf'], createdAt: stamp, downloads: 140 },
        ]);
      }
      if (pathname === '/api/spaces') return payload([{ id: 'Example/demo', models: ['Example/gguf'], createdAt: stamp }]);
      return payload([]);
    }
    if (pathname === '/api/models/' + base + '/discussions') {
      const p = Number(searchParams.get('p'));
      return payload({ count: 2, start: p, discussions: [
        p === 0 ? { num: 3, author: { name: 'Other' }, createdAt: '2026-09-01T10:00:00Z', numComments: 3, title: 'Earlier thread' } :
          { num: 4, author: { name: 'example' }, createdAt: stamp, numComments: 2, title: 'Started a thread' },
      ] });
    }
    if (pathname === '/api/models/' + base + '/discussions/3') return payload({
      events: [
        { type: 'comment', author: { name: 'Other' }, createdAt: '2026-09-01T10:00:00Z' },
        { type: 'comment', author: { name: 'Example' }, createdAt: stamp },
        { type: 'comment', author: { name: 'Example' }, createdAt: stamp },
      ],
    });
    if (pathname === '/api/models/' + base + '/discussions/4') return payload({
      events: [
        { type: 'comment', author: { name: 'Example' }, createdAt: stamp },
        { type: 'comment', author: { name: 'example' }, createdAt: stamp, data: { hidden: true } },
      ],
    });
    if (pathname.endsWith('/discussions')) return payload({ count: 0, start: 0, discussions: [] });
    throw new Error('Unexpected Hugging Face request to ' + url);
  };
}

test('Spark ecosystem counts dated public likes and discussion threads and shows per-model downloads', async () => {
  const read = createSparkEcosystemReader(fixtures());
  const data = await read('Example', range);
  assert.equal(data.scopeCount, 3);
  assert.deepEqual([data.name, data.avatar, data.from, data.to],
    ['Example Author', 'https://huggingface.co/avatars/example.svg', range.from, range.to]);
  assert.deepEqual(data.likes, { count: 2, complete: true });
  assert.equal(data.discussion.count, 2);
  assert.equal(data.discussion.opened, 1);
  assert.equal(data.discussion.replies, 2);
  assert.equal(data.projects.count, 2);
  assert.deepEqual(
    [data.modelCards.uploads, data.modelCards.updates, data.modelCards.covered, data.modelCards.scope, data.modelCards.complete],
    [1, 1, 2, 2, true],
  );
  assert.deepEqual(data.modelCards.items.map(({ kind, title }) => [kind, title]),
    [['update', 'Update guidance & examples'], ['upload', 'Update guidance & examples']]);
  const child = data.projects.items.find((item) => item.id === 'Example/gguf');
  assert.deepEqual([child.base, child.format, child.downloadsAllTime, child.downloads30d], [base, 'gguf', 17, 0]);
  const demo = data.projects.items.find((item) => item.id === 'Example/demo');
  assert.deepEqual([demo.type, demo.downloadsAllTime], ['space', null]);
});

test('README history reads older pages before assigning an initial upload and normalizes authors', async () => {
  const pages = [];
  const lookup = (url) => {
    assert.equal(url.pathname, '/' + base + '/commits/main/README.md');
    const page = url.searchParams.get('p');
    pages.push(page);
    const rawGitAuthor = { ...modelChange('d', 'Example'), authors: [{ user: 'Example' }] };
    return page
      ? modelHistoryPage(base, [modelChange('a', 'Example', '2026-09-01T10:00:00Z')])
      : modelHistoryPage(base, [rawGitAuthor, modelChange('c', 'EXAMPLE'), modelChange('b', 'Other')], 1);
  };
  const history = await readModelCardHistory(lookup, base);
  const index = { ...history, scope: 1, covered: 1, available: true };
  assert.deepEqual(pages, [null, '1']);
  assert.deepEqual([summarizeModelCards(index, 'example', range).uploads, summarizeModelCards(index, 'example', range).updates], [0, 1]);
  const all = summarizeModelCards(index, 'example', { ...range, from: null });
  assert.deepEqual(all.items.map(({ kind }) => kind), ['update', 'upload']);
  assert.match(all.items[0].url, /\/commit\/c{40}$/);
});

test('an unavailable older history page never makes the newest visible commit look like an initial upload', async () => {
  const read = (url) => url.searchParams.has('p')
    ? new Response(null, { status: 429 })
    : modelHistoryPage(base, [modelChange('b', 'Example'), modelChange('a', 'Example')], 1);
  const history = await readModelCardHistory(read, base);
  assert.equal(history.complete, false);
  assert.deepEqual(history.items.map(({ kind }) => kind), ['update']);
});

test('unavailable data stays distinct from zero and off-platform avatars are excluded', async () => {
  const read = createSparkEcosystemReader(fixtures({ makeLikesUnavailable: true, avatarUrl: 'https://example.org/avatar.png' }));
  const result = await read('Example', range);
  assert.deepEqual(result.likes, { count: null, complete: false });
  assert.equal(result.projects.count, 2);
  assert.equal(result.avatar, null);
  assert.equal(isHuggingFaceHandle('alice/../../api'), false);
});

test('Hub redirects resolve lowercase and uppercase usernames to the same canonical profile', async () => {
  const upstream = fixtures();
  const overviews = [];
  const read = createSparkEcosystemReader(async (url, options) => {
    if (url.pathname.endsWith('/overview')) {
      overviews.push([url.pathname, options.redirect]);
      if (url.pathname !== '/api/users/Example/overview') {
        return new Response(null, { status: 307, headers: { Location: '/api/users/Example/overview' } });
      }
    }
    return upstream(url);
  });
  const exact = await read('Example', range);
  for (const login of ['example', 'EXAMPLE']) {
    const result = await read(login, range);
    assert.equal(result.login, 'Example');
    assert.deepEqual(result.likes, exact.likes);
    assert.deepEqual(result.discussion, exact.discussion);
    assert.deepEqual(result.projects, exact.projects);
  }
  assert.deepEqual(overviews, [
    ['/api/users/Example/overview', 'manual'],
    ['/api/users/example/overview', 'manual'], ['/api/users/Example/overview', 'error'],
    ['/api/users/EXAMPLE/overview', 'manual'], ['/api/users/Example/overview', 'error'],
  ]);
});

test('only canonical casing redirects for the same Hub profile are followed', async () => {
  for (const location of [
    'https://example.com/api/users/Example/overview',
    '/api/users/Another/overview',
    '/api/users/Example/likes',
  ]) {
    let requests = 0;
    const read = createSparkEcosystemReader(async () => {
      requests += 1;
      return new Response(null, { status: 307, headers: { Location: location } });
    });
    await assert.rejects(read('example', range), /Unexpected Hugging Face profile redirect/);
    assert.equal(requests, 1);
  }
});
