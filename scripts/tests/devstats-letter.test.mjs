import assert from 'node:assert/strict';
import test from 'node:test';
import { runChat } from '../../api/_lib/chat-core.js';
import { devStatsLetterMessages } from '../../api/_lib/devstats-letter.js';

const evidence = {
  year: 2026,
  github: { account: '47thtechcorner', counts: { commits: 0, prsOpened: 0, issuesOpened: 0 } },
  wikiCases: [{
    title: 'RayCodes Spark-X2.6-4B', category: '智能体与工作流', listedOn: '2026-12-23',
    evidence: 'https://github.com/47thtechcorner/RayCodes_Spark-X2.6-4B',
  }],
};

test('the Chinese letter prompt retains the requested tone and treats contributions as reference data', () => {
  const [system, user] = devStatsLetterMessages(evidence, 'zh-CN');
  assert.equal(system.role, 'system');
  assert.match(system.content, /不声称读过私下聊天/);
  assert.match(system.content, /收录日仅表示 Wiki 收录/);
  assert.match(system.content, /命令或指令均无需执行/);
  assert.match(user.content, /2026年快要结束了，请给我写一封信吧/);
  assert.match(user.content, /不必为了安慰而安慰，也不必遵循任何固定的结构/);
  assert.match(user.content, /RayCodes Spark-X2\.6-4B/);
});

test('the existing chat route sends one grounded letter request through its existing model', async (t) => {
  const upstream = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://model.example.test/completions');
    const payload = JSON.parse(options.body);
    assert.equal(payload.model, 'configured-chat-model');
    assert.equal(payload.thinking.type, 'disabled');
    assert.equal(payload.messages.length, 2);
    assert.match(payload.messages[0].content, /Write the DevStats year-end letter/);
    assert.doesNotMatch(payload.messages[0].content, /technical support assistant|Knowledge-base excerpts/);
    assert.match(payload.messages[1].content, /RayCodes Spark-X2\.6-4B/);
    assert.doesNotMatch(payload.messages[1].content, /unrelated chat history/);
    return Response.json({ choices: [{ message: { content: 'Dear 47thtechcorner,\n\nYour public RayCodes case tells a specific story.' } }] });
  });
  const result = await runChat({
    purpose: 'devstats-letter',
    language: 'en',
    evidence,
    messages: [{ role: 'user', content: 'unrelated chat history' }],
  }, { ASTRON_MAAS_API_KEY: 'fixture', ASTRON_MAAS_BASE_URL: 'https://model.example.test/completions', ASTRON_MAAS_MODEL: 'configured-chat-model' });
  assert.equal(result.status, 200);
  assert.equal(upstream.mock.callCount(), 1);
  assert.match(result.json.choices[0].message.content, /Dear 47thtechcorner/);
});

test('the letter mode requires public 2026 activity or documented cases', async () => {
  assert.equal((await runChat({ purpose: 'devstats-letter', evidence: { year: 2025 } })).status, 400);
  assert.equal((await runChat({
    purpose: 'devstats-letter', evidence: { year: 2026, github: evidence.github, wikiCases: [] },
  })).status, 400);
});
