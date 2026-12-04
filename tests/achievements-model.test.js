import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ACHIEVEMENTS, indexCards, requiredCards, achievementProgress, groupAchievementRewards, layoutExpansionGroups, readCounters, saveCounter, RECORD_KEY } from '../src/achievements/model.js';

const catalog = JSON.parse(readFileSync(new URL('../hearthstone_cards_latest.json', import.meta.url), 'utf8'));
const cards = catalog.filter(c => c.collectible && !['CORE_HIDDEN', 'VANILLA', 'HERO_SKINS'].includes(c.set))
  .map(c => ({ ...c, counts: [0, 0, 0, 0] }));
const index = indexCards(cards);
const parrot = ACHIEVEMENTS.find(e => e.title === '不死海魔');

test('all reward rows resolve to the original collectible identity and complete condition pools', () => {
  assert.equal(new Set(ACHIEVEMENTS.map(e => e.id)).size, ACHIEVEMENTS.length);
  for (const entry of ACHIEVEMENTS) {
    const reward = index.byId.get(entry.cardId);
    assert.ok(reward, entry.id);
    assert.ok(entry.target > 0 && entry.count > 0, entry.id);
    assert.equal(reward.name, entry.name);
    if (entry.criterion) {
      const pool = requiredCards(entry, index);
      assert.ok(pool.length >= entry.target, `${entry.title}: ${pool.length} / ${entry.target}`);
      assert.equal(new Set(pool.map(c => c.dbfId)).size, pool.length);
      assert.ok(pool.every(c => c.set !== 'CORE'));
    }
  }
});

test('classic pirates, murlocs and legendary rewards use fixed historical pools', () => {
  assert.equal(requiredCards(parrot, index).length, 6);
  assert.equal(parrot.count, 2);
  const murloc = ACHIEVEMENTS.find(e => e.title === '鱼人成群');
  assert.equal(requiredCards(murloc, index).length, 4);
  assert.ok(requiredCards(murloc, index).every(c => ['RARE', 'EPIC'].includes(c.rarity)));
  const classic = ACHIEVEMENTS.find(e => e.title === '经典传说收藏家');
  assert.equal(requiredCards(classic, index).length, 36);
});

test('progress merges only the four collection variants and counts each card kind once', () => {
  const pool = requiredCards(parrot, index);
  const changed = indexCards(cards.map(c => ({ ...c, counts: c.id === pool[0].id ? [2, 2, 1, 1, 99]
    : c.id === pool[1].id ? [0, 0, 0, 0, 99] : c.id === pool[2].id ? [0, 0, 0, 1] : [0, 0, 0, 0] })));
  const p = achievementProgress(parrot, changed);
  assert.equal(p.current, 2);
  assert.equal(p.missing.length, 4);
  assert.equal(p.rewardOwned, 0);
});

test('Core reprints and reward ownership do not imply original achievement completion', () => {
  const pool = requiredCards(parrot, index);
  const original = pool[0];
  const changed = indexCards([...cards.map(c => ({ ...c, counts: c.id === parrot.cardId ? [2, 0, 0, 0] : [0, 0, 0, 0] })),
    { ...original, id: 'CORE_'+original.id, dbfId: 999999, set: 'CORE', counts: [2, 2, 0, 0] }]);
  const p = achievementProgress(parrot, changed);
  assert.equal(p.current, 0);
  assert.equal(p.rewardOwned, 2);
  assert.equal(p.satisfied, false);
});

test('unavailable collection and incomplete catalogues are unknown, never false zero progress', () => {
  assert.equal(achievementProgress(parrot, index, {}, false).current, null);
  const pool = requiredCards(parrot, index);
  const incomplete = indexCards(cards.filter(c => c.id !== pool[0].id));
  assert.equal(achievementProgress(parrot, incomplete).current, null);
  assert.equal(achievementProgress(parrot, incomplete).unavailable, true);
});

test('27 legendary kinds with 15 owned require 12 ordinary crafts, regardless of reward finish', () => {
  const entry = ACHIEVEMENTS.find(e => e.cardId === 'BE_264');
  const pool = requiredCards(entry, index);
  const changed = indexCards(cards.map(c => ({ ...c, counts: pool.slice(0, 15).some(p => p.dbfId === c.dbfId) ? [0, 0, 0, 1] : c.counts })));
  const p = achievementProgress(entry, changed);
  assert.equal(p.current, 15);
  assert.deepEqual(p.dustBudget, { dust: 19200, excluded: 0 });
});

test('mixed rarity requirements budget one copy per missing kind across the four finishes', () => {
  const pool = requiredCards(parrot, index);
  const counts = [[2, 2, 1, 1, 99], [0, 0, 0, 1], [0, 0, 0, 0, 99]];
  const changed = indexCards(cards.map(c => ({ ...c, counts: counts[pool.findIndex(p => p.id === c.id)] || c.counts })));
  const p = achievementProgress(parrot, changed);
  const costs = { COMMON: 40, RARE: 100, EPIC: 400, LEGENDARY: 1600 };
  assert.equal(p.current, 2);
  assert.equal(p.dustBudget.dust, pool.slice(2).reduce((sum, c) => sum + costs[c.rarity], 0));
  assert.equal(p.dustBudget.excluded, 0);
});

test('milestones use only the cheapest sufficient missing kinds, without mutating the eligible pool', () => {
  const pool = ['LEGENDARY', 'EPIC', 'COMMON', 'RARE', 'COMMON'].map((rarity, i) => ({
    id: String(i), dbfId: i + 1, set: 'TEST', rarity, counts: i === 0 ? [1, 0, 0, 0] : [0, 0, 0, 0],
  }));
  const entry = { criterion: { set: 'TEST' }, target: 3 };
  const p = achievementProgress(entry, indexCards([...pool, { ...pool[2], id: 'CORE_2', dbfId: 99, set: 'CORE', counts: [2, 0, 0, 0] }]));
  assert.equal(p.current, 1);
  assert.deepEqual(p.dustBudget, { dust: 80, excluded: 0 });
  assert.deepEqual(p.missing.map(c => c.id), ['1', '2', '3', '4']);
});

test('completed budgets are zero; absent imports, incomplete data and gameplay requirements have no estimate', () => {
  assert.equal(achievementProgress(parrot, index, {}, false).dustBudget, null);
  assert.equal(achievementProgress(parrot, indexCards([])).dustBudget, null);
  const complete = indexCards(cards.map(c => ({ ...c, counts: [0, 1, 0, 0] })));
  assert.deepEqual(achievementProgress(parrot, complete).dustBudget, { dust: 0, excluded: 0 });
  const challenge = ACHIEVEMENTS.find(e => !e.criterion);
  assert.equal(achievementProgress(challenge, index).dustBudget, null);
});

test('free and Core kinds add no dust, while unknown rarities cannot invent a zero price', () => {
  const pool = [
    { id: 'free', dbfId: 1, set: 'TEST', rarity: 'FREE' },
    { id: 'core', dbfId: 2, set: 'CORE', rarity: 'LEGENDARY' },
    { id: 'rare', dbfId: 3, set: 'TEST', rarity: 'RARE' },
    { id: 'unknown', dbfId: 4, set: 'TEST', rarity: 'UNKNOWN' },
  ];
  const entry = { criterion: { ids: pool.slice(0, 3).map(c => c.id) }, target: 3 };
  assert.deepEqual(achievementProgress(entry, indexCards(pool)).dustBudget, { dust: 100, excluded: 2 });
  assert.equal(achievementProgress({ ...entry, criterion: { ids: ['unknown'] }, target: 1 }, indexCards(pool)).dustBudget, null);
});

test('unknown gameplay progress stays unknown even when the reward is owned', () => {
  const entry = ACHIEVEMENTS.find(e => e.title === '海洋大学');
  const changed = indexCards(cards.map(c => ({ ...c, counts: c.id === entry.cardId ? [0, 2, 0, 0] : c.counts })));
  assert.equal(achievementProgress(entry, changed).current, null);
  assert.equal(achievementProgress(entry, changed).rewardOwned, 2);
  assert.equal(achievementProgress(entry, changed, { [entry.counterKey]: 99 }).current, 16);
});

test('staged rewards share game counters and retain individual reward totals', () => {
  const staged = ACHIEVEMENTS.find(e => e.title === '最高安全等级');
  assert.deepEqual(staged.stages.map(s => s.target).sort((a,b) => a-b), [15, 50]);
  assert.equal(staged.count, 2);
  const honor = ACHIEVEMENTS.filter(e => e.title === '为了雷矛！');
  assert.equal(new Set(honor.map(e => e.counterKey)).size, 1);
  assert.equal(achievementProgress(honor[0], index, { [honor[0].counterKey]: 7200 }).satisfied, true);
});

test('counter storage validates writes, tolerates corruption and permits reset to unknown', () => {
  let saved = '';
  const storage = { getItem: () => saved, setItem: (key, value) => { assert.equal(key, RECORD_KEY); saved = value; } };
  const key = ACHIEVEMENTS.find(e => e.title === '海洋大学').counterKey;
  let records = saveCounter({}, key, 250, storage);
  assert.equal(readCounters(storage)[key], 250);
  records = saveCounter(records, key, null, storage);
  assert.deepEqual(records, {});
  assert.throws(() => saveCounter(records, key, -1, storage));
  assert.throws(() => saveCounter(records, key, 0.5, storage));
  assert.throws(() => saveCounter(records, key, 1, { setItem: () => { throw new Error('storage unavailable'); } }));
  saved = '{bad json'; assert.deepEqual(readCounters(storage), {});
  saved = JSON.stringify({ [key]: 1.5, other: 42 }); assert.deepEqual(readCounters(storage), {});
});

test('the reward list excludes Core and retired rewards, with newest expansions and unowned cards first', () => {
  assert.ok(ACHIEVEMENTS.every(entry => !['core', 'history'].includes(entry.category) && entry.set !== 'CORE'));
  const row = (id, set, rewardOwned) => ({ entry: { id, set, category: 'collection', target: 1, name: id }, progress: { rewardOwned } });
  const rows = [row('owned-classic', 'EXPERT1', 1), row('new', 'BE', 0), row('missing-classic', 'EXPERT1', 0), row('old-gods', 'OG', 0)];
  const groups = groupAchievementRewards(rows);
  assert.deepEqual(groups.map(g => g.set), ['BE', 'OG', 'EXPERT1']);
  assert.deepEqual(groups[2].rewards.map(r => r.entry.id), ['missing-classic', 'owned-classic']);
  assert.equal(rows[0].entry.id, 'owned-classic');
});

test('only consecutive singleton expansions share a row, preserving order across runs and multi-card boundaries', () => {
  const groups = sizes => sizes.map((size, i) => ({ set: String(i), rewards: Array.from({length:size}, () => ({})) }));
  assert.deepEqual(layoutExpansionGroups(groups([1, 2, 1])).map(g => g.paired), [false, false, false]);
  assert.deepEqual(layoutExpansionGroups(groups([2, 1, 1, 2])).map(g => g.paired), [false, true, true, false]);
  const source = groups([1, 1, 1, 1, 1]);
  const result = layoutExpansionGroups(source);
  assert.deepEqual(result.map(g => g.paired), [true, true, true, true, false]);
  assert.deepEqual(result.map(g => g.set), ['0', '1', '2', '3', '4']);
  assert.equal(source[0].paired, undefined);
  assert.deepEqual(layoutExpansionGroups([]), []);
});

test('ownership filters include partial target-quality ownership and keep unknown ownership out of missing', () => {
  const rows = [0, 1, 2, null].map((rewardOwned, i) => ({ entry: { id: String(i), name: String(i), set: 'EXPERT1', category: 'collection', target: 1, count: 2 }, progress: { rewardOwned } }));
  assert.deepEqual(groupAchievementRewards(rows, { ownership: 'owned' })[0].rewards.map(r => r.progress.rewardOwned), [1, 2]);
  assert.deepEqual(groupAchievementRewards(rows, { ownership: 'missing' })[0].rewards.map(r => r.progress.rewardOwned), [0]);
  assert.equal(groupAchievementRewards(rows)[0].rewards[1].progress.rewardOwned, null);
  assert.deepEqual(groupAchievementRewards(rows, { set: 'BE' }), []);
  assert.deepEqual(groupAchievementRewards(rows, { category: 'challenge' }), []);
});
