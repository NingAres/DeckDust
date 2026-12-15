import { useMemo, useState } from 'react';
import SetPicker from '../components/SetPicker.jsx';
import { setOptions } from '../collection/set-options.js';
import Icon from '../components/Icon.jsx';
import UnavailableState from '../components/UnavailableState.jsx';
import PackArt from '../packs/PackArt.jsx';
import CollectionBreakdown, { Meter, QUALITIES } from './CollectionBreakdown.jsx';
import CollectionSetDialog from './CollectionSetDialog.jsx';
import Changing from './Changing.jsx';
import CollectionColumnBar from './CollectionColumnBar.jsx';
import { buildCollectionSets, setsForMode, ownedKey, completion, number, sum, missingFilters } from './model.js';
import './collection-stats.css';

export default function CollectionStats({ cards, loading, error, onShowMissing, onRetry, preferences, change }) {
  const { scope, selected, quality, sort, showGoldSegments } = preferences;
  const [detailSet, setDetailSet] = useState(null);
  const chartQuality = quality === 'any' && showGoldSegments ? 'mixed' : quality;
  const update = patch => change(current => ({ ...current, ...patch }));
  const key = ownedKey(chartQuality);
  const allSets = useMemo(() => buildCollectionSets(cards), [cards]);
  const sets = useMemo(() => setsForMode(allSets, scope), [allSets, scope]);
  const effectiveSelected = sets.some(set => set.id === selected) ? selected : 'all';
  const activeDetailSet = sets.find(set => set.id === detailSet?.id);
  const selectedSets = sets.filter(set => effectiveSelected === 'all' || set.id === effectiveSelected);
  const title = effectiveSelected === 'all' ? '全部扩展包' : selectedSets[0]?.name;
  const sortedSets = [...sets].sort((a, b) => sort === 'release' ? 0 :
    (sort === 'completion' ? completion(sum(b.rarities, key), sum(b.rarities, 'total')) - completion(sum(a.rarities, key), sum(a.rarities, 'total'))
      : sum(b.rarities, 'total') - sum(b.rarities, key) - (sum(a.rarities, 'total') - sum(a.rarities, key))));
  if (error) return <section className="cs-workspace" aria-label="收藏统计"><div className="paper cs-paper"><UnavailableState title="收藏统计暂时无法载入" message={error} onRetry={onRetry} /></div></section>;
  if (loading || !allSets.length) return <section className="cs-workspace" aria-label="收藏统计"><div className="paper cs-paper"><div className="empty-state" role="status">
    <Icon name="collection" /><h2>{loading ? '正在读取收藏统计' : '暂无可统计的卡牌'}</h2>
    <p>{loading ? '正在读取与我的收藏相同的卡库和持有数据。' : '卡库尚未载入，请重新加载。'}</p>
    {!loading ? <button className="gold-button" onClick={onRetry}>重新加载</button> : null}
  </div></div></section>;
  return <section className="cs-workspace" aria-label="收藏统计">
    <div className="paper cs-paper"><div className="cs-paper-scroll" tabIndex={0} role="region" aria-label="收藏统计内容，可上下滚动">
      <div className="cs-filters">
        <div className="cs-scope" role="group" aria-label="模式范围">
          {[['all', '全部模式'], ['standard', '标准模式'], ['wild', '狂野模式']].map(([key, label]) => <button key={key} aria-pressed={scope === key} onClick={() => update({ scope: key, selected: 'all' })}>{label}</button>)}
        </div>
        <label className="cs-set-filter"><span>扩展包</span><SetPicker label="扩展包" value={effectiveSelected} resetIcon="none"
          options={setOptions(sets.map(set => set.id), '全部扩展包', 'all')} onChange={({ id }) => update({ selected: id })} /></label>
        <span className="cs-filter-hint">{selectedSets.length} 个卡牌系列 · 按真实收藏统计</span>
      </div>
      <p className="cs-mode-note">{scope === 'standard' ? '标准：核心系列与当前轮换内的 2025、2026 年扩展包。' : scope === 'wild' ? '狂野：包含标准系列，以及历年扩展包、冒险与怀旧系列。' : '全部：项目卡库中的完整系列，包含核心、历年扩展包、冒险与活动卡牌。'}</p>

      <div className="cs-results">
      <CollectionBreakdown sets={selectedSets} title={title} quality={chartQuality} onQuality={value => update({ quality: value })} showGoldSegments={showGoldSegments} onShowGoldSegments={value => update({ showGoldSegments: value })} onShowMissing={() => onShowMissing(missingFilters(scope, effectiveSelected, quality))} />

      <section className="cs-expansions" aria-labelledby="cs-expansions-title">
        <div className="cs-section-heading"><div><h2 id="cs-expansions-title">扩展包收藏进度</h2><p>点击柱状图或扩展包名称，在弹窗中查看该系列的收藏详情。</p></div><label><span className="sr-only">扩展包排序</span><select value={sort} onChange={event => update({ sort: event.target.value })}><option value="release">按发行顺序</option><option value="completion">按完成度排序</option><option value="missing">按缺失种类排序</option></select></label></div>
        <div className="cs-expansion-chart"><div className="cs-axis" aria-hidden="true"><span>100%</span><span>50%</span><span>0%</span></div><div className="cs-columns-scroll" tabIndex={0} role="region" aria-label="扩展包完成度柱状图，可横向滚动"><div className="cs-columns">
          {sortedSets.map(set => {
            const count = sum(set.rarities, key), target = sum(set.rarities, 'total'), rate = completion(count, target);
            const golden = sum(set.rarities, 'golden');
            return <button className={`cs-column ${selected === set.id ? 'is-selected' : ''}`} key={set.id} aria-label={`${set.name}，已拥有 ${count} / ${target} 种，完成度 ${rate}%${chartQuality === 'mixed' ? `，其中金色 ${golden} / ${target} 种，${completion(golden, target)}%` : ''}，打开收藏详情`} aria-haspopup="dialog" onClick={() => setDetailSet(set)}><CollectionColumnBar owned={count} total={target} golden={golden} quality={chartQuality} /><span className="cs-column-label">{set.name}</span></button>;
          })}
        </div></div></div>
        <div className="cs-chart-caption"><span><i />{QUALITIES.find(([key]) => key === quality)[1]}完成度{chartQuality === 'mixed' ? <><i className="cs-gold-key" />其中金色收藏</> : null}</span><span>同一口径 · 同一比例 · 不同系列</span></div>

        <div className="cs-table-scroll" role="region" aria-label="扩展包收藏明细，可横向滚动" tabIndex={0}><table className="cs-table"><thead><tr><th scope="col">扩展包</th><th scope="col">全部品质</th><th scope="col">普通卡</th><th scope="col" title="包含钻石与异画传说，按卡牌种类去重">金卡</th><th scope="col">尚未拥有</th><th scope="col">当前品质完成度</th></tr></thead><tbody>{sortedSets.map(set => {
          const target = sum(set.rarities, 'total'), all = sum(set.rarities, 'any'), current = sum(set.rarities, key), rate = completion(current, target);
          return <tr key={set.id} className={selected === set.id ? 'is-selected' : ''}><th scope="row"><button aria-haspopup="dialog" onClick={() => setDetailSet(set)}><PackArt set={set.name} /><span>{set.name}<small>{set.format === 'standard' ? '标准 / 狂野' : set.format === 'other' ? '活动系列' : '狂野'} · {target} 种</small></span><Icon name="right" /></button></th><td>{all}<small> / {target}</small></td><td>{sum(set.rarities, 'normal')}<small> / {target}</small></td><td className="cs-gold-number">{sum(set.rarities, 'golden')}<small> / {target}</small></td><td>{target - current}<small> 种</small></td><td><span className="cs-table-progress"><Meter owned={current} total={target} premium={chartQuality === 'mixed' ? sum(set.rarities, 'golden') : 0} /><Changing as="b" valueKey={rate}>{rate}%</Changing></span></td></tr>;
        })}</tbody></table></div>
      </section>
      </div>
      <footer className="cs-footnote"><Icon name="alert" /><p>与“我的收藏”共用卡库与持有数据，以 DBF ID 去重；至少拥有一个版本即计一种，数量与多个品质不重复相加。金卡传说包含钻石、异画版本；免费卡计入总数。这里展示卡牌种类，不是构筑满编进度。</p></footer>
    </div></div>
    {activeDetailSet ? <CollectionSetDialog set={activeDetailSet} initialQuality={quality} initialShowGoldSegments={showGoldSegments} onShowMissing={detail => {
      update({ ...detail, selected: activeDetailSet.id });
      setDetailSet(null);
      onShowMissing(missingFilters(scope, activeDetailSet.id, detail.quality));
    }} onClose={() => setDetailSet(null)} /> : null}
  </section>;
}
