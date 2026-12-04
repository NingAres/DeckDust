import catalog from './catalog.json' with { type: 'json' };
import { compareSetsByRelease } from '../collection/set-order.js';
import { craftingCost } from '../collection/model.js';

export const ACHIEVEMENTS = catalog.entries;
export const CATALOG_INFO = { checkedAt: catalog.checkedAt, through: catalog.through, sources: catalog.sources };
export const RECORD_KEY = 'deck-dust-achievement-counters-v1';
export const QUALITY_LABELS = { normal: '普通', golden: '金色', diamond: '钻石', signature: '异画' };

/** Group newest expansions first, keeping unowned target-quality cards first within each group. */
export function groupAchievementRewards(rows, { category = 'all', set = '', ownership = 'all' } = {}) {
  const groups = new Map();
  for (const row of rows) {
    const { entry, progress } = row;
    if (['core', 'history'].includes(entry.category) || category !== 'all' && entry.category !== category || set && entry.set !== set) continue;
    if (ownership === 'owned' && !(progress.rewardOwned > 0)) continue;
    if (ownership === 'missing' && progress.rewardOwned !== 0) continue;
    if (!groups.has(entry.set)) groups.set(entry.set, []);
    groups.get(entry.set).push(row);
  }
  const ownershipOrder = row => row.progress.rewardOwned === 0 ? 0 : row.progress.rewardOwned === null ? 1 : 2;
  return [...groups].sort(([a], [b]) => compareSetsByRelease(a, b)).map(([set, rewards]) => ({ set,
    rewards: rewards.sort((a, b) => ownershipOrder(a) - ownershipOrder(b)
      || a.entry.target - b.entry.target || a.entry.name.localeCompare(b.entry.name, 'zh-CN')) }));
}

/** Pair consecutive one-reward expansions without changing order or mixing them with multi-reward sections. */
export function layoutExpansionGroups(groups) {
  const sections = [];
  for (let i = 0; i < groups.length; i++) {
    if (groups[i].rewards.length === 1 && groups[i + 1]?.rewards.length === 1) {
      sections.push({ ...groups[i], paired: true }, { ...groups[i + 1], paired: true });
      i++;
    } else sections.push({ ...groups[i], paired: false });
  }
  return sections;
}

/** Index original card identities and set pools; Core copies never satisfy original-set requirements. */
export function indexCards(cards) {
  const byId = new Map(), sets = new Map();
  for (const card of cards) {
    byId.set(card.id, card);
    if (!sets.has(card.set)) sets.set(card.set, new Map());
    sets.get(card.set).set(card.dbfId, card);
  }
  return { byId, sets };
}

/** Return the exact eligible card pool, independent of the collection page's active filters. */
export function requiredCards(entry, index) {
  if (!entry.criterion) return [];
  if (entry.criterion.ids) return entry.criterion.ids.map(id => index.byId.get(id)).filter(Boolean);
  return [...(index.sets.get(entry.criterion.set)?.values() || [])]
    .filter(card => !entry.criterion.rarity || card.rarity === entry.criterion.rarity);
}

const owned = card => (card.counts || []).slice(0, 4).some(count => count > 0);

/** Estimate the cheapest remaining distinct types for this threshold, one ordinary copy per type. */
function collectionDustBudget(entry, current, missing) {
  if (!entry.criterion || current === null) return null;
  const prices = missing.map(craftingCost).sort((a, b) => (a ?? Infinity) - (b ?? Infinity))
    .slice(0, Math.max(0, entry.target - current));
  if (prices.some(price => price === null)) return null;
  return { dust: prices.reduce((sum, price) => sum + price, 0), excluded: prices.filter(price => price === 0).length };
}

/** Keep reward ownership separate from achievement completion and unknown game counters. */
export function achievementProgress(entry, index, counters = {}, hasCollection = true) {
  const reward = index.byId.get(entry.cardId);
  const slot = { normal: 0, golden: 1, diamond: 2, signature: 3 }[entry.quality];
  const rewardOwned = hasCollection && reward ? Math.min(entry.count, reward.counts?.[slot] || 0) : null;
  const pool = requiredCards(entry, index);
  const unavailable = !!entry.criterion && (entry.criterion.ids
    ? pool.length !== entry.criterion.ids.length : pool.length < entry.target);
  const manual = counters[entry.counterKey || entry.id];
  const current = entry.category === 'history' ? null : entry.criterion
    ? hasCollection && !unavailable ? Math.min(entry.target, pool.filter(owned).length) : null
    : Number.isSafeInteger(manual) && manual >= 0 ? Math.min(entry.target, manual) : null;
  const missing = pool.filter(card => !owned(card));
  return { reward, rewardOwned, pool, missing, unavailable, current,
    dustBudget: collectionDustBudget(entry, current, missing),
    percent: current === null ? null : Math.round(current / entry.target * 100),
    satisfied: current !== null && current >= entry.target,
    basis: entry.criterion ? '当前收藏估算' : '本机手动记录' };
}

/** Read only known numeric counter keys; malformed or older browser storage cannot invent progress. */
export function readCounters(storage = globalThis.localStorage) {
  try {
    const data = JSON.parse(storage.getItem(RECORD_KEY) || '{}');
    if (!data || Array.isArray(data) || typeof data !== 'object') return {};
    const known = new Set(ACHIEVEMENTS.map(entry => entry.counterKey || entry.id));
    return Object.fromEntries(Object.entries(data).filter(([key, value]) => known.has(key)
      && Number.isSafeInteger(value) && value >= 0 && value <= 1000000));
  } catch { return {}; }
}

/** Persist a counter or remove it to restore the explicit unknown state; storage failures propagate. */
export function saveCounter(counters, key, value, storage = globalThis.localStorage) {
  if (value !== null && (!Number.isSafeInteger(value) || value < 0 || value > 1000000)) {
    throw new Error('请输入 0 到 1,000,000 之间的整数。');
  }
  const next = { ...counters };
  if (value === null) delete next[key]; else next[key] = value;
  storage.setItem(RECORD_KEY, JSON.stringify(next));
  return next;
}
