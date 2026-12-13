import assert from 'node:assert/strict';
import test from 'node:test';
import { SET_NAMES } from '../src/collection/model.js';
import { SET_RELEASE_ORDER } from '../src/collection/set-order.js';
import { collectionSelection, setOptions, SET_ICONS } from '../src/collection/set-options.js';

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
test('inline menus retain full expansion labels and the caller’s reset value', () => {
  const choices = setOptions(['BE', 'TIME_TRAVEL'], '全部版本');
  assert.deepEqual(choices.map(item => item.label), ['全部版本', '黑暗帝国的统治', '穿越时间流']);
  assert.deepEqual(choices.map(item => item.id), ['', 'BE', 'TIME_TRAVEL']);
});
