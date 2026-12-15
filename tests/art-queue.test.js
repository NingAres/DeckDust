import test from 'node:test';
import assert from 'node:assert/strict';

test('signature rows prefer their own face even when the ordinary strip is cached', async t => {
  t.mock.method(globalThis, 'fetch', async url => {
    const quality = url.includes('/strip') ? 'strip' : url.includes('JAIL_123') ? 'signature' : 'normal';
    return new Response(new Blob([quality]), { headers: { 'X-Art-Quality': quality } });
  });
  const { loadStripArt } = await import('../src/collection/api.js?signature-strip');
  const regular = await loadStripArt('JAIL_123', 'golden');
  const alternate = await loadStripArt('JAIL_123', 'signature');
  assert.equal(regular.quality, 'strip');
  assert.equal(alternate.quality, 'signature');
  assert.notEqual(regular.url, alternate.url);
  assert.equal((await loadStripArt('NO_SIGNATURE', 'signature')).quality, 'strip');
});

test('a locally cached image bypasses occupied remote-download slots', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async url => {
    if (url.includes('CACHED')) return new Response(new Blob(['image']), { headers: { 'X-Art-Quality': 'normal' } });
    if (url.includes('cached=1')) return new Response('', { status: 404 });
    return new Promise(() => {});
  };
  try {
    const { loadArt } = await import(`../src/collection/api.js?queue-regression=${Date.now()}`);
    for (let i = 0; i < 4; i++) loadArt(`SLOW_${i}`, 'normal', true);
    await new Promise(resolve => setTimeout(resolve, 10));
    const result = await Promise.race([
      loadArt('CACHED', 'normal').then(() => 'loaded'),
      new Promise(resolve => setTimeout(() => resolve('blocked'), 100)),
    ]);
    assert.equal(result, 'loaded');
  } finally { globalThis.fetch = original; }
});
