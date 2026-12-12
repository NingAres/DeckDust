import { SET_NAMES } from './model.js';
import { SET_RELEASE_ORDER, STANDARD_SET_IDS, matchesSetScope } from './set-order.js';

const groups = ['', '标准系列', '狂野系列', '其他系列'];
const shortNames = { BE: '黑暗帝国', TIME_TRAVEL: '时间流' };
export const SET_ICONS = new Set([...SET_RELEASE_ORDER, 'STANDARD', 'WILD']);
export const FORMATS = [
  { id: '@standard', set: 'STANDARD', label: '标准卡牌' },
  { id: '@wild', set: 'WILD', label: '狂野卡牌' },
];

/** Group known expansions using the same rotation as the collection filters. */
export function setGroup(set) {
  if (set === 'STANDARD' || set === 'WILD') return '';
  if (STANDARD_SET_IDS.has(set)) return '标准系列';
  return matchesSetScope(set, '@wild') ? '狂野系列' : '其他系列';
}

/** Keep release order within each group, including evergreen sets such as Core. */
export function bySetGroup(a, b) {
  return groups.indexOf(a.group) - groups.indexOf(b.group);
}

/** Build options with the caller's reset value and optional format shortcuts. */
export function setOptions(sets, label, id = '', formats = false) {
  return [{ id, label }, ...(formats ? FORMATS : []),
    ...sets.map(set => ({ id: set, set, label: SET_NAMES[set] || set, short: shortNames[set], group: setGroup(set) })).sort(bySetGroup)];
}

/** Selecting a particular set only clears the mode if it would exclude the selection. */
export function collectionSelection(id, format) {
  if (!id || FORMATS.some(item => item.id === id)) return { set: '', format: id };
  return { set: id, format: matchesSetScope(id, format) ? format : '' };
}
