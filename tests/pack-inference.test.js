import test from 'node:test';
import assert from 'node:assert/strict';
import { inferPackExpansion } from '../src/packs/infer-expansion.js';

const expansions = ['安戈洛龟途', '威兹班历险记', '法师职业', '萨满职业', '标准', '狂野'].map(name => ({ id: name, name, defaultType: 'normal' }));
const event = cards => ({ cards: cards.map(card => ({ card, quality: 'normal' })) });
const card = (set, cardClass = 'NEUTRAL', classes) => ({ set, cardClass, ...(classes ? { classes } : {}) });
const mixed = cardClass => event(['THE_LOST_CITY', 'TIME_TRAVEL', 'EMERALD_DREAM', 'CATACLYSM', 'BE'].map(set => card(set, cardClass)));

test('five golden cards select the golden pack even when an ordinary pack exists', () => {
  const pack = event(Array(5).fill(card('THE_LOST_CITY')));
  pack.cards.forEach(entry => { entry.quality = 'golden'; });
  const gold = { id: 'gold', name: '安戈洛龟途', defaultType: 'gold' };
  assert.equal(inferPackExpansion(pack, [...expansions, gold]), 'gold');
  assert.equal(inferPackExpansion(pack, [gold, ...expansions]), 'gold');
});

test('same expansion wins over class, including mini-set cards and pack aliases', () => {
  const cards = Array.from({ length: 5 }, () => ({ ...card('THE_LOST_CITY', 'MAGE'), isMiniSet: true }));
  assert.equal(inferPackExpansion(event(cards), expansions), '安戈洛龟途');
  assert.equal(inferPackExpansion(event(cards.map(() => card('WHIZBANGS_WORKSHOP'))), expansions), '威兹班历险记');
});

test('cross-set common class wins over Standard/Wild; multi-class cards use their intersection', () => {
  assert.equal(inferPackExpansion(mixed('MAGE'), expansions), '法师职业');
  const cards = mixed('MAGE').cards.map(entry => entry.card);
  cards[0] = card('WILD_WEST', 'NEUTRAL', ['MAGE', 'ROGUE']);
  assert.equal(inferPackExpansion(event(cards), expansions), '法师职业');
  assert.equal(inferPackExpansion(mixed('SHAMAN'), expansions), '萨满职业');
});

test('neutral cards prevent class inference; mixed sets use the shared Standard/Wild pool', () => {
  const cards = mixed('MAGE').cards.map(entry => entry.card);
  cards[0] = card('CORE');
  assert.equal(inferPackExpansion(event(cards), expansions), '标准');
  cards[0] = card('SPACE');
  assert.equal(inferPackExpansion(event(cards), expansions), '狂野');
  assert.equal(inferPackExpansion(event(Array(5).fill(card('CORE'))), expansions), '标准');
  assert.equal(inferPackExpansion(event(Array(5).fill(card('LEGACY'))), expansions), '狂野');
});

test('multiple common classes are ambiguous and fall through to format', () => {
  const cards = mixed().cards.map(entry => ({ ...entry.card, classes: ['MAGE', 'ROGUE'] }));
  assert.equal(inferPackExpansion(event(cards), expansions), '标准');
});

test('missing matching pack, incomplete cards and unknown metadata never choose an unrelated pack', () => {
  assert.equal(inferPackExpansion(mixed('MAGE'), expansions.filter(item => item.name !== '法师职业')), '');
  const sameSet = event(Array(5).fill(card('TIME_TRAVEL')));
  assert.equal(inferPackExpansion(sameSet, expansions), '');
  assert.equal(inferPackExpansion(event(Array(4).fill(card('THE_LOST_CITY'))), expansions), '');
  assert.equal(inferPackExpansion(event([{}, ...Array(4).fill(card('THE_LOST_CITY'))]), expansions), '');
  assert.equal(inferPackExpansion(event(Array(5).fill(card('UNKNOWN'))), expansions), '');
});

test('golden type is chosen before expansion, class and Standard/Wild matching', () => {
  const options = expansions.flatMap(expansion => [expansion, { ...expansion, id: `${expansion.id}-gold`, defaultType: 'gold' }]);
  const standard = mixed();
  const wild = mixed();
  wild.cards[0].card.set = 'SPACE';
  for (const [pack, expected] of [[mixed('MAGE'), '法师职业'], [standard, '标准'], [wild, '狂野']]) {
    pack.cards.forEach(entry => { entry.quality = 'golden'; });
    assert.equal(inferPackExpansion(pack, options), `${expected}-gold`);
    pack.cards[0].quality = 'normal';
    assert.equal(inferPackExpansion(pack, options), expected);
  }
});

test('golden and ordinary types never fall back to each other when the required option is missing', () => {
  const pack = event(Array(5).fill(card('THE_LOST_CITY')));
  const gold = { id: 'gold', name: '安戈洛龟途', defaultType: 'gold' };
  pack.cards.forEach(entry => { entry.quality = 'golden'; });
  assert.equal(inferPackExpansion(pack, expansions), '');
  assert.equal(inferPackExpansion(pack, [...expansions, { ...gold, name: '标准' }]), '');
  pack.cards[0].quality = 'normal';
  assert.equal(inferPackExpansion(pack, [gold]), '');
  assert.equal(inferPackExpansion(pack, [gold, ...expansions]), '安戈洛龟途');
});

test('signature cards in an all-premium pack retain the golden type; signature golden stays manual', () => {
  const pack = event(Array(5).fill(card('THE_LOST_CITY')));
  const gold = { id: 'gold', name: '安戈洛龟途', defaultType: 'gold' };
  const signature = { ...gold, id: 'signature', defaultType: 'variant_gold' };
  assert.equal(inferPackExpansion(pack, [gold, signature]), '');
  pack.cards.forEach(entry => { entry.quality = 'golden'; });
  pack.cards[0].quality = 'signature';
  assert.equal(inferPackExpansion(pack, [gold, ...expansions]), 'gold');
  assert.equal(inferPackExpansion(pack, [gold, signature]), 'gold');
  assert.equal(inferPackExpansion(pack, [signature]), '');
});
