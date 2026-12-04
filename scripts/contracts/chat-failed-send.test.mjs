// R-236 (owner, 2026-12-05): a chat send that gets no answer is undone. The
// saved user message is deleted, removed from the screen, and its text goes
// back in the composer, unless the user has typed something new meanwhile.
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { test } from 'node:test';

register('./route-loader.mjs', import.meta.url);
register('./chat-stub-loader.mjs', import.meta.url);
// Renamed: the test runs the hook outside React through the stub loader.
const { useChatMessages: chatHandlers } = await import('../../src/hooks/chat/useChatMessages.js');

// useState order in the hook: 0 messages, 1 input.
async function send({ answer, failUserSave = false, typedMeanwhile = '' }) {
  const deleted = [], toasts = [], inputs = [], messageUpdates = [];
  const originalError = console.error;
  console.error = () => {};
  globalThis.__chat = {
    hook: {
      next: 0,
      values: { 0: [], 1: 'Find a Rust web framework' },
      set: (i, v) => (i === 1 ? inputs : i === 0 ? messageUpdates : []).push(v),
    },
    toast: (text, opts) => toasts.push([text, opts?.description]),
    createMessage: (role, content) => ({ id: `${role}-new`, role, content }),
    addMessage: async (_c, _u, msg) => {
      if (failUserSave && msg.role === 'user') throw new Error('save failed');
    },
    updateMessage: async () => {},
    deleteMessage: async (...args) => deleted.push(args),
    updateConversationTitle: async () => {},
    postChat: async (body) =>
      body.action ? Response.json({ title: 'Chat' }) : answer(),
  };
  try {
    const chat = chatHandlers({ id: 'u1' }, { id: 'c1' }, async () => {});
    await chat.handleSend('SEFGH V1', { id: 'c1' }, () => {}, () => {}, []);
  } finally {
    console.error = originalError;
    delete globalThis.__chat;
  }
  // The last input update decides what the composer shows.
  const last = inputs.at(-1);
  const box = typeof last === 'function' ? last(typedMeanwhile) : last;
  const onScreen = messageUpdates.reduce((list, f) => (typeof f === 'function' ? f(list) : f), []);
  return { deleted, toasts, box, onScreen };
}

test('R-236: a provider error removes the saved message and refills the composer', async () => {
  const r = await send({ answer: () => Response.json({ error: 'busy' }, { status: 429 }) });
  assert.deepEqual(r.deleted, [['c1', 'u1', 'user-new']]);
  assert.deepEqual(r.onScreen, []);
  assert.equal(r.box, 'Find a Rust web framework');
  assert.match(r.toasts[0][1], /back in the box/);
});

test('R-236: a network failure is undone the same way', async () => {
  const r = await send({ answer: () => { throw new TypeError('fetch failed'); } });
  assert.deepEqual(r.deleted, [['c1', 'u1', 'user-new']]);
  assert.equal(r.box, 'Find a Rust web framework');
});

test('R-236: text typed while the send was pending is kept', async () => {
  const r = await send({ answer: () => Response.json({}, { status: 500 }), typedMeanwhile: 'something new' });
  assert.equal(r.box, 'something new');
});

test('R-236: if the user message was never saved, nothing is deleted', async () => {
  const r = await send({ answer: () => Response.json({ response: 'Hi' }), failUserSave: true });
  assert.deepEqual(r.deleted, []);
  assert.equal(r.box, 'Find a Rust web framework');
});

test('R-236: an answered send is not rolled back', async () => {
  const r = await send({ answer: () => Response.json({ response: 'Try axum.' }) });
  assert.deepEqual(r.deleted, []);
  assert.equal(r.box, '');
  assert.deepEqual(r.onScreen.map((m) => m.role), ['user', 'assistant']);
});
