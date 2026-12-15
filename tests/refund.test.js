import test from 'node:test';
import assert from 'node:assert/strict';
import { fullRefundValue, refundPreview, refundDropCard, refundSelectionError } from '../src/collection/refund.js';

const card = { dbfId: 1, rarity: 'COMMON', set: 'TGT', counts: [8, 3, 0, 0] };
const selection = (dbfId, displayQuality = 'normal') => ({ dbfId, displayQuality });

test('preview filters totals by scope and exact finish without dropping hidden selections', () => {
  const selections = [selection(1), selection(1, 'golden'), selection(2, 'golden')];
  const preview = refundPreview(selections, [card], 'golden');
  assert.deepEqual(preview.rows.map(row => row.key), ['1-golden']);
  assert.deepEqual([preview.keepDust, preview.allDust], [400, 1200]);
  assert.equal(refundPreview(selections, [card], 'signature').allDust, 0);
  assert.equal(refundPreview(selections, [card, { ...card, dbfId: 2 }]).rows.length, 3);
});

test('dragged cards resolve the displayed finish using current collection counts', () => {
  const dropped = refundDropCard(JSON.stringify({ dbfId: 1, quality: 'golden', counts: [999, 999] }), [card]);
  assert.equal(dropped.displayQuality, 'golden');
  assert.deepEqual(dropped.counts, card.counts);
  assert.equal(refundSelectionError(dropped), '');
  assert.match(refundSelectionError(dropped, [selection(1, 'golden')]), /已加入/);
  assert.equal(refundSelectionError(dropped, [selection(1)]), '');
});

test('drop validation rejects unknown identities, invalid payloads, unowned and excluded finishes', () => {
  for (const raw of ['invalid', 'null', '[]', '{"dbfId":999,"quality":"normal"}', '{"dbfId":1,"quality":"unknown"}', '{"dbfId":"1","quality":"normal"}']) {
    assert.equal(refundDropCard(raw, [card]), null);
  }
  assert.match(refundSelectionError({ ...card, counts: [0, 0, 0, 0] }), /尚未拥有/);
  assert.match(refundSelectionError({ ...card, set: 'CORE' }), /不计分解收益/);
  assert.match(refundSelectionError({ ...card, counts: [0, 0, 1, 0], displayQuality: 'diamond' }), /不计分解收益/);
});

test('full refund uses crafting values rather than ordinary disenchant prices', () => {
  for (const [rarity, normal, golden] of [['COMMON', 40, 400], ['RARE', 100, 800], ['EPIC', 400, 1600], ['LEGENDARY', 1600, 3200]]) {
    assert.equal(fullRefundValue({ ...card, rarity }, 'normal'), normal);
    assert.equal(fullRefundValue({ ...card, rarity }, 'golden'), golden);
    assert.equal(fullRefundValue({ ...card, rarity }, 'signature'), golden);
  }
});

test('each selected finish keeps its own playable quantity and duplicate selections count once', () => {
  const preview = refundPreview([selection(1), selection(1, 'golden'), selection(1)], [card]);
  assert.equal(preview.rows.length, 2);
  assert.equal(preview.keepDust, 6 * 40 + 400);
  assert.equal(preview.allDust, 8 * 40 + 3 * 400);
  assert.deepEqual(card.counts, [8, 3, 0, 0]);
});

test('legendary retains one per finish; below the limit never yields negative dust', () => {
  const preview = refundPreview([selection(1), selection(1, 'golden')], [{ ...card, rarity: 'LEGENDARY', counts: [3, 1, 0, 0] }]);
  assert.equal(preview.keepDust, 3200);
  assert.equal(preview.allDust, 8000);
  assert.equal(refundPreview([selection(1)], [{ ...card, counts: [1, 0, 0, 0] }]).keepDust, 0);
});

test('core, free, diamond and unknown finishes never contribute dust', () => {
  for (const excluded of [{ ...card, set: 'CORE' }, { ...card, rarity: 'FREE' }, { ...card, rarity: 'UNKNOWN' }]) {
    assert.equal(fullRefundValue(excluded, 'normal'), 0);
    assert.equal(fullRefundValue(excluded, 'golden'), 0);
  }
  assert.equal(fullRefundValue(card, 'diamond'), 0);
  assert.equal(fullRefundValue(card, 'unknown'), 0);
});

test('selection follows current ownership and original DBF identity after collection updates', () => {
  const entries = [selection(1), selection(2), selection(99), selection(1, 'unknown')];
  const preview = refundPreview(entries, [{ ...card, counts: [3, 0, 0, 0] }, { ...card, dbfId: 2, counts: [4, 0, 0, 0] }]);
  assert.equal(preview.keepDust, 120);
  assert.equal(preview.allDust, 280);
  const empty = refundPreview(entries, [{ ...card, counts: [0, 0, 0, 0] }]);
  assert.equal(empty.keepDust, 0);
  assert.equal(empty.allDust, 0);
});
