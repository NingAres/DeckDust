import { CLASSES, SET_NAMES } from '../collection/model.js';
import { SET_RELEASE_ORDER, STANDARD_SET_IDS } from '../collection/set-order.js';
import { PACK_ASSETS } from './pack-assets.js';

const knownSets = new Set(SET_RELEASE_ORDER.filter(set => set !== 'EVENT'));
const classNames = new Map(CLASSES.filter(([key]) => key !== 'NEUTRAL').map(([key, name]) => [key, name]));
const packName = name => name.trim().replace(/(?:卡牌包|卡包|包)$/, '');

/** Infer one five-card event's existing pack ID, or '' when metadata/selection is unavailable.
 * Expansion wins over a unique common class, then the current Standard/Wild pool.
 * Ordinary packs are preferred; all-premium cards may use an available golden pack.
 * Card contents cannot establish a signature-golden pack, so that type stays manual.
 */
export function inferPackExpansion(event, expansions) {
  const entries = event.cards || [];
  if (entries.length !== 5 || entries.some(entry => !knownSets.has(entry.card?.set))) return '';
  const cards = entries.map(entry => entry.card);
  let matches;
  const set = cards[0].set;
  if (!['CORE', 'LEGACY'].includes(set) && cards.every(card => card.set === set)) {
    matches = expansion => PACK_ASSETS[packName(expansion.name)]?.set === set || packName(expansion.name) === SET_NAMES[set];
  } else {
    const classes = card => (card.classes?.length ? card.classes : [card.cardClass]).filter(key => classNames.has(key));
    const common = [...new Set(classes(cards[0]))].filter(key => cards.every(card => classes(card).includes(key)));
    if (common.length === 1) {
      const name = classNames.get(common[0]);
      const names = new Set([`${name}职业`, ...(common[0] === 'SHAMAN' ? ['萨满职业'] : [])]);
      matches = expansion => names.has(packName(expansion.name));
    } else {
      const name = cards.every(card => STANDARD_SET_IDS.has(card.set)) ? '标准' : '狂野';
      matches = expansion => packName(expansion.name) === name;
    }
  }
  const candidates = expansions.filter(matches);
  return candidates.find(expansion => expansion.defaultType === 'normal')?.id
    || (entries.every(entry => ['golden', 'signature'].includes(entry.quality))
      ? candidates.find(expansion => expansion.defaultType === 'gold')?.id : '') || '';
}
