// SCOUT-001: the chat hook with Scout answering. The real handlers run with
// stand-ins for React, Supabase and the two routes (chat-stub-loader.mjs).
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { test } from 'node:test';
register('./route-loader.mjs', import.meta.url);
register('./chat-stub-loader.mjs', import.meta.url);
const { useChatMessages: chatHandlers } = await import('../../src/hooks/chat/useChatMessages.js');

async function run(act, { askScout, messages = [], input = 'photo backup', reply = { response: 'plain words' } } = {}) {
  const seen = { saved: [], updated: [], toasts: [], plain: [], states: {} };
  const originalError = console.error;
  console.error = () => {};
  globalThis.__chat = {
    hook: { next: 0, values: { 0: messages, 1: input }, set: (i, v) => (seen.states[i] ??= []).push(v) },
    toast: (text, opts) => seen.toasts.push([text, opts?.description]),
    createMessage: (role, content, options = {}) => ({ id: `${role}-new`, role, content, model: options.model, tokens: options.tokens, ...options.metadata }),
    addMessage: async (_c, _u, msg) => { seen.saved.push(msg); },
    updateMessage: async (...args) => { seen.updated.push(args); },
    deleteMessage: async () => {},
    updateConversationTitle: async () => {},
    postChat: async (body) => { if (!body.action) seen.plain.push(body); return Response.json(body.action ? { title: 'Photos' } : reply); },
    askScout,
  };
  try {
    await act(chatHandlers({ id: 'u1' }, { id: 'c1' }, async () => {}));
  } finally {
    console.error = originalError;
    delete globalThis.__chat;
  }
  return seen;
}
const send = (...more) => (chat) => chat.handleSend({ id: 'c1' }, () => {}, () => {}, [], ...more);
const found = { content: 'Try [a/b](/repo/a/b).', model: 'some-model', narrow: ['Only Go projects'], trail: { probes: [{ query: 'photo', total: 3 }], considered: 3 } };

test("Scout's answer is saved with its searches and ways to continue; plain chat is not asked", async () => {
  const seen = await run(send(), { askScout: async () => found });
  assert.deepEqual(seen.plain, []);
  assert.deepEqual(seen.saved[1], { id: 'assistant-new', role: 'assistant', content: found.content, model: 'some-model', tokens: undefined, narrow: found.narrow, trail: found.trail });
});

test('an answer no model wrote says so', async () => {
  const seen = await run(send(), { askScout: async () => ({ ...found, model: null }) });
  assert.equal(seen.saved[1].model, 'scout');
});

test('with the route closed, plain chat answers as before', async () => {
  const seen = await run(send(), {});
  assert.equal(seen.plain.length, 1);
  assert.deepEqual([seen.saved[1].content, seen.saved[1].model], ['plain words', 'unreported']);
});

test('plain chat names the model the server asked, and no word count is stored as tokens (R-298)', async () => {
  const reply = { response: 'plain words', model: 'gemini-test' };
  const seen = await run(send(), { reply });
  assert.deepEqual(seen.saved.map((m) => [m.role, m.model, m.tokens]), [['user', undefined, undefined], ['assistant', 'gemini-test', undefined]]);
  const messages = [{ id: 'q', role: 'user', content: 'hi' }, { id: 'old', role: 'assistant', content: 'old', model: 'unreported' }];
  const again = await run((chat) => chat.handleRegenerateResponse('old'), { messages, reply });
  assert.equal(again.updated[0][4].model, 'gemini-test');
});

test("a refusal shows Scout's sentence and puts the message back (R-236)", async () => {
  const seen = await run(send(), { askScout: async (ScoutError) => { throw new ScoutError('GitHub is limiting searches right now. Try again in a minute.'); } });
  assert.equal(seen.toasts[0][0], 'GitHub is limiting searches right now. Try again in a minute.');
  assert.match(seen.toasts[0][1], /back in the box/);
  assert.equal(seen.states[1].at(-1)(''), 'photo backup');
  assert.deepEqual(seen.saved.map((m) => m.role), ['user']);
  assert.deepEqual(seen.plain, [], 'plain chat would answer from memory');
});

test('an offered message is sent as it is and leaves the box alone', async () => {
  const asked = [];
  const seen = await run(send('Only Go projects'), { input: 'half a thought', askScout: async (_e, history) => { asked.push(history); return found; } });
  assert.equal(seen.saved[0].content, 'Only Go projects');
  assert.equal(seen.states[1], undefined, 'the box was not touched');
  assert.deepEqual(asked[0].map((m) => m.content), ['Only Go projects']);
});

test('steps show while Scout works and are gone afterwards', async () => {
  const seen = await run(send(), {
    askScout: async (_e, _history, onEvent) => {
      onEvent({ type: 'step', step: { stage: 'search', searches: 10, repos: 217 } });
      return found;
    },
  });
  const pending = Object.values(seen.states).find((list) => list.some((v) => v?.label));
  const after = pending.reduce((now, v) => { const next = typeof v === 'function' ? v(now) : v; if (next) labels.push(next.label); return next; }, null);
  assert.equal(after, null);
  assert.ok(labels.includes('Comparing 217 repositories from 10 searches'), labels.join(' | '));
});
const labels = [];

test('regenerating replaces the answer together with what belonged to it', async () => {
  const messages = [{ id: 'q', role: 'user', content: 'photo backup' }, { id: 'old', role: 'assistant', content: 'old', narrow: ['x'], trail: { probes: [] } }];
  const seen = await run((chat) => chat.handleRegenerateResponse('old'), { messages, askScout: async () => found });
  assert.deepEqual(seen.updated, [['c1', 'u1', 'old', found.content, { narrow: found.narrow, trail: found.trail, model: 'some-model' }]]);
  // Plain chat has neither, so the old ones must not stay behind.
  const plain = await run((chat) => chat.handleRegenerateResponse('old'), { messages });
  assert.deepEqual(plain.updated[0].slice(3), ['plain words', { narrow: undefined, trail: undefined, model: 'unreported' }]);
});
