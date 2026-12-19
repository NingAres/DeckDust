import test from 'node:test';
import assert from 'node:assert/strict';
import { writeClipboardText } from '../src/decks/clipboard.js';

function withGlobals(overrides, run) {
  const saved = new Map();
  for (const key of Object.keys(overrides)) {
    saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value: overrides[key] });
  }
  return Promise.resolve().then(run).finally(() => {
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
}

function fakeDocument(legacyResult) {
  const calls = [];
  const appended = [];
  const textarea = {
    style: {},
    value: '',
    setAttribute() {},
    focus() { calls.push('focus'); },
    select() { calls.push('select'); },
    setSelectionRange(start, end) { calls.push(`range:${start}-${end}`); },
    remove() { calls.push('remove'); },
  };
  const document = {
    activeElement: null,
    body: { appendChild(node) { appended.push(node); calls.push('append'); } },
    createElement() { return textarea; },
    execCommand(command) { calls.push(`exec:${command}`); return legacyResult; },
  };
  return { document, calls, textarea };
}

test('clipboard uses the legacy textarea copy before async APIs', () => withGlobals({
  document: fakeDocument(true).document,
}, async () => {
  assert.equal(await writeClipboardText('abc'), true);
}));

test('clipboard falls back from legacy copy to the Clipboard API', () => withGlobals({
  document: fakeDocument(false).document,
  navigator: { clipboard: { writeText: async text => { assert.equal(text, 'abc'); } } },
  fetch: () => { throw new Error('should not call the local service'); },
}, async () => {
  assert.equal(await writeClipboardText('abc'), true);
}));

test('clipboard uses the local service when browser clipboard access is denied', async () => {
  let request;
  await withGlobals({
    document: fakeDocument(false).document,
    navigator: { clipboard: { writeText: async () => { throw new Error('denied'); } } },
    fetch: async (url, options) => {
      request = { url, options };
      return { ok: true, json: async () => ({ copied: true }) };
    },
  }, async () => {
    assert.equal(await writeClipboardText('deck-code'), true);
  });
  assert.equal(request.url, '/api/clipboard');
  assert.equal(request.options.method, 'POST');
  assert.deepEqual(JSON.parse(request.options.body), { text: 'deck-code' });
});

test('clipboard reports failure when all copy methods fail', () => withGlobals({
  document: fakeDocument(false).document,
  navigator: {},
  fetch: async () => ({ ok: false, json: async () => ({ error: 'copy failed' }) }),
}, async () => {
  assert.equal(await writeClipboardText('deck-code'), false);
}));
