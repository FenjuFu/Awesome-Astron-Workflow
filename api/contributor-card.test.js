import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildContributorCard, parseContributorCardRequest } from './_lib/contributor-card.js';
import { rankGalaxyCollaborators } from './_lib/galaxy-collaborators.js';

const now = new Date('2026-12-22T12:00:00Z');
const scope = ['XHToken/spark-ace-harness'];
const sparkRepos = new Set(scope.map((repo) => repo.toLowerCase()));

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

test('card uses public in-scope authored actions, UTC buckets and Galaxy collaboration', async () => {
  const range = parseContributorCardRequest({ login: 'octocat', period: 'custom', from: '2026-06-01', to: '2026-06-03' }, now);
  const fetchJson = async (path) => {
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
    throw new Error('An unexpected live thread request was made');
  };
  const getCollaborators = (repos, selectedRange, login, active) => {
    assert.deepEqual([repos, selectedRange, login, active], [scope, range, 'octocat', scope]);
    return { top: [], coveredRepos: 1 };
  };
  const card = await buildContributorCard({ range, repos: scope, sparkRepos, profile: { login: 'Octocat' }, fetchJson, getCollaborators });
  assert.equal(card.complete, true);
  assert.deepEqual(card.counts, { commit: 1, pr: 1, issue: 1 });
  assert.deepEqual(card.ecosystems, { astron: false, spark: true });
  assert.equal(card.activeDays, 3);
  assert.equal(card.longestStreak, 3);
  assert.deepEqual(card.chart.buckets, [
    { key: '2026-06-01', commit: 0, pr: 1, issue: 0 },
    { key: '2026-06-02', commit: 0, pr: 0, issue: 1 },
    { key: '2026-06-03', commit: 1, pr: 0, issue: 0 },
  ]);
  assert.equal(card.collaborators.coveredRepos, 1);
  assert.equal(card.first.date, '2026-06-01');
  assert.equal(card.latest.date, '2026-06-03');
});

test('partial GitHub searches preserve available records and mark incomplete coverage', async () => {
  const range = parseContributorCardRequest({ login: 'octocat', period: 'all' }, now);
  const card = await buildContributorCard({
    range, repos: scope, sparkRepos, profile: { login: 'octocat' },
    fetchJson: async (path) => {
      if (path.startsWith('/search/issues')) return { total_count: 120, items: [thread(1, 'issue', '2024-01-01T10:00:00Z')] };
      throw new Error('Rate limited');
    },
  });
  assert.equal(card.from, null);
  assert.equal(card.complete, false);
  assert.equal(card.total, 1);
  assert.equal(card.collaborators.coveredRepos, 0);
});

test('ecosystems include active repositories outside the top three and respect the selected range', async () => {
  const astronRepos = ['iflytek/astron-agent', 'iflytek/astron-rpa', 'iflytek/website'];
  const repos = [...astronRepos, ...scope];
  const range = parseContributorCardRequest({ login: 'octocat' }, now);
  const issues = [
    ...astronRepos.flatMap((repo) => [1, 2].map((number) => ({
      ...thread(number, 'issue', '2026-06-01T10:00:00Z'),
      repository_url: 'https://api.github.com/repos/' + repo,
    }))),
    thread(3, 'issue', '2026-07-01T10:00:00Z'),
  ];
  const options = {
    repos, sparkRepos, profile: { login: 'octocat' },
    fetchJson: async (path) => {
      const items = path.startsWith('/search/issues') ? issues : [];
      return { total_count: items.length, items };
    },
    getCollaborators: () => ({ top: [] }),
  };
  const mixed = await buildContributorCard({ ...options, range });
  assert.deepEqual(mixed.topRepos.map(({ repo }) => repo), astronRepos);
  assert.deepEqual(mixed.ecosystems, { astron: true, spark: true });
  const june = await buildContributorCard({ ...options, range: { ...range, to: '2026-06-30' } });
  assert.deepEqual(june.ecosystems, { astron: true, spark: false });
});

test('direct Galaxy ranking covers older work in both directions and uses the selected event date', () => {
  const range = { from: '2026-01-01', to: '2026-12-22' };
  const make = (unit, login, kind, date, id = unit + '-' + login + '-' + kind) => ({ unit, login, kind, at: date, id });
  const repo = scope[0];
  const ledger = {
    repository: repo, capture: { completedAt: '2026-12-22T01:00:00Z' },
    parameters: { activityWeights: { close: 2, comment: 1, review: 1, review_comment: 1, commit: 1 } },
    eventLedger: [
      make('1', 'OctoCat', 'open', '2025-12-24'), make('1', 'Alex', 'review', '2026-01-18'),
      make('1', 'Alex', 'close', '2026-02-10'), make('1', 'Alex', 'review', '2026-01-18'),
      make('2', 'Alex', 'open', '2026-09-15'), make('2', 'octocat', 'review_comment', '2026-09-16'),
      make('2', 'Bree', 'comment', '2026-09-17'), make('2', 'Later', 'close', '2026-12-23'),
      make('3', 'Taylor', 'open', '2026-12-01'), make('3', 'octocat', 'comment', '2026-12-02'),
      make('4', 'octocat', 'open', '2026-12-23'), make('4', 'Later', 'comment', '2026-12-23'),
    ],
  };
  const result = rankGalaxyCollaborators([ledger], [repo, 'example/uncovered'], range, 'octocat', [repo]);
  assert.deepEqual(result.top.map(({ login, score, threads }) => ({ login, score, threads })), [
    { login: 'Alex', score: 4, threads: 2 }, { login: 'Taylor', score: 1, threads: 1 },
  ]);
  assert.equal(result.top[0].evidence[0].url, 'https://github.com/' + repo + '/issues/2');
  assert.equal(result.coveredRepos, 1);
  assert.equal(result.scopeRepos, 2);
  assert.equal(result.coveredActiveRepos, 1);
});
