import * as cookie from 'cookie';


const allocationVariables = new Map([
  ['astron-agent-2026-12-15', 'ASTRON_AGENT_GRANT_ALLOCATIONS'],
  ['astron-agent-2026-12-17', 'ASTRON_AGENT_GRANT_ALLOCATIONS_20261217'],
]);
const previousCampaigns = new Map([
  ['astron-agent-2026-12-17', 'astron-agent-2026-12-15'],
]);
const OWNER_ID = 92919259;
const METHODS = new Set(['alipay', 'cn_bank', 'paypal', 'international_bank']);
const CLAIMS = 'contribution_grant_claims';
const ADMIN_FIELDS = {
  _id: 0, githubId: 1, githubLogin: 1, amountCents: 1, method: 1,
  account: 1, recipient: 1, contact: 1, submittedAt: 1,
};

async function verifyAccount(req) {
  const token = cookie.parse(req.headers.cookie || '').gh_token;
  if (!token) return null;

  const response = await fetch('https://api.github.com/user', {
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(8000),
  });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error('GitHub account unavailable');

  const { id, login } = await response.json();
  if (!Number.isSafeInteger(id) || id <= 0 || typeof login !== 'string' || !login) {
    throw new Error('Invalid GitHub profile');
  }
  return { id, login };
}

function parsePayment(body) {
  if (!body || !METHODS.has(body.method)) return null;

  const { method, account, recipient = '', contact = '' } = body;
  if (typeof account !== 'string' || !account.trim() || account.length > 600) return null;
  const accountValue = account.trim();
  if (method === 'paypal' && (accountValue.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(accountValue))) return null;
  if (typeof recipient !== 'string' || recipient.length > 120 || (method !== 'paypal' && !recipient.trim())) {
    return null;
  }
  if (typeof contact !== 'string' || contact.length > 200) return null;

  return { method, account: accountValue, recipient: recipient.trim(), contact: contact.trim() };
}

function isSameOriginJson(req) {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) return false;
  try {
    const origin = new URL(req.headers.origin);
    return origin.host === req.headers.host
      && (origin.protocol === 'https:' || (process.env.NODE_ENV !== 'production' && origin.protocol === 'http:'));
  } catch {
    return false;
  }
}

export function createHandler({
  getDatabase = async () => {
    const { default: client } = await import('./_lib/mongodb.js');
    return (await client).db('astron_workflow');
  },
  getAccount = verifyAccount,
  getAllocations = (campaign) => JSON.parse(process.env[allocationVariables.get(campaign)] || 'null'),
  enabled = process.env.VERCEL_ENV !== 'preview',
} = {}) {
  return async function contributionGrants(req, res) {
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Vary', 'Cookie');
    const isAdmin = req.query?.admin === '1';
    const campaign = req.query?.campaign;

    if (req.method !== 'GET' && (req.method !== 'POST' || isAdmin)) {
      res.setHeader('Allow', isAdmin ? 'GET' : 'GET, POST');
      return res.status(405).json({ error: 'method' });
    }
    if (req.method === 'POST' && !isSameOriginJson(req)) {
      return res.status(403).json({ error: 'origin' });
    }

    try {
      const user = await getAccount(req);
      if (!user) return res.status(401).json({ error: 'login' });
      if (isAdmin && user.id !== OWNER_ID) return res.status(403).json({ error: 'forbidden' });
      if (!enabled) return res.status(503).json({ error: 'unavailable' });
      if (!allocationVariables.has(campaign)) return res.status(404).json({ error: 'campaign' });

      if (isAdmin) {
        const db = await getDatabase();
        const records = await db.collection(CLAIMS).find({ campaign }, { projection: ADMIN_FIELDS })
          .sort({ submittedAt: -1, _id: 1 }).toArray();
        return res.status(200).json({ records });
      }

      const id = `${campaign}:${user.id}`;
      const allocations = getAllocations(campaign);
      if (!allocations) return res.status(503).json({ error: 'unavailable' });

      const amountCents = allocations[user.id];
      if (!Number.isSafeInteger(amountCents) || amountCents <= 0) {
        return res.status(200).json({ status: 'ineligible', login: user.login });
      }
      const claims = (await getDatabase()).collection(CLAIMS);
      const submitted = { status: 'submitted', login: user.login, amountCents };
      const previousCampaign = previousCampaigns.get(campaign);
      const previousPayment = async () => {
        if (!previousCampaign) return null;
        const prior = await claims.findOne({ _id: `${previousCampaign}:${user.id}`, githubId: user.id, campaign: previousCampaign }, {
          projection: { _id: 0, method: 1, account: 1, recipient: 1, contact: 1 },
        });
        return parsePayment(prior);
      };
      if (req.method === 'GET') {
        const record = await claims.findOne({ _id: id }, { projection: { _id: 1 } });
        if (record) return res.status(200).json(submitted);
        const reusable = previousCampaign ? { canReusePayment: Boolean(await previousPayment()) } : {};
        return res.status(200).json({ status: 'eligible', login: user.login, amountCents, ...reusable });
      }

      const reuse = req.body?.reusePrevious === true;
      const payment = reuse ? await previousPayment() : parsePayment(req.body);
      if (!payment) return res.status(400).json({ error: 'payment' });

      try {
        await claims.insertOne({
          _id: id, campaign, githubId: user.id, githubLogin: user.login,
          amountCents, submittedAt: new Date(), ...payment,
          ...(reuse ? { reusedFromCampaign: previousCampaign } : {}),
        });
      } catch (error) {
        if (error.code !== 11000) throw error;
      }
      return res.status(200).json(submitted);
    } catch {
      // Driver errors may contain submitted fields, so return a generic error.
      return res.status(503).json({ error: 'unavailable' });
    }
  };
}

export default createHandler();
