import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildContributorCard, parseContributorCardRequest } from './_lib/contributor-card.js';

const now = new Date('2026-12-22T12:00:00Z');
const scope = ['XHToken/spark-ace-harness'];

test('validates public card ranges and defaults to the 2026 UTC calendar', () => {
  assert.deepEqual(parseContributorCardRequest({ login: ' @octocat ' }, now),
    { login: 'octocat', period: '2026', from: '2026-01-01', to: '2026-12-22' });
  assert.equal(parseContributorCardRequest({ login: 'octocat', period: 'all' }, now).from, null);
  for (const [from, to] of [
    ['2026-02-29', '2026-03-02'], ['2026-03-02', '2026-03-01'], ['2026-12-01', '2026-12-23'],
  ]) assert.equal(parseContributorCardRequest({ login: 'octocat', period: 'custom', from, to }, now), null);
  assert.equal(parseContributorCardRequest({ login: 'octocat org:example' }, now), null);
});

function thread(number, kind, createdAt) {
  return {
    number, created_at: createdAt, title: 'Example ' + number,
    repository_url: 'https://api.github.com/repos/' + scope[0], comments: 4,
    ...(kind === 'pr' ? { pull_request: {} } : {}),
  };
}

function actor(login, date, type = 'User') {
  return { user: { login, type }, created_at: date };
}

test('card uses public in-scope authored actions, UTC buckets, and collaborators ranked by distinct threads', async () => {
  const range = parseContributorCardRequest({ login: 'octocat', period: 'custom', from: '2026-06-01', to: '2026-06-03' }, now);
  const fetchJson = async (path, includePagination) => {
    const url = new URL(path, 'https://api.github.com');
    if (url.pathname === '/search/issues') {
      assert.match(url.searchParams.get('q'), /author:octocat is:public repo:XHToken\/spark-ace-harness created:2026-06-01\.\.2026-06-03/);
      const items = [thread(5, 'pr', '2026-06-01T09:00:00Z'), thread(6, 'issue', '2026-06-02T09:00:00Z')];
      return { total_count: 4, items: [...items, items[0], { ...items[1], repository_url: 'https://api.github.com/repos/community/other' }] };
    }
    if (url.pathname === '/search/commits') {
      assert.match(url.searchParams.get('q'), /author-date:2026-05-31\.\.2026-06-04/);
      return {
        total_count: 2,
        items: ['2026-06-04T05:00:00+08:00', '2026-06-04T09:00:00+08:00'].map((date, index) => ({
          sha: String(index).repeat(40), repository: { full_name: scope[0] }, commit: { message: 'Example commit', author: { date } },
        })),
      };
    }
    assert.equal(includePagination, true);
    const alex = actor('Alex', '2026-06-02T05:00:00Z');
    const owner = actor('Octocat', '2026-06-02T06:00:00Z');
    const bot = actor('runner[bot]', '2026-06-02T07:00:00Z', 'Bot');
    const late = actor('AfterEnd', '2026-06-04T07:00:00Z');
    return { data: path.includes('/6/') ? [alex] : [alex, alex, owner, bot, late, actor('Brie', '2026-06-02T07:00:00Z')], hasNext: false };
  };
  const card = await buildContributorCard({ range, repos: scope, profile: { login: 'Octocat' }, fetchJson });
  assert.equal(card.complete, true);
  assert.deepEqual(card.counts, { commit: 1, pr: 1, issue: 1 });
  assert.equal(card.activeDays, 3);
  assert.equal(card.longestStreak, 3);
  assert.deepEqual(card.chart.buckets, [
    { key: '2026-06-01', commit: 0, pr: 1, issue: 0 },
    { key: '2026-06-02', commit: 0, pr: 0, issue: 1 },
    { key: '2026-06-03', commit: 1, pr: 0, issue: 0 },
  ]);
  assert.deepEqual(card.collaborators.top, [{ login: 'Alex', threads: 2 }, { login: 'Brie', threads: 1 }]);
  assert.equal(card.collaborators.checked, 2);
  assert.equal(card.first.date, '2026-06-01');
  assert.equal(card.latest.date, '2026-06-03');
});

test('partial GitHub searches preserve available records and mark incomplete coverage', async () => {
  const range = parseContributorCardRequest({ login: 'octocat', period: 'all' }, now);
  const card = await buildContributorCard({
    range, repos: scope, profile: { login: 'octocat' },
    fetchJson: async (path) => {
      if (path.startsWith('/search/issues')) return { total_count: 120, items: [thread(1, 'issue', '2024-01-01T10:00:00Z')] };
      throw new Error('Rate limited');
    },
  });
  assert.equal(card.from, null);
  assert.equal(card.complete, false);
  assert.equal(card.total, 1);
  assert.equal(card.collaborators.complete, false);
});
