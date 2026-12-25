// BUG-R299: chat does not wait for the database. A question shows at once and
// Scout is asked while it is saved; an answer shows before it is saved. The
// saves still run one at a time, because each writes the whole conversation.
// The real hook runs; React, the database and the routes are stand-ins.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { afterEach, test } from 'node:test';
register('./route-loader.mjs', import.meta.url);
register('./chat-stub-loader.mjs', import.meta.url);
const { useChatMessages } = await import('../../src/hooks/chat/useChatMessages.js');

const originalError = console.error;
afterEach(() => { console.error = originalError; delete globalThis.__chat; });
const flush = async () => { for (let i = 0; i < 10; i++) await new Promise((done) => setImmediate(done)); };
const later = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };

/** The chat page's hook over `rows`: { chat id: messages }. `before(what, message)` runs inside each save and may wait or throw. */
function mount(rows = { a: [], b: [] }, { before = async () => {}, title = null, answer = async (history) => `re: ${history.at(-1).content}` } = {}) {
  console.error = () => {};
  const values = {}, refs = [], toasts = [], asked = [], named = [];
  let refAt = 0, ids = 0, open = null;
  const hook = { next: 0, values, set: (i, v) => { values[i] = typeof v === 'function' ? v(values[i]) : v; }, ref: (initial) => (refs[refAt++] ??= { current: initial }) };
  // As conversations.js does it: read the list, then write all of it.
  const change = (what, make) => async (id, _user, x, ...more) => {
    const list = rows[id];
    await before(what, x, id);
    await new Promise((done) => setImmediate(done));
    rows[id] = make(list, x, ...more);
  };
  globalThis.__chat = {
    hook, toast: (text) => toasts.push(text),
    createMessage: (role, content) => ({ id: `${role}-${++ids}`, role, content }),
    addMessage: change('add', (list, m) => (list.some((x) => x.id === m.id) ? list : [...list, m])),
    deleteMessage: change('delete', (list, id) => list.filter((m) => m.id !== id)),
    updateMessage: change('update', (list, id, content, _about, gone = []) => list.filter((m) => !gone.includes(m.id)).map((m) => (m.id === id ? { ...m, content } : m))),
    updateConversationTitle: async (id, _u, title) => { named.push([id, title]); },
    postChat: async (body) => (await title, Response.json({ title: `about ${body.messages[0].content}` })),
    askScout: async (_error, history, onEvent) => { asked.push(history.map((m) => m.content)); return { content: await answer(history, onEvent), model: 'm' }; },
  };
  values[0] = []; values[1] = '';
  const Page = () => { hook.next = 0; refAt = 0; return useChatMessages({ id: 'u' }, open, async () => {}); };
  const show = (id, list = rows[id] ?? []) => { open = id && { id }; Page().openMessages(id, list); };
  const send = (text, id = open.id) => Page().handleSend({ id }, (f) => { open = f(open); }, () => {}, [], text);
  const words = (list) => list.map((m) => m.content);
  return { page: Page, show, send, rows, toasts, asked, named, open: () => open, box: () => values[1], onScreen: () => words(Page().messages), stored: (id) => words(rows[id]),
    edit: (id, text) => { Page().startEditing(Page().messages.find((m) => m.id === id)); Page().setEditContent(text); return Page().handleEditMessage(id); },
    editor: () => [Page().editingMessageId, Page().editContent] };
}

test('the question shows, and Scout is asked, before anything is saved', async () => {
  const saving = later();
  const app = mount(undefined, { before: () => saving.promise, answer: () => new Promise(() => {}) });
  app.show('a');
  app.send('one');
  await flush();
  assert.deepEqual([app.onScreen(), app.asked, app.stored('a')], [['one'], [['one']], []]);
  assert.deepEqual([app.page().isSending, app.page().answeringHere], [true, true]);
});

test('an answer shows before it is saved, and a quick next message loses nothing', async () => {
  const slow = later();
  const app = mount(undefined, { before: (_, m) => (m.content === 're: one' ? slow.promise : undefined) });
  app.show('a');
  const first = app.send('one');
  await flush();
  assert.deepEqual([app.onScreen(), app.stored('a'), app.page().isSending], [['one', 're: one'], ['one'], false]);
  const second = app.send('two');
  await flush();
  assert.deepEqual(app.asked.at(-1), ['one', 're: one', 'two']);
  assert.deepEqual(app.stored('a'), ['one'], 'the next save waits for the one before');
  slow.resolve();
  await Promise.all([first, second]);
  assert.deepEqual(app.stored('a'), ['one', 're: one', 'two', 're: two']);
  assert.deepEqual([app.onScreen(), app.toasts], [app.stored('a'), []]);
});

test('R-236: a question that cannot be saved goes back in the box, and its late answer stays away', async () => {
  const answer = later();
  let progress;
  const app = mount(undefined, { before: () => { throw new Error('down'); }, answer: (_, onEvent) => { progress = onEvent; return answer.promise; } });
  app.show('a');
  await app.send('one');
  assert.deepEqual([app.onScreen(), app.box(), app.page().isSending, app.toasts], [[], 'one', false, ['Failed to send message']]);
  progress({ type: 'step', step: { stage: 'search' } });
  assert.equal(app.page().pending, null, 'nor does its progress');
  answer.resolve('late');
  await flush();
  assert.deepEqual([app.onScreen(), app.stored('a'), app.page().pending], [[], [], null]);
});

test('R-236: a failed answer undoes a question that is still being saved', async () => {
  const saving = later();
  const app = mount(undefined, { before: (what) => (what === 'add' ? saving.promise : undefined), answer: async () => { throw new Error('busy'); } });
  app.show('a');
  const sent = app.send('one');
  await flush();
  assert.deepEqual([app.onScreen(), app.box(), app.page().isSending], [[], 'one', false], 'without waiting for the save');
  saving.resolve();
  await sent;
  assert.deepEqual(app.stored('a'), []);
});

test('an answer is tried twice, then kept and marked as not saved', async () => {
  for (const failures of [1, 2]) {
    let left = failures;
    const app = mount(undefined, { before: (_, m) => { if (m.role === 'assistant' && left-- > 0) throw new Error('down'); } });
    app.show('a');
    await app.send('one');
    assert.deepEqual([app.onScreen(), app.box()], [['one', 're: one'], '']);
    assert.equal(Boolean(app.page().messages[1].unsaved), failures === 2);
    assert.deepEqual(app.stored('a'), failures === 2 ? ['one'] : ['one', 're: one']);
    assert.deepEqual(app.toasts, failures === 2 ? ['This answer could not be saved'] : []);
    app.show('b');
    app.show('a');
    assert.deepEqual(app.onScreen(), ['one', 're: one'], 'still there after a look at another chat');
  }
});

test('an answer stays in its own chat, and is there on coming back', async () => {
  const answer = later(), title = later();
  const app = mount({ a: [], b: [{ id: 'x', role: 'user', content: 'other' }] }, { answer: () => answer.promise, title: title.promise });
  app.show('a');
  const sent = app.send('one');
  await flush();
  const early = [...app.rows.a];
  app.show('b');
  assert.deepEqual([app.onScreen(), app.page().isSending, app.page().answeringHere], [['other'], true, false]);
  answer.resolve('found it');
  title.resolve();
  await sent;
  assert.deepEqual([app.onScreen(), app.stored('b'), app.stored('a')], [['other'], ['other'], ['one', 'found it']]);
  assert.deepEqual([app.named, app.open()], [[['a', 'about one']], { id: 'b' }], 'the open chat keeps its own name');
  app.show('a', early); // read before the answer was saved
  assert.deepEqual(app.onScreen(), ['one', 'found it']);
  app.show('a');
  assert.deepEqual(app.onScreen(), ['one', 'found it'], 'not twice');
});

test('a deleted message does not come back, and a deleted chat leaves nothing behind', async () => {
  const app = mount();
  app.show('a');
  await app.send('one');
  await app.page().handleDeleteMessage(app.page().messages[1].id);
  app.show('b');
  app.show('a');
  assert.deepEqual(app.onScreen(), ['one']);
  app.page().closeMessages('b');
  assert.deepEqual(app.onScreen(), ['one'], 'another chat is open by then');
  app.page().closeMessages('a');
  app.show('c', []);
  app.rows.c = [];
  await app.send('fresh');
  assert.deepEqual(app.asked.at(-1), ['fresh']);
  const view = readFileSync(new URL('../../src/components/chat-page/ChatView.jsx', import.meta.url), 'utf8');
  assert.match(view, /if \(await handleDelete\(id\)\) chat\.closeMessages\(id\);/);
  assert.match(view, /isSending=\{chat\.answeringHere\}/);
});

test('editing asks again, shows the answer before it is saved, and saves in order', async () => {
  const app = mount();
  app.show('a');
  await app.send('one');
  await app.send('two');
  const edited = app.page().messages[0];
  app.page().startEditing(edited);
  app.page().setEditContent('uno');
  await app.page().handleEditMessage(edited.id);
  assert.deepEqual([app.onScreen(), app.stored('a')], [['uno', 're: uno'], ['uno', 're: uno']]);
  assert.equal(app.page().isSending, false);
});

/** A chat of `turns` questions and answers: q0, a0, q1, a1 and so on. */
const longChat = (turns) => Array.from({ length: turns }, (_, i) => ['user', 'assistant'].map((role) => ({ id: `${role[0]}${i}`, role, content: `${role} ${i}` }))).flat();

test('editing near the top of a long chat is one change, which keeps what this page never showed', async () => {
  const changes = [];
  const app = mount({ a: longChat(30) }, { before: (what, m) => { changes.push([what, m.id ?? m]); } });
  app.show('a');
  app.rows.a = [...app.rows.a, { id: 'x', role: 'user', content: 'from another tab' }];
  await app.edit('u1', ' uno ');
  assert.deepEqual(changes, [['update', 'u1'], ['add', 'assistant-1']]);
  assert.deepEqual(app.stored('a'), ['user 0', 'assistant 0', 'uno', 'from another tab', 're: uno']);
  assert.deepEqual([app.onScreen(), app.asked], [['user 0', 'assistant 0', 'uno', 're: uno'], [['user 0', 'assistant 0', 'uno']]]);
  assert.deepEqual([app.page().messages[2].edited, app.editor()[0], app.toasts], [true, null, []]);
});

test('an edit that cannot be saved changes nothing, keeps the editor open and asks nobody', async () => {
  const app = mount({ a: longChat(3) }, { before: (what) => { if (what === 'update') throw new Error('down'); } });
  app.show('a');
  const before = app.page().messages;
  await app.edit('u0', 'uno');
  assert.deepEqual([app.page().messages, app.rows.a], [before, longChat(3)]);
  assert.deepEqual([app.editor(), app.toasts, app.asked, app.page().isSending], [['u0', 'uno'], ['Failed to edit message'], [], false]);
});

test('an edit waits for the save before it, and shows once it is saved', async () => {
  const adding = later(), updating = later(), changes = [];
  const app = mount(undefined, { before: (what, m) => { changes.push(what); return m.role === 'assistant' && changes.length === 2 ? adding.promise : what === 'update' ? updating.promise : undefined; } });
  app.show('a');
  const sent = app.send('one');
  await flush();
  const edited = app.edit(app.page().messages[0].id, 'uno');
  await flush();
  assert.deepEqual([changes, app.onScreen()], [['add', 'add'], ['one', 're: one']]);
  adding.resolve();
  await flush();
  assert.deepEqual([changes, app.onScreen(), app.asked.length], [['add', 'add', 'update'], ['one', 're: one'], 1]);
  updating.resolve();
  await Promise.all([sent, edited]);
  assert.deepEqual([app.onScreen(), app.stored('a')], [['uno', 're: uno'], ['uno', 're: uno']]);
});

test('an edit stays in its own chat when another is opened meanwhile', async () => {
  const updating = later(), answer = later();
  const app = mount({ a: longChat(2), b: [{ id: 'x', role: 'user', content: 'other' }] }, { before: (what) => (what === 'update' ? updating.promise : undefined), answer: () => answer.promise });
  app.show('a');
  const edited = app.edit('u0', 'uno');
  await flush();
  app.show('b');
  app.page().startEditing(app.page().messages[0]);
  updating.resolve();
  await flush();
  assert.deepEqual([app.onScreen(), app.editor(), app.page().answeringHere], [['other'], ['x', 'other'], false], 'nor is the editor there closed');
  answer.resolve('found it');
  await edited;
  assert.deepEqual([app.onScreen(), app.stored('b'), app.stored('a')], [['other'], ['other'], ['uno', 'found it']]);
  app.show('a');
  assert.deepEqual(app.onScreen(), ['uno', 'found it']);
});

test('what an edit removed does not come back with a look at another chat', async () => {
  const app = mount();
  app.show('a');
  await app.send('one');
  await app.send('two');
  await app.edit(app.page().messages[0].id, 'uno');
  app.show('b');
  app.show('a');
  assert.deepEqual(app.onScreen(), ['uno', 're: uno']);
});

test('editing an answer changes that answer only, and asks nobody', async () => {
  const app = mount({ a: longChat(2) });
  app.show('a');
  await app.edit('a0', 'better');
  assert.deepEqual([app.onScreen(), app.stored('a')], Array(2).fill(['user 0', 'better', 'user 1', 'assistant 1']));
  assert.deepEqual([app.asked, app.editor()[0], app.page().isSending], [[], null, false]);
});

test('R-330: Save clicked twice, and a message sent while an edit is saved, ask Scout once', async () => {
  const updating = later(), changes = [];
  const app = mount({ a: longChat(1) }, { before: (what) => { changes.push(what); return what === 'update' ? updating.promise : undefined; } });
  app.show('a');
  app.page().startEditing(app.page().messages[0]);
  app.page().setEditContent('uno');
  const page = app.page(); // both clicks land on the same drawn page
  const edits = [page.handleEditMessage('u0'), page.handleEditMessage('u0')];
  await flush();
  assert.deepEqual([app.page().isSending, app.page().answeringHere], [true, false]);
  await app.send('two');
  updating.resolve();
  await Promise.all(edits);
  assert.deepEqual([app.asked, changes, app.stored('a')], [[['uno']], ['update', 'add'], ['uno', 're: uno']]);
});

test('R-330: a question is not edited while an answer is being made, and can be after it', async () => {
  const answer = later();
  let first = true;
  const app = mount(undefined, { answer: () => { const wait = first; first = false; return wait ? answer.promise : 'again'; } });
  app.show('a');
  const page = app.page(), send = () => page.handleSend({ id: 'a' }, () => {}, () => {}, [], 'one');
  const sent = [send(), send()];
  await flush();
  await app.edit(app.page().messages[0].id, 'uno');
  assert.deepEqual([app.onScreen(), app.asked.length, app.editor()[1]], [['one'], 1, 'uno'], 'the text stays in the editor');
  answer.resolve('found it');
  await Promise.all(sent);
  await app.page().handleEditMessage(app.page().messages[0].id);
  assert.deepEqual([app.onScreen(), app.stored('a'), app.asked.length], [['uno', 'again'], ['uno', 'again'], 2]);
});

test('R-330: after an edit that failed, or one of an answer, the chat can be used again', async () => {
  let down = true;
  const app = mount({ a: longChat(1) }, { before: (what) => { if (what === 'update' && down) throw new Error('down'); } });
  app.show('a');
  await app.edit('u0', 'uno');
  down = false;
  await app.edit('a0', 'better');
  await app.send('two');
  assert.deepEqual([app.stored('a'), app.page().isSending], [['user 0', 'better', 'two', 're: two'], false]);
  const read = (file) => readFileSync(new URL(`../../src/components/chat-page/${file}.jsx`, import.meta.url), 'utf8');
  assert.match(read('ChatView'), /busy=\{chat\.isSending\}/);
  assert.match(read('ChatMessages'), /onEdit\(m\.id\)\} disabled=\{busy\}/);
});
