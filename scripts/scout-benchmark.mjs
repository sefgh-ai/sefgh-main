// Builds the queries that measure Scout's search (SCOUT-001), from lists of
// repositories that other people curate:
//
//   GITHUB_PUBLIC_READ_TOKEN=... node scripts/scout-benchmark.mjs --out=<folder outside the repository> [--baseline]
//   cd backend && go run ./cmd/scoutbench -queries <folder>/queries.json -answers <folder>/answers.gob -split test
//
// A query is a section's own description, the list's words and not ours, and
// the relevant repositories are the ones filed under it. Each query is in
// the "tune" or the "test" half by a hash of its text. Change the engine by
// looking at "tune" only, and run "test" once, at the end.
//
// The lists are fetched when this runs and are not kept in the repository:
// their licences differ. --baseline also measures GitHub's plain search with
// the text as typed, which is what /search does. Public data, read only.
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const RAW = 'https://raw.githubusercontent.com';
export const LISTS = {
  'awesome-go': { url: `${RAW}/avelino/awesome-go/main/README.md`, language: 'Go', read: described },
  'awesome-python': { url: `${RAW}/vinta/awesome-python/master/README.md`, language: 'Python', read: described },
  'awesome-rust': { url: `${RAW}/rust-unofficial/awesome-rust/main/README.md`, language: 'Rust', read: headings },
  'awesome-nodejs': { url: `${RAW}/sindresorhus/awesome-nodejs/main/readme.md`, language: 'Node.js', read: headings },
  'awesome-selfhosted': { url: `${RAW}/awesome-selfhosted/awesome-selfhosted/master/README.md`, read: alternatives },
};

const repoIn = (url) => /^https?:\/\/github\.com\/([A-Za-z0-9][\w.-]*)\/([\w.-]+?)(?:\.git)?\/?(?:[#?\s].*)?$/.exec(url)?.slice(1, 3).join('/');
const firstRepo = (line) => { const m = /^\s*[-*] \[[^\]]+\]\(([^)]+)\)/.exec(line); return m && repoIn(m[1]); };
const plainLinks = (text) => text.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');

/** "need": sections with a description, "_Libraries for parsing HTML._" */
function described(markdown, language) {
  const out = [];
  let description = null, inSection = false, repos = [];
  const flush = () => {
    // A cross-reference ("Also see ...") is not part of the need.
    const text = plainLinks((description || '').replace(/^_|_$/g, '').replace(/[.,;]?\s*\(?\b(?:Also see|See also|see also|See \[|see \[).*$/, '')).replace(/[\s.*_]+$/, '')
      .replace(/^(librar|package|tool|framework|module|software)(?:ies|y|s)?\b(?:\s+and\s+(?:libraries|tools|frameworks|packages|software|clients))?/i, (_, stem) => (stem.toLowerCase() === 'librar' ? 'library' : stem.toLowerCase()));
    if (/^(library|package|tool|framework|software|module)\b/i.test(text) && repos.length >= 3) out.push({ kind: 'need', query: `${language} ${text}`, relevant: repos });
  };
  for (const line of markdown.split('\n')) {
    if (/^#{2,5} /.test(line)) { flush(); inSection = true; description = null; repos = []; continue; }
    if (inSection && !description && /^_[^_].*_\s*$/.test(line.trim())) description = line.trim();
    const repo = firstRepo(line);
    if (repo) repos.push(repo);
  }
  flush();
  return out;
}

/** "keywords": sections known by their heading only, "rust text editors". */
function headings(markdown, language) {
  const out = [];
  let heading = null, repos = [];
  const flush = () => { if (heading && repos.length >= 3) out.push({ kind: 'keywords', query: `${language} ${heading}`.toLowerCase(), relevant: repos }); };
  for (const line of markdown.split('\n')) {
    const m = /^#{2,5} (.+)/.exec(line);
    if (m) { flush(); heading = plainLinks(m[1]).trim(); repos = []; continue; }
    const repo = firstRepo(line);
    if (repo) repos.push(repo);
  }
  flush();
  return out;
}

/** "alternative": entries that say "(alternative to X, Y)". */
function alternatives(markdown) {
  const byProduct = new Map();
  for (const line of markdown.split('\n')) {
    const products = /\(alternative to ([^)]+)\)/i.exec(line)?.[1];
    const repo = products && (repoIn(/\[Source Code\]\(([^)]+)\)/.exec(line)?.[1] || '') || firstRepo(line));
    if (!repo) continue;
    for (const product of products.split(/,| and | or |\//).map((p) => p.trim().replace(/\.$/, ''))) {
      if (product.length > 1 && product.length < 30 && product.toLowerCase() !== 'etc') byProduct.set(product, [...(byProduct.get(product) || []), repo]);
    }
  }
  return [...byProduct].filter(([, repos]) => new Set(repos).size >= 2).map(([product, relevant]) => ({ kind: 'alternative', query: `open source alternative to ${product}`, relevant }));
}

// Nine texts were cleaned up after the halves were drawn. They stay in the
// half they were in, so that nothing tuned on moves into the test.
const DRAWN = {
  tune: ['Python framework for neural networks and deep learning', 'Python library for building RESTful, GraphQL, and RPC APIs', 'Python library for connecting and operating databases', 'Python library for scheduling jobs', 'Python library for package and dependency management'],
  test: ['Python tool for static analysis, linters and code quality checkers', 'Python library for testing codebases', 'Python library for mocking dependencies and generating test data', 'Python library for working with task queues'],
};

/** Every query of the given lists, { name: markdown }. */
export function buildQueries(markdowns) {
  const hash = (kind, text) => createHash(kind).update(text).digest('hex');
  return Object.entries(markdowns).flatMap(([source, markdown]) => LISTS[source].read(markdown, LISTS[source].language).map((q) => {
    const id = `${q.kind.slice(0, 3)}-${hash('sha1', source + q.query).slice(0, 8)}`;
    const split = Object.keys(DRAWN).find((half) => DRAWN[half].includes(q.query)) || (parseInt(hash('md5', id).at(-1), 16) % 2 ? 'tune' : 'test');
    return { id, ...q, source, split, relevant: [...new Set(q.relevant.map((r) => r.toLowerCase()))] };
  }));
}

async function graphql(query, variables) {
  for (let attempt = 1; ; attempt++) {
    try {
      const reply = await fetch('https://api.github.com/graphql', { method: 'POST', headers: { Authorization: `Bearer ${process.env.GITHUB_PUBLIC_READ_TOKEN}`, 'User-Agent': 'SEFGH' }, body: JSON.stringify({ query, variables }), signal: AbortSignal.timeout(20000) });
      const { data } = await reply.json();
      if (data) return data;
      throw new Error(`GitHub answered ${reply.status}`);
    } catch (error) {
      if (attempt === 3) throw error;
      await new Promise((done) => setTimeout(done, attempt * 1500));
    }
  }
}

async function inTurns(items, parallel, work) {
  let next = 0;
  await Promise.all(Array.from({ length: parallel }, async () => { while (next < items.length) await work(items[next++]); }));
}

/** Follows moved repositories and drops the ones that are archived or gone. */
async function settle(queries) {
  const names = [...new Set(queries.flatMap((q) => q.relevant))], now = new Map(), chunks = [];
  for (let at = 0; at < names.length; at += 40) chunks.push(names.slice(at, at + 40));
  await inTurns(chunks, 6, async (chunk) => {
    const variables = Object.fromEntries(chunk.flatMap((name, i) => [[`o${i}`, name.split('/')[0]], [`n${i}`, name.split('/')[1]]]));
    const data = await graphql(`query(${chunk.map((_, i) => `$o${i}:String!$n${i}:String!`).join('')}){${chunk.map((_, i) => `a${i}:repository(owner:$o${i},name:$n${i}){nameWithOwner isArchived}`).join(' ')}}`, variables);
    chunk.forEach((name, i) => { const repo = data[`a${i}`]; if (repo && !repo.isArchived) now.set(name, repo.nameWithOwner.toLowerCase()); });
  });
  return queries.map((q) => ({ ...q, relevant: [...new Set(q.relevant.map((name) => now.get(name)).filter(Boolean))] })).filter((q) => q.relevant.length >= 2);
}

/** Binary nDCG@10 over the first eight results, and whether one of five is right. */
export function score(found, relevant) {
  const gain = (hits) => hits.reduce((sum, hit, i) => sum + (hit ? 1 / Math.log2(i + 2) : 0), 0);
  const hits = found.slice(0, 8).map((name) => relevant.includes(name.toLowerCase()));
  return { ndcg: gain(hits) / gain(Array(Math.min(10, relevant.length)).fill(true)), hit5: hits.slice(0, 5).includes(true) };
}

async function baseline(queries) {
  const totals = {};
  await inTurns(queries, 6, async (q) => {
    const { search } = await graphql('query($q:String!){search(type:REPOSITORY,first:8,query:$q){repositoryCount nodes{...on Repository{nameWithOwner}}}}', { q: q.query });
    const { ndcg, hit5 } = score(search.nodes.map((n) => n.nameWithOwner), q.relevant);
    const t = (totals[`${q.kind} ${q.split}`] ??= { n: 0, nothing: 0, ndcg: 0, hit5: 0 });
    t.n++; t.nothing += search.repositoryCount === 0; t.ndcg += ndcg; t.hit5 += hit5;
  });
  for (const [name, t] of Object.entries(totals).sort()) console.log(`${name.padEnd(18)} n ${String(t.n).padStart(3)}  nothing ${Math.round((100 * t.nothing) / t.n)}%  nDCG@10 ${(t.ndcg / t.n).toFixed(3)}  hit@5 ${Math.round((100 * t.hit5) / t.n)}%`);
}

async function main() {
  const out = process.argv.find((a) => a.startsWith('--out='))?.slice(6);
  if (!out || !process.env.GITHUB_PUBLIC_READ_TOKEN) throw new Error('Usage: GITHUB_PUBLIC_READ_TOKEN=... node scripts/scout-benchmark.mjs --out=<folder> [--baseline]');
  const markdowns = Object.fromEntries(await Promise.all(Object.entries(LISTS).map(async ([name, { url }]) => {
    const reply = await fetch(url, { signal: AbortSignal.timeout(30000) });
    if (!reply.ok) throw new Error(`${name}: ${reply.status}`);
    return [name, await reply.text()];
  })));
  const queries = await settle(buildQueries(markdowns));
  mkdirSync(resolve(out), { recursive: true });
  writeFileSync(join(resolve(out), 'queries.json'), JSON.stringify(queries, null, 1));
  console.log(`${queries.length} queries written`);
  if (process.argv.includes('--baseline')) await baseline(queries);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
