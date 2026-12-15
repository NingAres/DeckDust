import { craftingCost, QUALITIES, requiredCopies } from './model.js';

const PREMIUM_REFUND = { COMMON: 400, RARE: 800, EPIC: 1600, LEGENDARY: 3200 };
export const REFUND_DRAG_TYPE = 'application/x-deck-dust-refund-card';

/** Estimate one full-refund copy of a selected finish; unavailable/free finishes return zero. */
export function fullRefundValue(card, quality) {
  if (!card || !craftingCost(card) || quality === 'diamond') return 0;
  if (quality === 'normal') return craftingCost(card);
  return ['golden', 'signature'].includes(quality) ? PREMIUM_REFUND[card.rarity] || 0 : 0;
}

/** Identify a preview entry by original DBF ID and finish, independently of filters. */
export function refundKey(card) {
  return `${card.dbfId}-${card.displayQuality || 'normal'}`;
}

/** Return a user-facing rejection reason shared by menu and drag additions, or an empty string. */
export function refundSelectionError(card, selections = []) {
  if (!card) return '无法识别拖入的收藏卡牌。';
  const quality = card.displayQuality || 'normal';
  const finish = QUALITIES.find(([key]) => key === quality);
  if (!finish) return '无法识别卡牌品质。';
  if (!(card.counts?.[finish[2]] > 0)) return `尚未拥有${card.name}的${finish[1]}版本。`;
  if (!fullRefundValue(card, quality)) return '核心、免费及钻石卡牌不计分解收益。';
  return selections.some(entry => refundKey(entry) === refundKey(card)) ? '此卡牌版本已加入全额预分解。' : '';
}

/** Resolve a dragged DBF ID and finish against current catalogue data; never trust dragged counts. */
export function refundDropCard(raw, cards) {
  try {
    const value = JSON.parse(raw);
    if (!Number.isInteger(value?.dbfId) || !QUALITIES.some(([key]) => key === value.quality)) return null;
    const card = cards.find(entry => entry.dbfId === value.dbfId);
    return card ? { ...card, displayQuality: value.quality } : null;
  } catch { return null; }
}

/** Build preview rows from current ownership. Keep the playable quantity separately per finish. */
export function refundPreview(selections, cards, selectedQuality = '') {
  const byId = new Map(cards.map(card => [card.dbfId, card]));
  const unique = new Map(selections.map(entry => [refundKey(entry), entry]));
  const rows = [...unique.values()].flatMap(entry => {
    const card = byId.get(entry.dbfId);
    const quality = entry.displayQuality || 'normal';
    const index = QUALITIES.find((item) => item[0] === quality)?.[2];
    if (!card || index === undefined || (selectedQuality && quality !== selectedQuality)) return [];
    const count = card.counts?.[index] || 0;
    const unit = fullRefundValue(card, quality);
    const extra = Math.max(0, count - requiredCopies(card));
    return [{ card, quality, key: refundKey(entry), count, unit, extra,
      keepDust: extra * unit, allDust: count * unit }];
  });
  return { rows, keepDust: rows.reduce((sum, row) => sum + row.keepDust, 0),
    allDust: rows.reduce((sum, row) => sum + row.allDust, 0) };
}
