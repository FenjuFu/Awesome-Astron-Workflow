import assert from 'node:assert/strict';
import test from 'node:test';
import { buildContributorRecap, defaultRecapArt } from '../../src/utils/contributorRecap.ts';

const empty = {
  counts: { commit: 0, pr: 0, issue: 0 }, total: 0, activeDays: 0, longestStreak: 0, repoCount: 0,
  topRepos: [], collaborators: { top: [] }, complete: true,
};
const annual = {
  ...empty, counts: { commit: 385, pr: 356, issue: 190 }, total: 931, activeDays: 190, longestStreak: 31, repoCount: 15,
  topRepos: [{ repo: 'iflytek/skillhub' }, { repo: 'iflytek/astron-agent' }, { repo: 'iflytek/astron-harness-tutorial' }],
  collaborators: { top: [{ repoCount: 1 }, { repoCount: 6 }, { repoCount: 1 }] },
};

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

test('each of the six contribution styles resolves to its own Spark illustration', () => {
  const cases = [
    [annual, null, 'collab'],
    [{ ...empty, longestStreak: 14, activeDays: 27 }, null, 'streak'],
    [{ ...empty, counts: { commit: 5, pr: 1, issue: 0 } }, null, 'builder'],
    [{ ...empty, counts: { commit: 0, pr: 0, issue: 3 } }, null, 'issues'],
    [{ ...empty, repoCount: 4, total: 4 }, null, 'explorer'],
    [empty, { login: 'Example', discussion: { count: 0 }, projects: { items: [{ type: 'model' }] } }, 'modding'],
  ];
  for (const [card, spark, kind] of cases) {
    const recap = buildContributorRecap(card, spark, 'zh-CN');
    assert.equal(recap.persona.kind, kind);
    assert.equal(recap.art, '/recap-personas/' + kind + '.webp');
  }
});
