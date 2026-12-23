import { sparkWikiCatalog } from './spark-wiki-cases-data.js';

export { sparkWikiCatalog };

export function wikiCasesForAccount(platform, login, range) {
  const account = login.toLowerCase();
  return sparkWikiCatalog.entries.filter((entry) => entry[platform].some((owner) => owner.toLowerCase() === account) &&
    (!range?.from || entry.listedOn >= range.from) && (!range || entry.listedOn <= range.to));
}
