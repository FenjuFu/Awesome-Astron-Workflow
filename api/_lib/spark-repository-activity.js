const GIT_SHA = /^[a-f0-9]{40}$/i;
const INITIAL_TREE_LIMIT = 6;

function isReadmeTemplate(readme) {
  const text = readme.trim();
  if (!text) return true;
  const metadata = text.match(/^---\s*\r?\n([\s\S]*?)\r?\n---$/)?.[1];
  return metadata !== undefined && /^license:\s*[^\r\n]+$/i.test(metadata.trim());
}

export async function classifyRepositoryCommits({ get, readReadme, history, apiPath, webPath, repo }) {
  let complete = history.complete;
  const events = new Map();
  for (const commit of history.items) {
    const time = Date.parse(commit?.date);
    if (!GIT_SHA.test(commit?.id ?? '') || !Number.isFinite(time) || !Array.isArray(commit.authors)) {
      complete = false;
      continue;
    }
    if (events.has(commit.id)) continue;
    events.set(commit.id, {
      repo,
      sha: commit.id,
      timestamp: new Date(time).toISOString(),
      date: new Date(time).toISOString().slice(0, 10),
      title: typeof commit.title === 'string' ? commit.title.slice(0, 160) : '',
      // Hub's commit API provides an avatar for linked Hub users. Pure Git
      // author names also appear in the response, without a linked profile.
      authors: commit.authors.flatMap((author) => typeof author?.user === 'string' &&
        typeof author.avatar === 'string' && author.avatar ? [author.user.toLowerCase()] : []),
      url: webPath + '/commit/' + commit.id,
      kind: 'update',
    });
  }
  const items = [...events.values()];
  if (complete) {
    const candidates = Math.min(INITIAL_TREE_LIMIT, items.length);
    for (let i = 0; i < candidates; i += 1) {
      const earliest = items.at(-1);
      try {
        const { data: files, next } = await get(apiPath + '/tree/' + earliest.sha);
        if (!Array.isArray(files) || files.some((file) => typeof file?.path !== 'string')) throw new Error('Invalid Hub commit tree');
        const content = files.filter(({ path }) => path !== '.gitattributes');
        if (content.some(({ path }) => path !== 'README.md') ||
            (content.length > 0 && !isReadmeTemplate(await readReadme(webPath + '/raw/' + earliest.sha + '/README.md')))) {
          earliest.kind = 'upload';
          return { items, complete };
        }
        if (next) break;
        items.pop();
      } catch {
        break;
      }
    }
    if (!items.length) return { items, complete };
  }
  // Until the oldest remaining commit can be verified, it may be the initial upload.
  return { items: items.slice(0, -1), complete: false };
}
