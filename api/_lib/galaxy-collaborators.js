import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

const DIRECT_ACTIONS = { comment: 'comments', review: 'reviews', review_comment: 'reviews', close: 'closes', commit: 'code' };

function findDirectPartners(ledger, target, range, people) {
  const weights = ledger.parameters.activityWeights;
  const units = new Map();
  const seen = new Set();
  for (const event of ledger.eventLedger) {
    const { unit, login, id, kind, at } = event;
    if (!/^\d+$/.test(unit) || typeof login !== 'string' || !login || seen.has(id)) continue;
    seen.add(id);
    let work = units.get(unit);
    if (!work) {
      work = { owner: null, events: [] };
      units.set(unit, work);
    }
    if (kind === 'open') work.owner = login;
    const date = typeof at === 'string' ? at.slice(0, 10) : null;
    if (DIRECT_ACTIONS[kind] && date && (!range.from || date >= range.from) && date <= range.to) {
      work.events.push({ login, kind, date });
    }
  }

  for (const [unit, work] of units) {
    if (!work.owner) continue;
    const owner = work.owner.toLowerCase();
    const threadPartners = new Map();
    for (const event of work.events) {
      const actor = event.login.toLowerCase();
      if (actor === owner || (owner !== target && actor !== target)) continue;
      const partner = owner === target ? event.login : work.owner;
      const key = partner.toLowerCase();
      const aggregate = people.get(key) ?? {
        login: partner, score: 0, threads: 0, comments: 0, reviews: 0, closes: 0, code: 0,
        projects: new Set(), evidence: [],
      };
      aggregate.score += weights[event.kind] ?? 0;
      aggregate[DIRECT_ACTIONS[event.kind]] += 1;
      people.set(key, aggregate);
      const last = threadPartners.get(key);
      if (!last || last < event.date) threadPartners.set(key, event.date);
    }
    for (const [key, date] of threadPartners) {
      const record = people.get(key);
      record.threads += 1;
      record.projects.add(ledger.repository);
      record.evidence.push({
        repo: ledger.repository, number: unit, date,
        url: 'https://github.com/' + ledger.repository + '/issues/' + unit,
      });
    }
  }
}

export function rankGalaxyCollaborators(ledgers, scope, range, login, activeRepos = []) {
  const eligible = new Set(scope.map((repo) => repo.toLowerCase()));
  const active = new Set(activeRepos.map((repo) => repo.toLowerCase()));
  const covered = ledgers.filter((ledger) => eligible.has(ledger.repository.toLowerCase()));
  const people = new Map();
  for (const ledger of covered) findDirectPartners(ledger, login.toLowerCase(), range, people);
  const top = [...people.values()].sort((a, b) => b.score - a.score || b.threads - a.threads ||
    b.projects.size - a.projects.size || a.login.localeCompare(b.login)).slice(0, 3);
  const cutoffs = covered.map((ledger) => ledger.capture.completedAt?.slice(0, 10)).filter(Boolean).sort();
  return {
    top: top.map(({ projects, evidence, ...person }) => ({
      ...person,
      repoCount: projects.size,
      evidence: evidence.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 2),
    })),
    coveredRepos: covered.length,
    scopeRepos: eligible.size,
    coveredActiveRepos: covered.filter((ledger) => active.has(ledger.repository.toLowerCase())).length,
    activeRepos: active.size,
    earliestCutoff: cutoffs[0] ?? null,
    latestCutoff: cutoffs.at(-1) ?? null,
  };
}

let ledgerPromise;

async function readLedgers() {
  const dir = path.join(process.cwd(), 'public', 'galaxy-data');
  const names = (await readdir(dir)).filter((name) => name.endsWith('-calculation.json'));
  const results = await Promise.allSettled(names.map(async (name) => {
    const data = JSON.parse(await readFile(path.join(dir, name), 'utf8'));
    if (!data.repository || !Array.isArray(data.eventLedger) || !data.parameters?.activityWeights || !data.capture) {
      throw new Error('Invalid Galaxy collaboration ledger ' + name);
    }
    return { repository: data.repository, eventLedger: data.eventLedger, parameters: data.parameters, capture: data.capture };
  }));
  return results.flatMap((result) => result.status === 'fulfilled' ? [result.value] : []);
}

export async function getGalaxyCollaborators(scope, range, login, activeRepos) {
  ledgerPromise ??= readLedgers().catch((error) => {
    console.warn('Could not read Galaxy collaboration ledgers:', error.message);
    return [];
  });
  return rankGalaxyCollaborators(await ledgerPromise, scope, range, login, activeRepos);
}
