import { useEffect, useMemo, useRef, useState } from 'react';
import SetPicker, { SetIcon } from '../components/SetPicker.jsx';
import { setOptions } from '../collection/set-options.js';
import Icon from '../components/Icon.jsx';
import Modal from '../components/Modal.jsx';
import UnavailableState from '../components/UnavailableState.jsx';
import CardArt from '../collection/CardArt.jsx';
import { SET_NAMES } from '../collection/model.js';
import { compareSetsByRelease } from '../collection/set-order.js';
import useComparisonMotion from '../decks/useComparisonMotion.js';
import { ACHIEVEMENTS, CATALOG_INFO, QUALITY_LABELS, indexCards, achievementProgress, groupAchievementRewards, layoutExpansionGroups, readCounters, saveCounter } from './model.js';
import './achievements.css';

const CATEGORIES = [['all', '全部'], ['collection', '收藏解锁'], ['challenge', '对局挑战']];
const EMPTY_COUNTS = {};

/** Load the full requested-quality card only as its row approaches the viewport. */
function RewardArt({ card, quality }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);
  const [ratio, setRatio] = useState(256 / 333);
  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { setVisible(true); observer.disconnect(); }
    }, { rootMargin: '160px' });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return <span ref={ref} className="ac-full-card" style={{ '--ac-card-ratio': ratio }}>{visible ? <CardArt card={card} quality={quality} trim onAspectRatio={setRatio} /> : null}</span>;
}

/** One target reward card per row, with its source expansion, requirement and independently sourced progress. */
function RewardRow({ entry, progress, onCollection, onRecord, onCard }) {
  const { reward, current, percent, satisfied, rewardOwned, dustBudget } = progress;
  return <article className={`ac-row ac-quality-${entry.quality} ${satisfied ? 'ac-satisfied' : ''}`}>
    <span className={`ac-ownership-stamp ${rewardOwned === null ? 'ac-stamp-unknown' : rewardOwned > 0 ? 'ac-stamp-owned' : 'ac-stamp-missing'}`}>{rewardOwned === null ? '待同步' : rewardOwned > 0 ? '已拥有' : '未拥有'}</span>
    <button className="ac-art" onClick={() => onCard({ ...reward, displayQuality: entry.quality })} disabled={!reward} aria-label={`查看${QUALITY_LABELS[entry.quality]}${entry.name}卡牌详情`}>
      {reward ? <RewardArt card={reward} quality={entry.quality} /> : <Icon name="collection" />}
    </button>
    <div className="ac-row-content">
      <div className="ac-reward-heading"><h3>{entry.name}<small>×{entry.count}</small><span className={`ac-card-quality ac-card-quality-${entry.quality}`}>{QUALITY_LABELS[entry.quality]}</span></h3></div>
      <div className="ac-achievement-name"><Icon name="trophy" /><b>{entry.title}</b></div>
      <p className="ac-condition">{entry.description}</p>
      {entry.criterion && !(rewardOwned > 0) ? <div className="ac-dust-budget" title={dustBudget === null ? '同步收藏并补全条件卡牌资料后计算预算。' : `按达标还缺的种类估算，每种一张普通卡；可选卡牌按费用从低到高计算。不含核心及免费卡${dustBudget.excluded ? `（另需获取 ${dustBudget.excluded} 种）` : ''}。部分活动卡需通过其他途径获得，预算不代表均可合成。`}>
        <span>预估粉尘</span><strong><img src="/assets/pack-icons/dust.png" alt="" aria-hidden="true" />{dustBudget === null ? '—' : dustBudget.dust.toLocaleString('zh-CN')}</strong>
      </div> : null}
      <div className="ac-progress"><div className="ac-progress-copy"><span title={entry.criterion ? '按当前收藏估算，游戏历史记录可能不同' : '游戏内计数需手动记录'}>{progress.unavailable ? '暂不可用' : current === null ? entry.criterion ? '待同步' : '未记录' : satisfied ? entry.criterion ? '已集齐' : '已完成' : '进度'}</span>
        <strong>{current === null ? '—' : current.toLocaleString()}<small> / {entry.target.toLocaleString()}</small></strong></div>
      <div className={`ac-meter ${current === null ? 'ac-meter-unknown' : ''}`} role="progressbar" aria-label={`${entry.name}成就条件进度`} aria-valuemin={0} aria-valuemax={entry.target} aria-valuenow={current ?? undefined} aria-valuetext={current === null ? '进度未知' : `${current} / ${entry.target}，${progress.basis}`}><span style={{ width: `${percent || 0}%` }} /></div></div>
      <div className="ac-row-actions">
        <span>{rewardOwned === null ? '未同步' : `已拥有 ${rewardOwned} / ${entry.count}`}</span>
        {entry.criterion ? <button onClick={() => onCollection(entry, progress)} disabled={current === null}>{satisfied ? '查看所需收藏' : '查看缺卡'}<Icon name="right" /></button> :
          <><button onClick={() => onCollection(entry, progress)} disabled={!reward}>查看收藏<Icon name="right" /></button><button onClick={() => onRecord(entry)} aria-label={`记录${entry.name}的成就进度`}><Icon name="pencil" />记录进度</button></>}
      </div>
    </div>
  </article>;
}

function RecordDialog({ entry, counters, onSave, onClose }) {
  const key = entry.counterKey || entry.id;
  const [value, setValue] = useState(counters[key] ?? '');
  const [error, setError] = useState('');
  function submit(event) {
    event.preventDefault();
    try { onSave(key, value === '' ? null : Number(value)); onClose(); }
    catch (error) { setError(error.message); }
  }
  return <Modal title={`记录进度 · ${entry.title}`} onClose={onClose} className="ac-record-dialog">
    <form onSubmit={submit}><p>{entry.description}</p><p className="ac-muted">填写游戏内计数，留空可清除本机记录。</p>
      <label htmlFor="achievement-counter">当前游戏计数</label><input id="achievement-counter" type="number" min="0" max="1000000" step="1" value={value} onChange={event => setValue(event.target.value)} autoFocus />
      {error ? <p role="alert">{error}</p> : null}<button className="gold-button" type="submit">保存进度</button>
    </form>
  </Modal>;
}

/** Browse the complete researched reward catalogue without pagination; collection jumps retain exact criteria. */
export default function Achievements({ cards, hasCollection, loading, error, onRetry, onCollection, onCard, onNotice }) {
  // Reuse the app's interruptible exit/entry transition; a single state keeps rapid filter changes coherent.
  const [{ category, set, status }, changeFilters, resultsRef] = useComparisonMotion({ category: 'collection', set: '', status: 'missing' });
  const [record, setRecord] = useState(null);
  const [counters, setCounters] = useState(readCounters);
  const scrollRef = useRef(null);
  useEffect(() => { scrollRef.current?.scrollTo({ top: 0 }); }, [category, set, status]);
  const index = useMemo(() => indexCards(cards), [cards]);
  const rows = useMemo(() => ACHIEVEMENTS.map(entry => ({ entry, progress: achievementProgress(entry, index, counters, hasCollection) })), [index, counters, hasCollection]);
  const sets = useMemo(() => [...new Set(ACHIEVEMENTS.filter(e => category === 'all' || e.category === category).map(e => e.set))].sort(compareSetsByRelease), [category]);
  const groups = useMemo(() => groupAchievementRewards(rows, { category, set, ownership: status }), [rows, category, set, status]);
  const sections = useMemo(() => layoutExpansionGroups(groups), [groups]);
  const resultCount = groups.reduce((count, group) => count + group.rewards.length, 0);
  function save(key, value) {
    setCounters(saveCounter(counters, key, value));
    onNotice(value === null ? '已清除本机计数，进度恢复为未知。' : '成就计数已保存在本机。');
  }
  return <section className="ac-workspace" aria-label="成就进度">
    <div className="ac-scroll" ref={scrollRef}><div className="ac-inner">
      <div className="ac-tabs" role="group" aria-label="奖励分类">{CATEGORIES.map(([key, label]) => <button key={key} aria-pressed={category === key} onClick={() => changeFilters(previous => ({ ...previous, category: key, set: '' }))}>{label}<span>{key === 'all' ? rows.length : rows.filter(({ entry }) => entry.category === key).length}</span></button>)}</div>
      <div className="ac-filters"><label>版本<SetPicker label="按所属版本筛选" resetIcon="none" value={set} options={setOptions(sets, '全部版本')}
          onChange={({ id }) => changeFilters(previous => ({ ...previous, set: id }))} /></label>
        <label>拥有状态<select aria-label="按拥有状态筛选" value={status} onChange={event => changeFilters(previous => ({ ...previous, status: event.target.value }))}><option value="all">全部</option><option value="missing">未拥有</option><option value="owned">已拥有</option></select></label>
        <span className="ac-result-count" role="status">{resultCount} 种奖励</span>
      </div>
      {!hasCollection && !loading && !error ? <p className="ac-category-note">同步收藏后显示进度。</p> : null}
      <div className="ac-results" ref={resultsRef}>{loading ? <p className="ac-empty" role="status">正在载入收藏与成就进度…</p> : error ? <UnavailableState title="成就进度暂时无法计算" message={error} onRetry={onRetry} /> : resultCount ? <div className="ac-expansions">{sections.map(group => <section className={`ac-expansion ${group.paired ? 'ac-expansion-paired' : ''}`} key={group.set} aria-labelledby={`ac-set-${group.set}`}><header className="ac-expansion-heading"><h2 id={`ac-set-${group.set}`}><SetIcon set={group.set} />{SET_NAMES[group.set] || group.set}</h2><span>{group.rewards.length} 种奖励</span></header><div className="ac-rewards">{group.rewards.map(({ entry, progress }) => <RewardRow key={entry.id} entry={entry} progress={progress} onCollection={onCollection} onRecord={setRecord} onCard={onCard} />)}</div></section>)}</div> : <div className="ac-empty"><Icon name="search" /><h3>没有符合条件的奖励</h3><p>试试其他版本或清除筛选。</p><button className="simple-button" onClick={() => changeFilters(previous => ({ ...previous, set: '', status: 'all' }))}>清除筛选</button></div>}</div>
      <footer className="ac-footnote"><details><summary>说明与来源</summary><p>资料截至 {CATALOG_INFO.checkedAt}（{CATALOG_INFO.through}）。本页列出奖励指定卡牌的成就，不含随机卡牌、卡牌包、外观、商店或奖励路线本身。领取状态以游戏内为准。</p><p>同一奖励的分阶段成就合并显示，数量为该途径总奖励。收集进度按当前收藏估算，每种至少一张；已分解卡牌可能使估算低于游戏历史记录。核心重印不代替原版；拥有奖励不代表通过该成就获得。对局进度为本机手动记录，不包含在现有云备份中。</p>{CATALOG_INFO.sources.map((source, i) => <a key={source} href={source} target="_blank" rel="noreferrer">{['Hearthstone Wiki 奖励索引','旅法师营地历史奖励汇总','官方 37.0 补丁说明','官方紫罗兰监狱奖励指南','官方大地的裂变奖励说明'][i]}</a>)}</details></footer>
    </div></div>
    {record ? <RecordDialog entry={record} counters={counters || EMPTY_COUNTS} onSave={save} onClose={() => setRecord(null)} /> : null}
  </section>;
}
