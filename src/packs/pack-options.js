import { CLASSES, SET_NAMES } from '../collection/model.js';
import { bySetGroup, setGroup } from '../collection/set-options.js';
import { PACK_ASSETS } from './pack-assets.js';
import { PACK_TYPES } from './demo.js';

const names = new Map(Object.entries(SET_NAMES).map(([key, name]) => [name, key]));

/** Match pack aliases and retained artwork names without changing saved identities. */
export function packIcon(name, artName) {
  const base = (artName || name).trim().replace(/(?:卡牌包|卡包|包)$/, '');
  const asset = PACK_ASSETS[base];
  const set = asset?.set || names.get(base) || ({ 标准: 'STANDARD', 狂野: 'WILD' })[base];
  if (set) return { set };
  const hero = CLASSES.find(([, label]) => base === `${label}职业` || (label === '萨满祭司' && base === '萨满职业'));
  if (hero) return { fallback: `/assets/native-ui/class-emblems/${hero[2]}.png` };
  return { fallback: asset?.normal ? `/assets/pack-art/${asset.normal}.png` : '/assets/pack-art/pack-stack.png' };
}

/** Preserve per-type IDs for filters and pending events. Record forms pick the name and type separately. */
export function packOptions(expansions, namesOnly = false) {
  const seen = new Set();
  const options = [];
  for (const item of expansions) {
    if (namesOnly && seen.has(item.name)) continue;
    seen.add(item.name);
    const icon = packIcon(item.name, item.artName);
    options.push({ ...icon, group: setGroup(icon.set), id: namesOnly ? item.name : item.id,
      label: item.name, detail: namesOnly ? '' : PACK_TYPES[item.defaultType], item });
  }
  return options.sort(bySetGroup);
}
