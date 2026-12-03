import { useEffect, useMemo, useRef, useState } from 'react';
import Icon from '../components/Icon.jsx';
import Modal from '../components/Modal.jsx';
import UnavailableState from '../components/UnavailableState.jsx';
import CardArt from '../collection/CardArt.jsx';
import { SET_NAMES } from '../collection/model.js';
import { compareSetsByRelease } from '../collection/set-order.js';
import { ACHIEVEMENTS, CATALOG_INFO, QUALITY_LABELS, indexCards, achievementProgress, readCounters, saveCounter } from './model.js';
import './achievements.css';

const CATEGORIES = [['collection', '收藏解锁'], ['challenge', '对局挑战'], ['core', '核心金卡'], ['history', '历史奖励'], ['all', '全部']];
const EMPTY_COUNTS = {};

/** Load the full requested-quality card only as its row approaches the viewport. */
function RewardArt({ card, quality }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { setVisible(true); observer.disconnect(); }
    }, { rootMargin: '160px' });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return <span ref={ref} className="ac-full-card">{visible ? <CardArt card={card} quality={quality} /> : null}</span>;
}

/** One target reward card per row, with its source expansion, requirement and independently sourced progress. */
function RewardRow({ entry, progress, onCollection, onRecord, onCard }) {
  const { reward, current, percent, satisfied, rewardOwned } = progress;
  return <article className={`ac-row ac-quality-${entry.quality} ${satisfied ? 'ac-satisfied' : ''}`}>
    <button className="ac-art" onClick={() => onCard({ ...reward, displayQuality: entry.quality })} disabled={!reward} aria-label={`查看${QUALITY_LABELS[entry.quality]}${entry.name}卡牌详情`}>
      {reward ? <RewardArt card={reward} quality={entry.quality} /> : <Icon name="collection" />}
    </button>
    <div className="ac-row-content">
      <div className="ac-reward-heading"><h3>{entry.name}<small>×{entry.count}</small></h3>
        {rewardOwned !== null && rewardOwned >= entry.count ? <span className="ac-owned"><Icon name="check" />奖励已拥有</span> : null}</div>
      <div className="ac-set">{QUALITY_LABELS[entry.quality]} · {entry.set === 'EXPERT1' ? '经典 / 怀旧' : SET_NAMES[entry.set] || entry.set}</div>
      <div className="ac-achievement-name"><Icon name="trophy" /><b>{entry.title}</b></div>
      <p className="ac-condition">{entry.description}</p>
      <div className="ac-progress-copy"><span title={entry.criterion ? '按当前收藏估算，游戏历史记录可能不同' : '游戏内计数需手动记录'}>{entry.category === 'history' ? '已移除' : progress.unavailable ? '暂不可用' : current === null ? entry.criterion ? '待同步' : '未记录' : satisfied ? entry.criterion ? '已集齐' : '已完成' : '进度'}</span>
        <strong>{current === null ? '—' : current.toLocaleString()}<small> / {entry.target.toLocaleString()}</small></strong></div>
      <div className={`ac-meter ${current === null ? 'ac-meter-unknown' : ''}`} role="progressbar" aria-label={`${entry.name}成就条件进度`} aria-valuemin={0} aria-valuemax={entry.target} aria-valuenow={current ?? undefined} aria-valuetext={current === null ? '进度未知' : `${current} / ${entry.target}，${progress.basis}`}><span style={{ width: `${percent || 0}%` }} /></div>
      <div className="ac-row-actions">
        <span>{rewardOwned === null ? '未同步' : `已拥有 ${rewardOwned} / ${entry.count}`}</span>
        {entry.criterion ? <button onClick={() => onCollection(entry, progress)} disabled={current === null}>{satisfied ? '查看所需收藏' : '查看缺卡'}<Icon name="right" /></button> :
          <><button onClick={() => onCollection(entry, progress)} disabled={!reward}>查看收藏<Icon name="right" /></button>{entry.category !== 'history' ? <button onClick={() => onRecord(entry)} aria-label={`记录${entry.name}的成就进度`}><Icon name="pencil" />记录进度</button> : null}</>}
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
  const [category, setCategory] = useState('collection');
  const [query, setQuery] = useState('');
  const [set, setSet] = useState('');
  const [status, setStatus] = useState('all');
  const [quality, setQuality] = useState('');
  const [record, setRecord] = useState(null);
  const [counters, setCounters] = useState(readCounters);
  const index = useMemo(() => indexCards(cards), [cards]);
  const rows = useMemo(() => ACHIEVEMENTS.map(entry => ({ entry, progress: achievementProgress(entry, index, counters, hasCollection) }))
    .sort((a, b) => compareSetsByRelease(b.entry.set, a.entry.set) || a.entry.target - b.entry.target || a.entry.name.localeCompare(b.entry.name, 'zh-CN')), [index, counters, hasCollection]);
  const sets = useMemo(() => [...new Set(ACHIEVEMENTS.filter(e => category === 'all' || e.category === category).map(e => e.set))].sort((a, b) => compareSetsByRelease(b, a)), [category]);
  const filtered = useMemo(() => rows.filter(({ entry, progress }) => (category === 'all' || category === entry.category)
    && (!set || set === entry.set) && (!quality || quality === entry.quality)
    && query.trim().toLocaleLowerCase().split(/\s+/).every(word => `${entry.name} ${entry.title} ${entry.description} ${SET_NAMES[entry.set] || '经典'}`.toLocaleLowerCase().includes(word))
    && (status === 'all' || status === 'missing' && progress.rewardOwned !== null && progress.rewardOwned < entry.count
      || status === 'ready' && progress.satisfied || status === 'unknown' && progress.current === null)), [rows, category, set, quality, query, status]);
  function save(key, value) {
    setCounters(saveCounter(counters, key, value));
    onNotice(value === null ? '已清除本机计数，进度恢复为未知。' : '成就计数已保存在本机。');
  }
  return <section className="ac-workspace" aria-label="成就进度">
    <div className="ac-scroll"><div className="ac-inner">
      <div className="ac-tabs" role="group" aria-label="奖励分类">{CATEGORIES.map(([key, label]) => <button key={key} aria-pressed={category === key} onClick={() => { setCategory(key); setSet(''); }}>{label}<span>{key === 'all' ? rows.length : rows.filter(({ entry }) => entry.category === key).length}</span></button>)}</div>
      <div className="ac-filters"><label className="ac-search"><Icon name="search" /><input aria-label="搜索奖励、成就或版本" placeholder="搜索奖励卡牌、成就或版本…" value={query} onChange={event => setQuery(event.target.value)} /></label>
        <select aria-label="按所属版本筛选" value={set} onChange={event => setSet(event.target.value)}><option value="">全部版本</option>{sets.map(key => <option key={key} value={key}>{SET_NAMES[key] || key}</option>)}</select>
        <select aria-label="按奖励品质筛选" value={quality} onChange={event => setQuality(event.target.value)}><option value="">全部品质</option>{Object.entries(QUALITY_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
        <select aria-label="按进度状态筛选" value={status} onChange={event => setStatus(event.target.value)}><option value="all">全部状态</option><option value="missing">奖励尚未拥有</option><option value="ready">条件已满足</option><option value="unknown">进度未知</option></select>
      </div>
      {!hasCollection && !loading && !error ? <p className="ac-category-note">同步收藏后显示进度。</p> : null}
      <div className="ac-results-heading"><h2>{CATEGORIES.find(([key]) => key === category)[1]}</h2><span role="status">{filtered.length} 种奖励</span></div>
      {loading ? <p className="ac-empty" role="status">正在载入收藏与成就进度…</p> : error ? <UnavailableState title="成就进度暂时无法计算" message={error} onRetry={onRetry} /> : filtered.length ? <div className="ac-rewards">{filtered.map(({ entry, progress }) => <RewardRow key={entry.id} entry={entry} progress={progress} onCollection={onCollection} onRecord={setRecord} onCard={onCard} />)}</div> : <div className="ac-empty"><Icon name="search" /><h3>没有符合条件的奖励</h3><p>试试其他版本或清除筛选。</p><button className="simple-button" onClick={() => { setQuery(''); setSet(''); setStatus('all'); setQuality(''); }}>清除筛选</button></div>}
      <footer className="ac-footnote"><details><summary>说明与来源</summary><p>资料截至 {CATALOG_INFO.checkedAt}（{CATALOG_INFO.through}）。本页列出奖励指定卡牌的成就，不含随机卡牌、卡牌包、外观、商店或奖励路线本身。领取状态以游戏内为准。</p><p>同一奖励的分阶段成就合并显示，数量为该途径总奖励。收集进度按当前收藏估算，每种至少一张；已分解卡牌可能使估算低于游戏历史记录。核心重印不代替原版；拥有奖励不代表通过该成就获得。对局进度为本机手动记录，不包含在现有云备份中。</p>{CATALOG_INFO.sources.map((source, i) => <a key={source} href={source} target="_blank" rel="noreferrer">{['Hearthstone Wiki 奖励索引','旅法师营地历史奖励汇总','官方 37.0 补丁说明','官方紫罗兰监狱奖励指南','官方大地的裂变奖励说明'][i]}</a>)}</details></footer>
    </div></div>
    {record ? <RecordDialog entry={record} counters={counters || EMPTY_COUNTS} onSave={save} onClose={() => setRecord(null)} /> : null}
  </section>;
}
