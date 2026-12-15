import assert from 'node:assert/strict';
import test from 'node:test';
import { createHandler } from '../../api/contribution-grants.js';

const CAMPAIGN = 'astron-agent-2026-12-15';
const owner = { id: 92919259, login: 'FenjuFu' };
const contributor = { id: 42, login: 'contributor' };
const another = { id: 43, login: 'another' };
const other = { id: 55, login: 'FenjuFu' };
const payment = { method: 'alipay', account: ' test@example.invalid ', recipient: ' Test ', contact: ' optional ' };

function fixture({ enabled = true, allocations = { 42: 120, 43: 205 } } = {}) {
  const stored = new Map();
  let reads = 0;
  const claims = {
    async findOne({ _id }) { return stored.has(_id) ? { _id } : null; },
    async insertOne(record) {
      if (stored.has(record._id)) throw Object.assign(new Error('Duplicate'), { code: 11000 });
      stored.set(record._id, record);
    },
    find(filter, { projection }) {
      assert.deepEqual(filter, { campaign: CAMPAIGN });
      assert.equal(projection._id, 0);
      return { sort: () => ({
        toArray: async () => [...stored.values()].map((row) => (
          Object.fromEntries(Object.keys(projection).filter((key) => projection[key]).map((key) => [key, row[key]]))
        )),
      }) };
    },
  };
  const handler = createHandler({
    enabled, getAllocations: () => allocations,
    getAccount: async ({ account }) => account,
    getDatabase: async () => { reads++; return { collection: () => claims }; },
  });
  async function send(account, { method = 'GET', admin, campaign = CAMPAIGN, body, headers = {} } = {}) {
    let status;
    let data;
    const received = {};
    const res = {
      setHeader(key, value) { received[key] = value; },
      status(value) { status = value; return this; },
      json(value) { data = value; return this; },
    };
    await handler({
      account, method, query: { admin, campaign }, body,
      headers: {
        host: 'example.invalid', origin: 'https://example.invalid', 'content-type': 'application/json', ...headers,
      },
    }, res);
    assert.equal(received['Cache-Control'], 'private, no-store');
    return { status, data };
  }
  return { send, stored, readCount: () => reads };
}

test('signed-out, wrong account and preview requests cannot read the private list', async () => {
  const { send, readCount } = fixture();
  assert.equal((await send(null, { admin: '1' })).status, 401);
  assert.equal((await send(other, { admin: '1' })).status, 403);
  assert.equal((await send(contributor, { admin: '1' })).status, 403);
  assert.equal((await fixture({ enabled: false }).send(owner, { admin: '1' })).status, 503);
  assert.equal((await send(owner, { admin: '1', campaign: 'unknown' })).status, 404);
  assert.equal(readCount(), 0);
});

test('signed-out, unlisted, cross-origin and incomplete payment requests do not save claims', async () => {
  const { send, stored } = fixture();
  assert.equal((await send(null, { method: 'POST', body: payment })).status, 401);
  assert.deepEqual((await send(other, { method: 'POST', body: payment })).data, { status: 'ineligible', login: 'FenjuFu' });
  assert.equal((await send(contributor, { method: 'POST', body: payment, headers: { origin: 'https://different.invalid' } })).status, 403);
  assert.equal((await send(contributor, { method: 'POST', body: { account: 'valid' } })).status, 400);
  assert.equal((await send(contributor, { method: 'POST', body: { ...payment, recipient: ' ' } })).status, 400);
  assert.equal((await send(contributor, { method: 'POST', body: { method: 'paypay', account: 'old@example.invalid' } })).status, 400);
  assert.equal((await send(contributor, { method: 'POST', body: { method: 'paypal', account: '123456789' } })).status, 400);
  assert.equal(stored.size, 0);
});

test('two eligible GitHub IDs claim separately and retries cannot replace payment details', async () => {
  const { send, stored } = fixture();
  const initial = await send(contributor);
  assert.deepEqual(initial.data, { status: 'eligible', login: contributor.login, amountCents: 120 });
  const first = await send(contributor, {
    method: 'POST', body: { ...payment, githubId: 55, githubLogin: 'another', amountCents: 9999 },
  });
  const retry = await send(contributor, { method: 'POST', body: { ...payment, account: 'never replace' } });
  const second = await send(another, { method: 'POST', body: { method: 'paypal', account: ' paypal@example.invalid ' } });
  assert.deepEqual(first.data, { status: 'submitted', login: contributor.login, amountCents: 120 });
  assert.deepEqual(first, retry);
  assert.deepEqual(first, await send(contributor));
  assert.deepEqual(second.data, { status: 'submitted', login: another.login, amountCents: 205 });
  assert.equal(stored.size, 2);

  const { data } = await send(owner, { admin: '1' });
  assert.deepEqual(data.records.map(({ githubId, account, recipient, contact }) => ({ githubId, account, recipient, contact })), [
    { githubId: 42, account: 'test@example.invalid', recipient: 'Test', contact: 'optional' },
    { githubId: 43, account: 'paypal@example.invalid', recipient: '', contact: '' },
  ]);
});
