export function profileHandle(value: string, hostname: 'github.com' | 'huggingface.co') {
  const input = value.trim();
  if (input.startsWith('https://')) {
    try {
      const url = new URL(input);
      const handle = url.pathname.match(/^\/([^/]+)\/?$/)?.[1];
      if ((url.hostname === hostname || url.hostname === 'www.' + hostname) &&
          !url.username && !url.password && !url.port && handle) return handle;
    } catch { /* Leave invalid profile links for the username validator. */ }
  }
  return input.replace(/^@/, '');
}

export function contributorLogin(value: string) {
  return profileHandle(value, 'github.com').toLowerCase();
}

export function isContributorLogin(value: string) {
  return /^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(value);
}
