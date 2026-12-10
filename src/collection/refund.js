import { craftingCost, QUALITIES, requiredCopies } from './model.js';

const PREMIUM_REFUND = { COMMON: 400, RARE: 800, EPIC: 1600, LEGENDARY: 3200 };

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

/** Build preview rows from current ownership. Keep the playable quantity separately per finish. */
export function refundPreview(selections, cards) {
  const byId = new Map(cards.map(card => [card.dbfId, card]));
  const unique = new Map(selections.map(entry => [refundKey(entry), entry]));
  const rows = [...unique.values()].flatMap(entry => {
    const card = byId.get(entry.dbfId);
    const quality = entry.displayQuality || 'normal';
    const index = QUALITIES.find((item) => item[0] === quality)?.[2];
    if (!card || index === undefined) return [];
    const count = card.counts?.[index] || 0;
    const unit = fullRefundValue(card, quality);
    const extra = Math.max(0, count - requiredCopies(card));
    return [{ card, quality, key: refundKey(entry), count, unit, extra,
      keepDust: extra * unit, allDust: count * unit }];
  });
  return { rows, keepDust: rows.reduce((sum, row) => sum + row.keepDust, 0),
    allDust: rows.reduce((sum, row) => sum + row.allDust, 0) };
}
