const HUB = 'https://huggingface.co';
const PAGE_LIMIT = 20;
const HTML_ESCAPES = { amp: '&', quot: '"', lt: '<', gt: '>', apos: "'", '#39': "'", '#x27': "'" };

function readHistoryPage(html, repo) {
  // The Hub commit API lists the whole repository. The file-history page provides
  // its README-only commit list as the structured payload for CommitHistoryList.
  const value = html.match(/data-target="CommitHistoryList"\s+data-props="([^"]*)"/)?.[1];
  const data = value && JSON.parse(value.replace(/&(amp|quot|lt|gt|apos|#39|#x27);/g, (_, entity) => HTML_ESCAPES[entity]));
  if (data?.repo?.name !== repo || data.repo.type !== 'model' || !Array.isArray(data.commits)) {
    throw new Error('Invalid Hugging Face model card history');
  }
  return data.commits;
}

export async function readModelCardHistory(fetcher, repo, signal) {
  const encoded = repo.split('/').map(encodeURIComponent).join('/');
  const base = HUB + '/' + encoded;
  const path = base + '/commits/main/README.md';
  const rows = new Map();
  let encounteredPage = false;
  let complete = true;
  let atStart = false;
  let oldest = null;
  for (let page = 0; page < PAGE_LIMIT; page += 1) {
    try {
      const response = await fetcher(new URL(path + (page ? '?p=' + page : '')), {
        signal, redirect: 'error', cache: 'no-store', headers: { Accept: 'text/html' },
      });
      if (!response.ok) throw new Error('Hugging Face file history returned ' + response.status);
      const html = await response.text();
      const commits = readHistoryPage(html, repo);
      encounteredPage = true;
      for (const item of commits) {
        const sha = item?.commit?.id;
        const date = Date.parse(item?.date);
        const concrete = typeof sha === 'string' && /^[a-f0-9]{40}$/i.test(sha) && Number.isFinite(date) && Array.isArray(item.authors);
        oldest = concrete ? sha : null;
        if (!concrete || rows.has(sha)) {
          complete = false;
          continue;
        }
        rows.set(sha, {
          repo,
          date: new Date(date).toISOString().slice(0, 10),
          title: typeof item.subject === 'string' ? item.subject.slice(0, 160) : '',
          authors: item.authors.flatMap((author) =>
            author?._id && typeof author.user === 'string' ? [author.user.toLowerCase()] : []),
          url: base + '/commit/' + sha,
        });
      }
      if (!html.includes('href="?p=' + (page + 1) + '"')) {
        atStart = true;
        break;
      }
    } catch (error) {
      if (!encounteredPage) throw error;
      break;
    }
  }
  return {
    complete: complete && atStart,
    items: [...rows.entries()].flatMap(([sha, item]) => {
      // If an older page is unavailable, the last observed change could be the
      // initial upload. Leave that change unclassified until its history is available.
      if (sha === oldest && !atStart) return [];
      return [{ ...item, kind: atStart && sha === oldest ? 'upload' : 'update' }];
    }),
  };
}

export function summarizeHubCommits(index, user, { from, to }) {
  const items = index.items.filter(({ authors, date }) => authors.includes(user) && (!from || date >= from) && date <= to)
    .sort((a, b) => (b.timestamp ?? b.date).localeCompare(a.timestamp ?? a.date) || a.repo.localeCompare(b.repo))
    .map(({ repo, date, title, url, kind }) => ({ repo, date, title, url, kind }));
  const uploads = items.filter(({ kind }) => kind === 'upload').length;
  return {
    count: index.available ? items.length : null,
    uploads,
    updates: items.length - uploads,
    complete: index.complete,
    covered: index.covered,
    scope: index.scope,
    items,
  };
}
