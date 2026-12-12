import assert from 'node:assert/strict';
import test from 'node:test';
import { SET_NAMES } from '../src/collection/model.js';
import { SET_RELEASE_ORDER } from '../src/collection/set-order.js';
import { collectionSelection, setOptions, SET_ICONS } from '../src/collection/set-options.js';
import { packIcon, packOptions } from '../src/packs/pack-options.js';

test('set menu covers every named set and keeps Core in the single Standard group', () => {
  const options = setOptions(SET_RELEASE_ORDER, '所有扩展包', '', true);
  assert.deepEqual(options.slice(0, 4).map(row => row.id), ['', '@standard', '@wild', 'BE']);
  assert.deepEqual(options.filter((row, i) => row.group && row.group !== options[i - 1]?.group)
    .map(row => row.group), ['标准系列', '狂野系列', '其他系列']);
  assert.equal(options.find(row => row.id === 'CORE').group, '标准系列');
  assert.deepEqual(new Set(options.slice(3).map(row => row.id)), new Set(Object.keys(SET_NAMES)));
  assert.ok(options.slice(1).every(row => SET_ICONS.has(row.set)));
  assert.deepEqual(setOptions(['SPACE'], '全部扩展包', 'all').map(row => row.id), ['all', 'SPACE']);
});

test('mode shortcuts and incompatible set changes do not leave an empty intersection', () => {
  assert.deepEqual(collectionSelection('@wild', '@standard'), { set: '', format: '@wild' });
  assert.deepEqual(collectionSelection('', '@wild'), { set: '', format: '' });
  assert.deepEqual(collectionSelection('BE', '@standard'), { set: 'BE', format: '@standard' });
  assert.deepEqual(collectionSelection('NAXX', '@standard'), { set: 'NAXX', format: '' });
  assert.deepEqual(collectionSelection('EVENT', '@wild'), { set: 'EVENT', format: '' });
});

test('pack variants retain unique IDs while record forms select by name', () => {
  const packs = ['normal', 'gold', 'variant_gold'].map((defaultType, i) =>
    ({ id: String(i + 1), name: '暴风城', defaultType }));
  packs.push({ id: '4', name: '标准卡包', defaultType: 'normal' });
  const options = packOptions(packs);
  assert.deepEqual(options.map(item => item.id), ['4', '1', '2', '3']);
  assert.equal(options[0].set, 'STANDARD');
  assert.ok(options.slice(1).every(item => item.set === 'STORMWIND'));
  assert.equal(options[3].item, packs[2]);
  assert.equal(new Set(options.map(item => item.detail)).size, 3);
  assert.deepEqual(packOptions(packs, true).map(item => item.id), ['标准卡包', '暴风城']);
});

test('renamed, class, annual and custom packs keep appropriate artwork', () => {
  assert.equal(packIcon('自用别名', '翡翠梦境').set, 'EMERALD_DREAM');
  assert.equal(packIcon('狂野卡牌包').set, 'WILD');
  assert.match(packIcon('萨满职业包').fallback, /Shaman.png$/);
  assert.match(packIcon('迅猛龙年').fallback, /1044.png$/);
  assert.match(packIcon('未收录卡包').fallback, /pack-stack.png$/);
});
