import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const wikiUrl = 'https://github.com/XHToken/Spark-X2.6/wiki/Application-Cases';
const page = 'Application-Cases.md';
const sourceRepo = process.argv[2];
if (!sourceRepo) throw new Error('Pass the path to a local Spark-X2.6.wiki git clone.');

const git = (...args) => execFileSync('git', ['-C', sourceRepo, ...args], { encoding: 'utf8' }).trimEnd();
const revision = git('rev-parse', 'HEAD');
const dateAt = (ref) => new Date(git('show', '-s', '--format=%cI', ref)).toISOString().slice(0, 10);
const source = git('show', revision + ':' + page);
const data = new Map();
const aliases = new Map();
const projectKey = (repo) => 'repo:' + repo.toLowerCase();
const repoFrom = (url) => url.match(/^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)(?:\/|$)/i)?.[1];
const repoUrl = (repo) => 'https://github.com/' + repo;
// The Xinference case body links to product documentation rather than its GitHub source.
const caseAliases = { 'xorbitsai/inference': 'xinference' };

function record(id, lang, title, heading, line, { repo, historical = false } = {}) {
  const item = data.get(id) ?? { id, title: {}, section: {}, models: new Set(), repos: new Set(), links: new Set(), historical };
  item.title[lang] = title.replace(/\s+/g, ' ').trim();
  item.section[lang] = heading;
  for (const match of line.matchAll(/\bX2\.[56]\b/gi)) item.models.add('Spark-' + match[0].toUpperCase());
  for (const match of line.matchAll(/\]\((https:\/\/[^\s)]+)\)/g)) item.links.add(match[1]);
  if (repo) item.repos.add(repo);
  data.set(id, item);
}

let lang = 'en';
let heading = '';
for (const line of source.split(/\r?\n/)) {
  const header = line.match(/^#{2,5} (.+)$/)?.[1];
  if (header) {
    if (header === '中文') lang = 'zh';
    heading = header;
    continue;
  }
  const marker = line.match(/<!-- spark-case:([a-z\d-]+) -->/)?.[1];
  if (marker) {
    const title = line.match(/\*\*([^*]+)\*\*/)?.[1] ?? line.match(/\[([^\]]+)\]\(Mobile-Apps#/)?.[1];
    if (!title) throw new Error('Missing title for ' + marker);
    record(marker, lang, title, heading, line);
    continue;
  }
  const row = line.match(/^\| \[([\w.-]+\/[\w.-]+)\]\(https:\/\/github\.com\/[^)]+\) \|/);
  if (row) {
    record(projectKey(row[1]), lang, row[1], heading, line, { repo: row[1] });
    continue;
  }
  const duplicate = line.match(/^- \[([\w.-]+\/[\w.-]+)\]\(#/);
  if (duplicate) {
    const repo = duplicate[1];
    const alias = aliases.get(projectKey(repo)) ?? { repo, links: new Set() };
    for (const [, url] of line.matchAll(/\]\((https:\/\/[^\s)]+)\)/g)) alias.links.add(url);
    aliases.set(projectKey(repo), alias);
    continue;
  }
  const bullet = line.match(/^- \*\*([\w.-]+\/[\w.-]+)\*\*/);
  if (!bullet) continue;
  const repo = bullet[1];
  const historical = heading === 'Verified historical projects' || heading === '已核实的历史项目';
  record(historical ? projectKey(repo) : 'notebook:' + repo.toLowerCase(), lang, repo, heading, line, { repo, historical });
}

for (const { repo, links } of aliases.values()) {
  const key = repo.toLowerCase();
  const matches = [...data.values()].filter((item) =>
    item.id === caseAliases[key] || [...item.repos].some((name) => name.toLowerCase() === key) ||
    [...item.links].some((url) => repoFrom(url)?.toLowerCase() === key));
  if (matches.length !== 1) throw new Error('Expected one listed case for ' + repo + ', found ' + matches.length);
  matches[0].repos.add(repo);
  for (const url of links) matches[0].links.add(url);
}

const history = git('log', '--reverse', '--format=%H', revision, '--', page).split('\n').map((ref) => ({
  date: dateAt(ref),
  page: git('show', ref + ':' + page).toLowerCase(),
}));
const anchor = (heading) => encodeURIComponent(heading.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s+/g, '-'));

const entries = [...data.values()].map((item) => {
  if (!item.title.en || !item.title.zh || !item.links.size) throw new Error('Missing bilingual evidence for ' + item.id);
  const repos = [...item.repos];
  const links = [...item.links];
  const canonical = [item.title.en, ...repos].map((value) => value.toLowerCase());
  const listedOn = history.find(({ page }) => page.includes('spark-case:' + item.id) ||
    canonical.some((value) => page.includes(value)) || links.some((url) => page.includes(url.toLowerCase())))?.date;
  if (!listedOn) throw new Error('Unable to trace Wiki listing date for ' + item.id);
  const github = [...new Set(repos.map((repo) => repo.split('/')[0]))];
  // Only explicitly linked model distributions establish a Hub identity.
  const hf = [...new Set(links.flatMap((url) => {
    const match = url.match(/^https:\/\/huggingface\.co\/([\w.-]+)\/([\w.-]+)(?:\/|$)/i);
    return match && !['XHToken', 'models', 'datasets', 'spaces', 'collections'].includes(match[1]) ? [match[1]] : [];
  }))];
  const pinned = links.find((url) => /\/blob\/[a-f\d]{40}\//i.test(url)) ?? links.find((url) => !repos.some((repo) => repoUrl(repo) === url)) ?? links[0];
  return {
    id: item.id, title: item.title, category: item.section, models: [...item.models].sort(),
    listedOn, source: { en: wikiUrl + '#' + anchor(item.section.en), zh: wikiUrl + '#' + anchor(item.section.zh) },
    evidence: pinned, links, repositories: repos, github, hf, ...(item.historical ? { historical: true } : {}),
  };
});

const output = '// Generated from the fixed Spark Wiki revision by scripts/import-spark-wiki-cases.mjs.\n' +
  'export const sparkWikiCatalog = {\n' +
  '  revision: ' + JSON.stringify(revision) + ',\n' +
  '  revisionDate: ' + JSON.stringify(dateAt(revision)) + ',\n' +
  '  source: ' + JSON.stringify(wikiUrl) + ',\n' +
  '  entries: [\n' + entries.map((entry) => '    ' + JSON.stringify(entry) + ',\n').join('') +
  '  ],\n};\n';
writeFileSync(new URL('../api/_lib/spark-wiki-cases-data.js', import.meta.url), output);
console.log(JSON.stringify({
  revision, entries: entries.length,
  publicRepositories: new Set(entries.filter(({ historical }) => !historical).flatMap(({ repositories }) => repositories.map((repo) => repo.toLowerCase()))).size,
  historical: entries.filter(({ historical }) => historical).length,
  github: new Set(entries.flatMap(({ github }) => github.map((login) => login.toLowerCase()))).size,
  hf: new Set(entries.flatMap(({ hf }) => hf.map((login) => login.toLowerCase()))).size,
  unlinked: entries.filter(({ github, hf }) => !github.length && !hf.length).length,
}));
