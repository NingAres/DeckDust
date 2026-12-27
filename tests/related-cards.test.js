import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const index = read('../src/collection/related-cards.json');
const cards = read('../hearthstone_cards_latest.json');
const ids = key => index[key].map(card => card.id);

test('related art references known Chinese cards without self links or duplicates', () => {
  const byId = new Map(cards.map(c => [c.id, c]));
  const byDbf = new Map(cards.map(c => [c.dbfId, c]));
  for (const [key, targets] of Object.entries(index)) {
    const owner = byDbf.get(Number(key));
    assert.ok(owner?.collectible, key);
    assert.ok(targets.length > 0);
    assert.equal(new Set(ids(key)).size, targets.length, key);
    for (const card of targets) {
      assert.notEqual(owner.id, card.id);
      assert.equal(byId.get(card.id)?.name, card.name, card.id);
      assert.notEqual(byId.get(card.id).type, 'ENCHANTMENT');
      assert.match(card.id, /^[A-Za-z0-9_]{1,90}$/);
    }
  }
});

test('fables, shared tokens and reprints use explicit relationships', () => {
  for (const card of cards.filter(c => c.collectible && c.text?.includes('奇闻'))) {
    assert.ok(index[card.dbfId]?.length, card.name);
  }
  assert.deepEqual(ids(119707), ['TIME_609t1', 'TIME_609t2']);
  assert.deepEqual(ids(119432).sort(), Array.from({ length: 9 }, (_, i) => `TIME_005t${i + 1}`));
  assert.deepEqual(ids(41323), ['UNG_809t1']);
  assert.deepEqual(ids(111469), ids(41323));
  assert.deepEqual(ids(97683), ids(98283));
  assert.deepEqual(ids(97683).filter(id => id.startsWith('TTN_')).sort(), ['TTN_450t', 'TTN_450t2', 'TTN_450t3']);
  assert.deepEqual(ids(437).sort(), ['NEW1_032', 'NEW1_033', 'NEW1_034']);
});
