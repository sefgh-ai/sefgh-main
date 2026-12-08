// The Go data proxy's browser half (DATA-PROXY-001): which requests the
// browser's Supabase client sends through /api/data, and whether the
// proxy's rules (backend/internal/dataproxy/policy.json) allow every
// database write the code makes. The Go half is tested in the dataproxy
// package; together they forward each request unchanged.
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { register } from 'node:module';
import { test } from 'node:test';
register('./route-loader.mjs', import.meta.url);
const { PROXY_AREAS, proxyArea } = await import('../../src/lib/go-areas.mjs');
const { routedFetch, serverRoutedFetch } = await import('../../src/lib/supabase/data-routing.js');

const root = new URL('../../', import.meta.url);
const policy = JSON.parse(await readFile(new URL('backend/internal/dataproxy/policy.json', root), 'utf8'));
const SUPABASE = 'https://project.supabase.co';

test('the browser routes exactly the tables the Go policy serves', () => {
  assert.deepEqual(
    Object.fromEntries(Object.entries(PROXY_AREAS).map(([area, targets]) => [area, [...targets].sort()])),
    Object.fromEntries(Object.entries(policy).map(([area, rules]) => [area, Object.keys(rules).sort()])),
  );
  const all = Object.values(PROXY_AREAS).flat();
  assert.equal(new Set(all).size, all.length, 'a table belongs to one area');
  // Search history and onboarding have endpoints of their own.
  for (const own of ['search_history', 'onboarding_data']) assert.equal(proxyArea(own), null);
});

// P7-08b: every proxied table always goes through Go, with no switch and no
// direct path.
test('every proxied table goes through Go, with the request unchanged', async () => {
  const sent = [];
  const answer = (status, mark) => new Response('[]', { status, headers: mark ? { 'x-sefgh-backend': 'go' } : {} });
  let next = () => answer(200, true);
  const fetchImpl = async (input, init) => { sent.push([String(input), init]); return next(); };
  const route = routedFetch(`${SUPABASE}/`, fetchImpl);
  const init = { method: 'PATCH', headers: { Authorization: 'Bearer t' }, body: '{"title":"x"}' };

  await route(`${SUPABASE}/rest/v1/user_conversations?id=eq.c1&select=*`, init);
  await route(`${SUPABASE}/rest/v1/rpc/log_user_activity`, init);
  await route(`${SUPABASE}/rest/v1/notifications?select=*`, init);
  await route(`${SUPABASE}/rest/v1/search_history?select=*`, init); // its own endpoint, never via the Data API
  await route(`${SUPABASE}/rest/v1/api_keys?select=*`, init); // not proxied
  await route(`${SUPABASE}/auth/v1/user`, init); // not the Data API
  await route(`${SUPABASE}/storage/v1/object/avatars/a.png`, init);
  assert.deepEqual(sent.map(([url]) => url), [
    '/api/data/conversations/rest/v1/user_conversations?id=eq.c1&select=*',
    '/api/data/activity/rest/v1/rpc/log_user_activity',
    '/api/data/notifications/rest/v1/notifications?select=*',
    `${SUPABASE}/rest/v1/search_history?select=*`,
    `${SUPABASE}/rest/v1/api_keys?select=*`,
    `${SUPABASE}/auth/v1/user`,
    `${SUPABASE}/storage/v1/object/avatars/a.png`,
  ]);
  assert.ok(sent.every(([, given]) => given === init), 'method, headers and body are passed on as they are');

  // Any answer is the answer, a 404 without Go's mark (a missing rewrite)
  // included: no going round Go to Supabase.
  for (const [status, mark] of [[404, false], [404, true], [403, true]]) {
    sent.length = 0;
    next = () => answer(status, mark);
    assert.equal((await route(`${SUPABASE}/rest/v1/projects?select=*`, init)).status, status);
    assert.deepEqual(sent.map(([url]) => url), ['/api/data/home/rest/v1/projects?select=*']);
  }
});

// The real supabase-js client with the routing fetch, as client.js builds it.
test('supabase-js sends its requests through the routing fetch unchanged', async () => {
  const { createClient } = await import('@supabase/supabase-js');
  const sent = [];
  const fetchImpl = async (input, init) => {
    sent.push({ url: String(input), headers: new Headers(init?.headers) });
    return new Response('[{"id":"n1"}]', { status: 200, headers: { 'content-type': 'application/json', 'x-sefgh-backend': 'go' } });
  };
  const client = createClient(SUPABASE, 'public-key', { global: { fetch: routedFetch(SUPABASE, fetchImpl) }, auth: { persistSession: false } });
  client.auth.getSession = async () => ({ data: { session: { access_token: 'user-token' } }, error: null });
  const { data, error } = await client.from('notifications').select('*').eq('user_id', 'u1');
  assert.equal(error, null);
  assert.deepEqual(data, [{ id: 'n1' }]);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].url, '/api/data/notifications/rest/v1/notifications?select=*&user_id=eq.u1');
  assert.equal(sent[0].headers.get('authorization'), 'Bearer user-token');
  assert.equal(sent[0].headers.get('apikey'), 'public-key');
});

// On the server there is no same-origin rewrite: proxied tables go to the Go
// server named by SEFGH_GO_API_URL. Without it they fail, never reaching
// Supabase directly; everything else still goes to Supabase.
test('a server client sends proxied tables to the Go server itself (DATA-010)', async () => {
  const GO = 'https://go.example';
  const sent = [];
  const fetchImpl = async (input, init) => { sent.push([String(input), init]); return new Response('[]', { status: 200, headers: { 'x-sefgh-backend': 'go' } }); };
  const init = { method: 'GET', headers: { Authorization: 'Bearer t' } };
  for (const missing of ['', null]) {
    const unrouted = serverRoutedFetch(SUPABASE, missing, fetchImpl);
    const failed = await unrouted(`${SUPABASE}/rest/v1/repo_votes?select=vote_type`, init);
    assert.equal(failed.status, 503);
    assert.equal((await failed.json()).code, 'SEFGH503');
    await unrouted(`${SUPABASE}/auth/v1/user`, init);
    assert.deepEqual(sent.map(([url]) => url), [`${SUPABASE}/auth/v1/user`], 'only Auth reached Supabase');
    sent.length = 0;
  }
  const route = serverRoutedFetch(SUPABASE, `${GO}/`, fetchImpl);
  await route(`${SUPABASE}/rest/v1/repo_votes?select=vote_type`, init);
  await route(`${SUPABASE}/rest/v1/notifications?select=*`, init);
  await route(`${SUPABASE}/auth/v1/user`, init);
  assert.deepEqual(sent.map(([url]) => url), [
    `${GO}/api/data/repo-page/rest/v1/repo_votes?select=vote_type`,
    `${GO}/api/data/notifications/rest/v1/notifications?select=*`,
    `${SUPABASE}/auth/v1/user`,
  ]);
  assert.ok(sent.every(([, given]) => given === init));
});

// The repository page's real data module (src/lib/repo/sefghData.js) on a
// supabase-js client with the server's routing fetch. It runs only on the
// server, so before DATA-010 the repo-page switch reached none of its reads.
test('the repository page reads through Go', async () => {
  const { createClient } = await import('@supabase/supabase-js');
  const { fetchSefghData } = await import('../../src/lib/repo/sefghData.js');
  const GO = 'https://go.example';
  const sent = [];
  const fetchImpl = async (input, init) => {
    const url = String(input);
    sent.push({ url, headers: new Headers(init?.headers) });
    const table = url.match(/\/rest\/v1\/([a-z_]+)/)?.[1];
    // One top-level comment, so its author's profile and its replies are read too.
    const rows = table === 'profiles' ? [{ full_name: 'Ada', avatar_url: null }]
      : table === 'repo_comments' && url.includes('parent_id=is.null') ? [{ id: 'c1', user_id: 'u2', parent_id: null }]
        : [];
    return new Response(JSON.stringify(rows), { status: 200, headers: { 'content-type': 'application/json', 'x-sefgh-backend': 'go' } });
  };
  const client = createClient(SUPABASE, 'public-key', { global: { fetch: serverRoutedFetch(SUPABASE, GO, fetchImpl) }, auth: { persistSession: false } });
  client.auth.getSession = async () => ({ data: { session: { access_token: 'user-token' } }, error: null });
  client.auth.getUser = async () => ({ data: { user: { id: 'u1' } }, error: null });

  const data = await fetchSefghData(client, 'octo/demo');
  assert.equal(data.comments[0]?.user_name, 'Ada');
  const reads = sent.filter(({ url }) => url.includes('/rest/v1/'));
  assert.deepEqual([...new Set(reads.map(({ url }) => url.match(/\/rest\/v1\/([a-z_]+)/)[1]))].sort(),
    ['profiles', 'repo_collections', 'repo_comments', 'repo_ratings', 'repo_votes']);
  for (const { url, headers } of reads) {
    const table = url.match(/\/rest\/v1\/([a-z_]+)/)[1];
    const prefix = `${GO}/api/data/${proxyArea(table)}/rest/v1/`;
    assert.ok(url.startsWith(prefix), `${url} should start with ${prefix}`);
    assert.equal(headers.get('authorization'), 'Bearer user-token');
  }
});

// Code that makes a server Supabase client. Since P7-08b every one is routed
// (src/lib/supabase/server.js has no option), so each either reads or writes
// proxied tables through Go, or touches none. A new one must be added here.
const SERVER_CLIENTS = {
  'src/app/repo/[owner]/[repo-name]/page.js': 'proxied tables',
  'src/app/auth/callback/route.js': 'proxied tables',
  'src/app/api/playground/keys/route.js': 'no proxied table',
  'src/lib/ai/session.js': 'auth only',
};

test('server code makes plain clients, and only the listed ones', async () => {
  const users = [];
  const walk = async (dir) => {
    for (const entry of await readdir(new URL(dir, root), { withFileTypes: true })) {
      const path = `${dir}${entry.name}`;
      if (entry.isDirectory()) await walk(`${path}/`);
      else if (/\.(js|jsx|mjs)$/.test(entry.name) && path !== 'src/lib/supabase/server.js' && (await readFile(new URL(path, root), 'utf8')).includes('@/lib/supabase/server')) users.push(path);
    }
  };
  await walk('src/');
  assert.deepEqual(users.sort(), Object.keys(SERVER_CLIENTS).sort());
  const server = await readFile(new URL('src/lib/supabase/server.js', root), 'utf8');
  // No opt-in: every server client is routed.
  assert.match(server, /export async function createClient\(\) \{/);
  assert.match(server, /global: \{ fetch: serverRoutedFetch\(url\) \}/);
  for (const [file, kind] of Object.entries(SERVER_CLIENTS)) {
    const text = await readFile(new URL(file, root), 'utf8');
    const made = [...text.matchAll(/\bcreateClient\(([^)]*)\)/g)].map((m) => m[1].replace(/\s+/g, ''));
    assert.ok(made.length > 0, `${file} makes a client`);
    assert.deepEqual(made.filter((args) => args !== ''), [], `${file} passes no option`);
    if (kind === 'auth only') assert.doesNotMatch(text, /\.(from|rpc)\(/, `${file} uses Auth only`);
    if (kind === 'no proxied table') {
      for (const [, table] of text.matchAll(/\.from\(\s*['"]([a-z_]+)['"]/g)) assert.equal(proxyArea(table), null, `${file}: ${table}`);
    }
  }
});

// Every database write the code makes on a proxied table, by file, in the
// browser and on the server. When code adds one, this list
// and, after review, policy.json change with it.
const WRITES = [
  ['src/app/auth/callback/route.js', 'notifications', 'insert', ['user_id', 'title', 'message', 'type', 'link']],
  ['src/lib/notifications.js', 'notifications', 'insert', ['user_id', 'title', 'message', 'type', 'link']],
  ['src/lib/notifications.js', 'notifications', 'update', ['is_read']],
  ['src/lib/notifications.js', 'notifications', 'update', ['is_read']],
  ['src/lib/notifications.js', 'notifications', 'delete', []],
  ['src/contexts/NotificationContext.js', 'notifications', 'update', ['is_read']],
  ['src/contexts/NotificationContext.js', 'notifications', 'update', ['is_read']],
  ['src/contexts/NotificationContext.js', 'notifications', 'delete', []],
  ['src/contexts/NotificationContext.js', 'notifications', 'delete', []],
  ['src/hooks/notifications/useNotifications.js', 'notifications', 'update', ['is_read']],
  ['src/hooks/notifications/useNotifications.js', 'notifications', 'delete', []],
  ['src/hooks/useSendNotification.js', 'notifications', 'insert', ['user_id', 'title', 'message', 'type', 'link']],
  ['src/hooks/profile/useProfileData.js', 'profiles', 'update', ['bio', 'website']],
  ['src/lib/supabase/profiles.js', 'profiles', 'update', ['(generic, no caller)']],
  ['src/hooks/home/useCategories.js', 'categories', 'insert', ['name', 'icon', 'type', 'description', 'usage_count', 'is_active']],
  ['src/hooks/home/useCategories.js', 'categories', 'update', ['(generic, no caller)']],
  ['src/hooks/home/useCategories.js', 'categories', 'update', ['is_active']],
  ['src/hooks/submissions/useSubmissions.js', 'repo_submissions', 'delete', []],
  ['src/components/SubmitProjectDialog.jsx', 'repo_submissions', 'insert', ['user_id', 'url', 'title', 'description', 'tags']],
  // SUBMISSIONS-001: the inline form's insert, the same fields as the old dialog.
  ['src/hooks/submissions/useSubmissions.js', 'repo_submissions', 'insert', ['user_id', 'url', 'title', 'description', 'tags']],
  ['src/lib/supabase/conversations.js', 'user_conversations', 'insert', ['user_id', 'title', 'messages', 'model']],
  ['src/lib/supabase/conversations.js', 'user_conversations', 'delete', []],
  ['src/lib/supabase/conversations.js', 'user_conversations', 'update', ['messages']],
  ['src/lib/supabase/conversations.js', 'user_conversations', 'update', ['title']],
  ['src/lib/supabase/conversations.js', 'user_conversations', 'update', ['is_pinned']],
  ['src/lib/supabase/conversations.js', 'user_conversations', 'update', ['status']],
  ['src/lib/supabase/conversations.js', 'user_conversations', 'delete', []],
  ['src/lib/supabase/conversations.js', 'user_conversations', 'update', ['messages']],
  ['src/lib/supabase/conversations.js', 'user_conversations', 'update', ['messages']],
];
const METHOD = { insert: 'POST', update: 'PATCH', delete: 'DELETE', upsert: 'POST' };

async function sourceFiles(dir) {
  const out = [];
  for (const entry of await readdir(new URL(dir, root), { withFileTypes: true })) {
    const path = `${dir}${entry.name}`;
    if (entry.isDirectory()) out.push(...(await sourceFiles(`${path}/`)));
    // Route handlers included: since P7-08b their server clients are routed too.
    else if (/\.(js|jsx|mjs)$/.test(entry.name)) out.push(path);
  }
  return out;
}

test('every write the code makes on a proxied table is allowed by the policy', async () => {
  const rules = Object.fromEntries(Object.values(policy).flatMap((area) => Object.entries(area)));
  const found = [];
  for (const file of await sourceFiles('src/')) {
    const text = await readFile(new URL(file, root), 'utf8');
    for (const chunk of text.split(/\.from\(/).slice(1)) {
      const table = chunk.match(/^\s*['"]([a-z_]+)['"]\s*\)/)?.[1];
      if (!table || !rules[table]) continue;
      const op = chunk.match(/^[^;]*?\.(insert|update|upsert|delete|select)\(/s)?.[1];
      if (op && op !== 'select') found.push(`${file} ${table} ${op}`);
    }
  }
  assert.deepEqual(found.sort(), WRITES.map(([file, table, op]) => `${file} ${table} ${op}`).sort(),
    'a database write was added or removed: review backend/internal/dataproxy/policy.json and this list');
  for (const [file, table, op, fields] of WRITES) {
    if (fields[0] === '(generic, no caller)') continue; // a function nothing calls
    assert.ok(rules[table].methods.includes(METHOD[op]), `${file}: ${op} on ${table}`);
    for (const field of fields.filter((f) => !f.startsWith('('))) {
      assert.ok(rules[table].writable.includes(field), `${file}: ${table}.${field}`);
    }
  }
  // Stats are read-only for users (R-103): the server creates every row and
  // is the only writer, and the browser writes none (the list above).
  assert.deepEqual(rules.user_stats.methods, ['GET', 'HEAD']);
  assert.equal(rules.user_stats.writable, undefined);
  // The activity logger's one function call.
  const logger = await readFile(new URL('src/lib/activity-logger.js', root), 'utf8');
  const args = [...logger.match(/rpc\('log_user_activity',\s*\{([^}]*)\}/)[1].matchAll(/(p_[a-z_]+):/g)].map((m) => m[1]);
  assert.deepEqual(args.filter((a) => !rules['rpc/log_user_activity'].writable.includes(a)), []);
});
