import assert from 'node:assert/strict';
import test from 'node:test';
import { buildContributorRecap } from '../../src/utils/contributorRecap.ts';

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
  assert.equal(recap.persona.name, '跨项目协作者');
  assert.match(recap.persona.evidence, /15.*6/);
  assert.deepEqual(recap.traits.map(({ name }) => name), ['跨项目参与', '持续活跃', '动手构建']);
  assert.match(recap.traits[1].evidence, /31/);
  assert.deepEqual(recap.keywords.slice(0, 3), ['技能生态', '智能体编排', 'Harness 实践']);
});

test('no persona is assigned on empty or insufficient evidence', () => {
  assert.equal(buildContributorRecap(empty, null, 'en-US').persona, null);
  const partial = { ...empty, counts: { commit: 10, pr: 0, issue: 0 }, total: 10, complete: false };
  assert.equal(buildContributorRecap(partial, null, 'en-US').persona, null);
});

test('Hugging Face evidence is named separately and contributes only verified formats', () => {
  const hf = { login: 'ModelAuthor', projects: { items: [{ type: 'model', format: 'gguf' }, { type: 'space' }] } };
  const recap = buildContributorRecap(annual, hf, 'en-US');
  assert.equal(recap.persona.name, 'Cross-project collaborator');
  assert.ok(recap.keywords.includes('GGUF'));
  assert.match(recap.traits[2].evidence, /HF @ModelAuthor.*1 model/);
  assert.equal(buildContributorRecap(empty, hf, 'en-US').persona.name, 'Spark derivative creator');
});
