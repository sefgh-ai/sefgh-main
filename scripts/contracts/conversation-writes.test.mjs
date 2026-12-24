// BUG-R299: writing a message does not bring the whole conversation back, and
// saving the same message again does not store it twice. The real module and
// the real supabase-js run against a stand-in database.
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { test } from 'node:test';
import { createClient } from '@supabase/supabase-js';
register('./browser-db-loader.mjs', import.meta.url);

let stored = [], asked = [];
const client = createClient('https://contract-supabase.invalid', 'public-key', { global: { fetch: async (input, init = {}) => {
  const url = new URL(String(input)), change = init.method === 'PATCH' && JSON.parse(init.body);
  asked.push([init.method ?? 'GET', url.searchParams.get('select')]);
  if (change?.messages) stored = change.messages;
  return Response.json(url.searchParams.get('select') === 'id' ? { id: 'c1' } : { messages: stored });
} } });
globalThis.__browserClient = () => client;
const db = await import('../../src/lib/supabase/conversations.js');

test('a message is added once, however often it is tried', async () => {
  await db.addMessage('c1', 'u1', { id: 'm1', content: 'one' });
  await db.addMessage('c1', 'u1', { id: 'm1', content: 'one' });
  await db.addMessage('c1', 'u1', { id: 'm2', content: 'two' });
  assert.deepEqual(stored.map((m) => m.id), ['m1', 'm2']);
});

test('no change to a conversation asks for its messages back', async () => {
  asked = [];
  await db.addMessage('c1', 'u1', { id: 'm3', content: 'three' });
  await db.updateMessage('c1', 'u1', 'm1', 'uno');
  await db.deleteMessage('c1', 'u1', 'm2');
  await db.updateConversationTitle('c1', 'u1', 'Name');
  await db.toggleConversationPin('c1', 'u1', true);
  await db.archiveConversation('c1', 'u1');
  const changes = asked.filter(([method]) => method === 'PATCH');
  assert.deepEqual(changes, Array(6).fill(['PATCH', 'id']));
  assert.deepEqual(stored.map((m) => m.content), ['uno', 'three']);
});
