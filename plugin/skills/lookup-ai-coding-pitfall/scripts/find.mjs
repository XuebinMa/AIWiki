#!/usr/bin/env node
// Searches the public AiWiki index, or prints one entry. No dependencies.
import {pathToFileURL} from 'node:url';

const INDEX_URL = process.env.AIWIKI_INDEX_URL ?? 'https://xuebinma.github.io/AIWiki/api/index-v2.json';
const TIMEOUT_MS = 20_000;
const MAX_RESULTS = 6;
const WEIGHTS = [['title', 3], ['title_en', 3], ['legacy_id', 3], ['tags', 2], ['tags_en', 2], ['summary', 1], ['summary_en', 1]];
const CJK = /\p{Script=Han}/u;
const USAGE = 'Usage: find.mjs <keywords...> | find.mjs --read <id> [--zh]';

/** Chinese has no spaces, so longer runs are matched by overlapping pairs. */
function termsOf(query) {
  const words = query.toLowerCase().match(/\p{Script=Han}+|[\p{L}\p{N}]+/gu) ?? [];
  const terms = words.flatMap((word) =>
    CJK.test(word) && word.length > 2 ? Array.from({length: word.length - 1}, (_, i) => word.slice(i, i + 2)) : [word]);
  return [...new Set(terms)];
}

const searchable = (entry) => WEIGHTS.map(([name, weight]) => [[entry[name] ?? ''].flat().join(' ').toLowerCase(), weight]);

/** Ranks entries by matched terms; a term found in few entries counts for more. */
export function search(entries, query) {
  const pages = entries.map((entry) => ({entry, fields: searchable(entry)}));
  const best = (fields, term) => Math.max(...fields.map(([text, weight]) => (text.includes(term) ? weight : 0)));
  const terms = termsOf(query).map((term) => {
    const hits = pages.filter(({fields}) => best(fields, term) > 0).length;
    return {term, rarity: Math.log((entries.length + 1) / (hits + 1))};
  });
  return pages
    .map(({entry, fields}) => ({entry, score: terms.reduce((sum, {term, rarity}) => sum + rarity * best(fields, term), 0)}))
    .filter(({score}) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_RESULTS)
    .map(({entry}) => entry);
}

async function download(url) {
  const response = await fetch(url, {signal: AbortSignal.timeout(TIMEOUT_MS)});
  if (!response.ok) throw new Error(`HTTP ${response.status} from ${url}`);
  return response;
}

const describe = (entry) => [
  `${entry.id}  [${entry.kind}, verified ${entry.verified_at || 'date not given'}]`,
  `  ${entry.title_en} / ${entry.title}`,
  `  ${entry.summary_en}`,
  `  ${entry.url_en}`,
  `  ${entry.url}`,
].join('\n');

async function main(args) {
  const chinese = args.includes('--zh');
  const words = args.filter((arg) => arg !== '--zh');
  if (words.length === 0 || (words[0] === '--read' && words.length !== 2)) throw new Error(USAGE);
  const {entries} = await (await download(INDEX_URL)).json();
  if (words[0] !== '--read') {
    const found = search(entries, words.join(' '));
    return found.length > 0 ? found.map(describe).join('\n\n') : 'No entry matches. Try other keywords.';
  }
  const entry = entries.find(({id}) => id === words[1]);
  if (!entry) throw new Error(`no entry has the id "${words[1]}"; search first`);
  return `${describe(entry)}\n\n${await (await download(chinese ? entry.raw : entry.raw_en)).text()}`;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    console.log(await main(process.argv.slice(2)));
  } catch (error) {
    const detail = [error.message, error.cause?.message ?? error.cause?.code].filter(Boolean).join(': ');
    console.error(`AiWiki lookup failed: ${detail}`);
    process.exitCode = 1;
  }
}
