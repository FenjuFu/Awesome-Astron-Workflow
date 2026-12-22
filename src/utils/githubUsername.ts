export function contributorLogin(value: string) {
  return value.trim().replace(/^@/, '').toLowerCase();
}

export function isContributorLogin(value: string) {
  return /^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(value);
}
