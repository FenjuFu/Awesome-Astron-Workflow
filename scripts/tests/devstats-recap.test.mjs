import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import test from 'node:test';
import { activeContributionBuckets, buildContributorRecap, defaultRecapArt, recapEdition, recapHighlights, recapInitials, sparkProjectMonths } from '../../src/utils/contributorRecap.ts';
import { contributorLogin, isContributorLogin, profileHandle } from '../../src/utils/githubUsername.ts';

const empty = {
  counts: { commit: 0, pr: 0, issue: 0 }, total: 0, activeDays: 0, longestStreak: 0, repoCount: 0,
  topRepos: [], collaborators: { top: [] }, complete: true,
};
const annual = {
  ...empty, counts: { commit: 385, pr: 356, issue: 190 }, total: 931, activeDays: 190, longestStreak: 31, repoCount: 15,
  topRepos: [{ repo: 'iflytek/skillhub' }, { repo: 'iflytek/astron-agent' }, { repo: 'iflytek/astron-harness-tutorial' }],
  collaborators: { top: [{ repoCount: 1 }, { repoCount: 6 }, { repoCount: 1 }] },
};

test('empty months are omitted from contribution charts without reordering active months', () => {
  const january = { key: '2026-01', commit: 0, pr: 0, issue: 5 };
  const february = { key: '2026-02', commit: 0, pr: 0, issue: 0 };
  const march = { key: '2026-03', commit: 58, pr: 0, issue: 0 };
  assert.deepEqual(activeContributionBuckets({ unit: 'month', buckets: [january, february, march] }), [january, march]);
});

test('collaboration persona and keywords retain the underlying public evidence', () => {
  const recap = buildContributorRecap(annual, null, 'zh-CN');
  assert.equal(recap.persona.name, '跨仓搭子本人');
  assert.match(recap.persona.evidence, /15.*6/);
  assert.deepEqual(recap.traits.map(({ name }) => name), ['跨仓组队', '连更打卡', '手搓进行时']);
  assert.match(recap.traits[1].evidence, /31/);
  assert.deepEqual(recap.keywords.slice(0, 3), ['技能生态', '智能体编排', 'Harness 实践']);
});

test('no persona is assigned on empty or insufficient evidence', () => {
  assert.equal(buildContributorRecap(empty, null, 'en-US').persona, null);
  assert.equal(buildContributorRecap(empty, null, 'en-US').art, defaultRecapArt);
  const partial = { ...empty, counts: { commit: 10, pr: 0, issue: 0 }, total: 10, complete: false };
  assert.equal(buildContributorRecap(partial, null, 'en-US').persona, null);
});

test('Hugging Face evidence is named separately and contributes only verified formats', () => {
  const hf = { login: 'ModelAuthor', discussion: { count: 0 }, projects: { items: [{ type: 'model', format: 'gguf' }, { type: 'space' }] } };
  const recap = buildContributorRecap(annual, hf, 'en-US');
  assert.equal(recap.persona.name, 'In My Collab Era');
  assert.ok(recap.keywords.includes('GGUF'));
  assert.match(recap.traits[2].evidence, /HF @ModelAuthor.*1 model/);
  assert.equal(buildContributorRecap(empty, hf, 'en-US').persona.name, 'Model Modding Arc');
});

test('public HF discussion gives a conversation trait without inventing derivatives', () => {
  const hf = { login: 'OtherAuthor', discussion: { count: 24 }, projects: { items: [] } };
  const recap = buildContributorRecap(annual, hf, 'zh-CN');
  assert.equal(recap.persona.name, '跨仓搭子本人');
  assert.ok(recap.keywords.includes('模型讨论'));
  assert.match(recap.traits[2].evidence, /HF @OtherAuthor.*24/);
});

test('all 16 contributor titles resolve to different, available editorial illustrations in both languages', () => {
  const hf = { login: 'Example', discussion: { count: 0 }, projects: { items: [] } };
  const project = { repository: 'example/spark', model: 'Spark-X2.6-4B' };
  const wiki = { category: { en: 'Agents and workflows', zh: '智能体与工作流' }, models: ['Spark-X2.6'] };
  const cases = [
    ['collab', annual, null],
    ['streak', { ...empty, longestStreak: 14, activeDays: 27 }, null],
    ['builder', { ...empty, counts: { commit: 5, pr: 1, issue: 0 } }, null],
    ['issues', { ...empty, counts: { commit: 0, pr: 0, issue: 3 } }, null],
    ['explorer', { ...empty, repoCount: 4, total: 4 }, null],
    ['modding', empty, { ...hf, projects: { items: [{ type: 'model' }] } }],
    ['side-project', empty, { ...hf, projects: { items: [{ type: 'space' }] } }],
    ['hub-maintainer', empty, { ...hf, repositoryActivity: { count: 2 } }],
    ['threads', empty, { ...hf, discussion: { count: 2 } }],
    ['bookmark', empty, { ...hf, likes: { count: 1 } }],
    ['on-device', empty, null, [{ ...project, mode: 'device_rules' }]],
    ['runtime', empty, null, [{ ...project, mode: 'runtime' }]],
    ['integration', empty, null, [{ ...project, mode: 'cloud' }]],
    ['wiki-case', empty, null, [], [wiki]],
    ['small-pr', { ...empty, counts: { commit: 0, pr: 1, issue: 0 }, total: 1, repoCount: 1 }, null],
    ['radar', { ...empty, counts: { commit: 0, pr: 0, issue: 1 }, total: 1, repoCount: 1 }, null],
  ];
  for (const [key, card, spark, projects, wikiCases] of cases) {
    const chinese = buildContributorRecap(card, spark, 'zh-CN', projects, wikiCases);
    const english = buildContributorRecap(card, spark, 'en-US', projects, wikiCases);
    assert.ok(chinese.persona?.name && english.persona?.name, key);
    assert.equal(chinese.art, '/recap-personas/editorial-2026/' + key + '.webp');
    assert.equal(english.art, chinese.art);
  }
  const assets = readdirSync(new URL('../../public/recap-personas/editorial-2026/', import.meta.url));
  assert.deepEqual(assets.sort(), cases.map(([key]) => key + '.webp').sort());
});

const tracked = {
  counts: { commit: 0, pr: 0, issue: 0 }, total: 0, activeDays: 0, longestStreak: 0,
  repoCount: 0, topRepos: [], collaborators: { top: [] }, complete: true,
};

const repo = 'a-ghorbani/pocketpal-device-rules';
const projectUrl = 'https://github.com/' + repo;
const record = (number, date) => ({
  number, title: 'Spark device rule update', url: projectUrl + '/pull/' + number,
  date, models: ['Spark-X2.5-4B'], mode: 'device_rules',
});
const deviceProject = {
  repository: repo, url: projectUrl, model: 'Spark-X2.5-4B', mode: 'device_rules',
  verifiedOn: '2026-12-23', evidence: projectUrl + '/pull/9', kind: 'owner',
  contributions: [record(12, '2026-11-24'), record(10, '2026-11-04'), record(9, '2026-09-24')],
};

test('verified device PRs drive the project-only persona, evidence and monthly counts', () => {
  const recap = buildContributorRecap(tracked, null, 'en-US', [deviceProject]);
  assert.equal(recap.persona.name, 'On-Device Matchmaker');
  assert.match(recap.persona.evidence, /3 merged Spark PRs/);
  assert.ok(recap.keywords.includes('Device Recommendations'));
  assert.equal(recap.projectProgress.repositoryCount, 1);
  assert.deepEqual(sparkProjectMonths(recap.projectProgress.records), [
    { month: '2026-09', count: 1 }, { month: '2026-11', count: 2 },
  ]);
  assert.equal(buildContributorRecap(tracked, null, 'zh-CN', [deviceProject]).persona.name, '端侧配机主理人');
});

test('manually verified projects and small contributions are recognized without inventing PR counts', () => {
  const project = { ...deviceProject, mode: 'cloud', contributions: undefined };
  const recap = buildContributorRecap(tracked, null, 'en-US', [project]);
  assert.equal(recap.persona.name, 'In My Integration Era');
  assert.equal(recap.projectProgress.records.length, 0);
  assert.match(recap.persona.evidence, /1 verified Spark integration/);
  assert.equal(buildContributorRecap(tracked, null, 'en-US').persona, null);

  const onePr = { ...tracked, counts: { commit: 0, pr: 1, issue: 0 }, total: 1, repoCount: 1 };
  assert.match(buildContributorRecap(onePr, null, 'en-US').persona.evidence, /1 contribution across 1 tracked repository/);
});

test('profile URLs resolve to platform usernames and year captions wrap consistently', () => {
  assert.equal(contributorLogin('https://github.com/A-Ghorbani/'), 'a-ghorbani');
  assert.equal(profileHandle('https://huggingface.co/AlekseyCalvin', 'huggingface.co'), 'AlekseyCalvin');
  assert.equal(isContributorLogin(contributorLogin('https://github.com/owner/repo')), false);
  assert.equal(isContributorLogin(contributorLogin('https://huggingface.co/a-ghorbani')), false);
  assert.deepEqual(recapEdition('2026 年度回顾', true, 'zh-CN'), ['2026', '年度回顾']);
});

test('profile placeholders use display name initials or the username while photos load', () => {
  assert.equal(recapInitials('Asghar Ghorbani', 'a-ghorbani'), 'AG');
  assert.equal(recapInitials('', 'a-ghorbani'), 'AG');
  assert.equal(recapInitials('小火苗', 'spark'), '小火');
});

test('portrait highlights show measured contributions from each active source', () => {
  const external = buildContributorRecap(empty, null, 'en-US', [deviceProject]);
  assert.deepEqual(recapHighlights(empty, null, external, 'en-US'), [
    { label: 'Merged Spark PRs', value: 3 }, { label: 'Verified Spark projects', value: 1 },
  ]);
  const spark = {
    login: 'Example', projects: { count: 15, items: [] }, discussion: { count: 0 },
    likes: { count: null }, repositoryActivity: { count: 0 },
  };
  const combined = buildContributorRecap(annual, spark, 'en-US', [deviceProject]);
  assert.deepEqual(recapHighlights(annual, spark, combined, 'en-US'), [
    { label: 'Tracked GitHub contributions', value: 931 },
    { label: 'Merged Spark PRs', value: 3 },
    { label: 'HF derivative projects', value: 15 },
  ]);
});

test('a Wiki-only contributor receives a case-based role without any invented PRs', () => {
  const wiki = {
    id: 'repo:47thtechcorner/raycodes_spark-x2.6-4b', category: { en: 'Agents and workflows', zh: '智能体与工作流' },
    models: ['Spark-X2.6'],
  };
  const recap = buildContributorRecap(empty, null, 'en-US', [], [wiki]);
  assert.equal(recap.persona.name, 'Spark in the Wild');
  assert.equal(recap.wikiCaseCount, 1);
  assert.deepEqual(recap.projectProgress.records, []);
  assert.deepEqual(recapHighlights(empty, null, recap, 'en-US'), [{ label: 'Spark Wiki cases', value: 1 }]);
});
