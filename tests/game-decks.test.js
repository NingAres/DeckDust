import test from 'node:test';
import assert from 'node:assert/strict';
import { gameDeckOrderUpdates, gameDeckToImported, normalizeGameDecks } from '../src/decks/gameDecks.js';
import { encodeDeck } from '../src/decks/model.js';

test('game deck log blocks are decoded once, deduplicated and keep metadata', () => {
  const firstCode = encodeDeck({ hero: 637, format: 2, entries: [{ id: 100, count: 2 }] });
  const secondCode = encodeDeck({ hero: 930, format: 1, entries: [{ id: 200, count: 1 }, { id: 201, count: 2 }] });
  const result = normalizeGameDecks({
    found: true, status: 'ready', source: 'Hearthstone_test', modifiedAt: '2026-12-19T13:26:03', skipped: 1,
    decks: [
      { deckId: '101', name: '第一套', code: firstCode },
      { deckId: '101', name: '重复编号', code: secondCode },
      { deckId: '102', name: '第二套', code: secondCode },
      { deckId: '103', name: '损坏代码', code: 'AAECAf0EAAAAAAAA' },
      { deckId: 'bad', name: '无效编号', code: firstCode },
    ],
  });
  assert.equal(result.status, 'ready');
  assert.equal(result.source, 'Hearthstone_test');
  assert.equal(result.skipped, 2);
  assert.equal(result.decks.length, 2);
  assert.equal(result.decks[0].deckId, '101');
  assert.equal(result.decks[0].name, '第一套');
  assert.equal(result.decks[0].hero, 637);
  assert.equal(result.decks[0].format, 2);
  assert.deepEqual(result.decks[0].entries, [{ id: 100, count: 2 }]);
  assert.equal(result.decks[1].name, '第二套');
  assert.equal(result.decks[1].hero, 930);
  assert.equal(result.decks[1].format, 1);
});

test('game deck blocks without a name receive a readable fallback', () => {
  const code = encodeDeck({ hero: 637, format: 2, entries: [{ id: 100, count: 2 }] });
  const result = normalizeGameDecks({ status: 'ready', decks: [{ deckId: '101', name: '  ', code }] });
  assert.equal(result.decks[0].name, '未命名套牌');
});

test('forwarding maps a game deck to a stable imported deck id with its code', () => {
  const deck = {
    deckId: '202', name: '游戏套牌', hero: 637, format: 2,
    entries: [{ id: 100, count: 2 }], sideboards: [{ id: 581, count: 1, ownerId: 90749 }],
    code: 'AAECAf0EAAAAAAAA',
  };
  assert.deepEqual(gameDeckToImported(deck), {
    id: 'game-202', name: '游戏套牌', hero: 637, format: 2,
    entries: [{ id: 100, count: 2 }], sideboards: [{ id: 581, count: 1, ownerId: 90749 }],
    code: 'AAECAf0EAAAAAAAA',
  });
  assert.equal(gameDeckToImported(deck, 3).gameOrder, 3);
  assert.equal(gameDeckToImported(deck, -1).gameOrder, undefined);
  const withoutSideboard = gameDeckToImported({ ...deck, sideboards: [] });
  assert.equal('sideboards' in withoutSideboard, false);
});

test('forwarded copies are repaired to match the top-to-bottom game deck order', () => {
  const gameDecks = [{ deckId: '101' }, { deckId: '102' }, { deckId: '103' }];
  const decks = [
    { id: 'game-102' }, { id: 'local-a' }, { id: 'game-101' }, { id: 'game-missing' },
  ];
  assert.deepEqual(gameDeckOrderUpdates(decks, gameDecks, { 'game-102': 1 }), { 'game-101': 0 });
  assert.deepEqual(gameDeckOrderUpdates(decks, gameDecks, { 'game-102': 1, 'game-101': 0 }), {});
});
