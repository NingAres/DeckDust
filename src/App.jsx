import { lazy, Suspense, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from './components/Icon.jsx';
import UnavailableState from './components/UnavailableState.jsx';
import useViewTransition from './useViewTransition.js';
import CollectionGrid from './collection/CollectionGrid.jsx';
import RefundPanel from './collection/RefundPanel.jsx';
import { transitionPanel } from './collection/panelMotion.js';
import MissingPanel from './collection/MissingPanel.jsx';
import { refundKey, refundSelectionError } from './collection/refund.js';
import Filters, { ClassSelector } from './collection/Filters.jsx';
import SyncDialog from './collection/SyncDialog.jsx';
import ProgressDialog from './collection/ProgressDialog.jsx';
import MoreFilters from './collection/MoreFilters.jsx';
import { request, syncResultMessage, chooseCollectionJson } from './collection/api.js';
import { attachCollection, expandQualityCards, scopeCards, filterAndSort, progress, countQuality, CLASSES, DEFAULT_FILTERS, PREFERENCE_KEY, loadFilters, SET_NAMES, validateImport } from './collection/model.js';
const brand = '/assets/ui-skin/hearthstone-crest.png';
const CardDetails = lazy(() => import('./collection/CardDetails.jsx'));
import Decks from './decks/Decks.jsx';
import DeckEditor from './decks/DeckEditor.jsx';
import DeckDialogs from './decks/DeckDialogs.jsx';
import { readDeckArtMode, saveDeckArtMode } from './decks/artPreferences.js';
import useDecks from './decks/useDecks.js';
import { DECK_REFERENCE_IDS, eligibleForDeck, deckCollectionCards } from './decks/model.js';
import Packs from './packs/Packs.jsx';
import { compareSetsByRelease } from './collection/set-order.js';
import { readSyncPreferences, saveSyncPreferences } from './collection/syncPreferences.js';
import CompareTools from './decks/CompareTools.jsx';
import CollectionStats from './collection-stats/CollectionStats.jsx';
import RecordContextMenu from './packs/RecordContextMenu.jsx';
const Achievements = lazy(() => import('./achievements/Achievements.jsx'));

const EMPTY_SNAPSHOT = { collection: {}, meta: {}, hasBackup: false };
const PACK_PAGES = [['pack', '开包记录', 'pack-records'], ['chart', '开包分析', 'pack-analysis'], ['collection', '开包总览', 'pack-overview']];

export default function App() {
  const [view, setView, mainRef] = useViewTransition(() => ['collection', 'decks', 'collection-stats', 'achievements', 'compare', ...PACK_PAGES.map(([, , key]) => key)].includes(window.location.hash.slice(1)) ? window.location.hash.slice(1) : 'collection');
  const [achievementScope, setAchievementScope] = useState(null);
  const [achievementsVisited, setAchievementsVisited] = useState(view === 'achievements');
  useEffect(() => { if (view === 'achievements') setAchievementsVisited(true); }, [view]);
  const [catalog, setCatalog] = useState([]);
  const [cardReferences, setCardReferences] = useState([]);
  const [snapshot, setSnapshot] = useState(EMPTY_SNAPSHOT);
  const [filters, setFilters] = useState(loadFilters);
  const [statsPreferences, setStatsPreferences] = useState({
    scope: 'all', selected: 'all', quality: 'any', sort: 'release', showGoldSegments: false,
  });
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [modal, setModal] = useState(null);
  const [selectedCard, setSelectedCard] = useState(null);
  const [selectedQuality, setSelectedQuality] = useState('');
  const [notice, setNotice] = useState('');
  const [syncPreferences, setSyncPreferences] = useState(readSyncPreferences);
  const [deckArtMode, setDeckArtMode] = useState(readDeckArtMode);
  const [syncBusy, setSyncBusy] = useState(false);
  const [buildingActive, setBuildingActive] = useState(false);
  const [refundSelections, setRefundSelections] = useState([]);
  const [sidePanel, setSidePanel] = useState(null);
  const [backgroundMenu, setBackgroundMenu] = useState(null);
  const beforeMissing = useRef(null);
  const refundOpen = sidePanel === 'refund';
  /** Add one finish once; preview quantities always come from the current collection. */
  const addRefund = useCallback(card => {
    const message = refundSelectionError(card, refundSelections);
    if (message) { setNotice(message); return; }
    const add = () => {
      setRefundSelections(previous => previous.some(entry => refundKey(entry) === refundKey(card)) ? previous
        : [...previous, { dbfId: card.dbfId, displayQuality: card.displayQuality || 'normal' }]);
      setSidePanel('refund');
    };
    if (refundOpen) add();
    else transitionPanel(add);
  }, [refundSelections, refundOpen]);
  const filtersBeforeBuild = useRef(null);
  const mainSyncFile = useRef(null);
  const syncInFlight = useRef(false);
  const startupSyncStarted = useRef(false);
  const query = useDeferredValue(filters.query);
  useEffect(() => {
    const id = filters.query.trim();
    if (!/^\\d+$/.test(id) || !catalog.length) return;
    const card = catalog.find(entry => String(entry.id) === id) || catalog.find(entry => String(entry.dbfId) === id);
    if (!card) return;
    const classes = card.classes?.length ? card.classes : [card.cardClass];
    if (classes.length !== 1 || !classes[0] || classes[0] === 'NEUTRAL') return;
    setFilters(previous => previous.class === classes[0] ? previous : { ...previous, class: classes[0] });
    setPage(0);
  }, [filters.query, catalog]);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    Promise.all([request('catalog', undefined, controller.signal), request('collection', undefined, controller.signal),
      request(`cards/lookup?ids=${DECK_REFERENCE_IDS.join(',')}`, undefined, controller.signal)])
      .then(([cards, data, references]) => {
        setCatalog(cards.cards); setSnapshot(data); setLoading(false);
        setCardReferences(references.cards);
      })
      .catch(error => { if (error.name !== 'AbortError') setError(error.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [reload]);
  useEffect(() => {
    // StrictMode replays mount effects in development. Guard the remote sync so
    // one app launch still produces at most one HSReplay request.
    if (startupSyncStarted.current) return;
    startupSyncStarted.current = true;
    if (!readSyncPreferences().autoSyncOnLaunch) return;
    (async () => {
      let acquired = false;
      try {
        const auth = await request('hsreplay/status');
        const canRestoreExpired = auth.phase === 'expired' && auth.hasCollectionSnapshot;
        if ((auth.phase !== 'connected' && !canRestoreExpired) || syncInFlight.current) return;
        syncInFlight.current = true;
        acquired = true;
        setSyncBusy(true);
        const latest = await request('collection/sync', {});
        setSnapshot(latest);
        setNotice(syncResultMessage(latest, '已在启动时同步 HSReplay 收藏。'));
        if (latest.syncFallback && canRestoreExpired) setModal('settings');
      } catch (error) {
        setNotice(error.message);
      } finally {
        if (acquired) { syncInFlight.current = false; setSyncBusy(false); }
      }
    })();
  }, []);
  useEffect(() => { try { localStorage.setItem(PREFERENCE_KEY, JSON.stringify(filters)); } catch { /* storage may be unavailable */ } }, [filters]);
  useEffect(() => { if (!notice) return; const timer = setTimeout(() => setNotice(''), 5500); return () => clearTimeout(timer); }, [notice]);
  const cards = useMemo(() => attachCollection(catalog, snapshot.collection), [catalog, snapshot.collection]);
  const beginBuilding = useCallback((heroClass, deckOnly) => {
    if (!filtersBeforeBuild.current) filtersBeforeBuild.current = filters;
    setBuildingActive(true); setView('collection');
    setFilters({ ...DEFAULT_FILTERS, class: deckOnly ? '' : heroClass }); setPage(0);
  }, [filters]);
  const deckController = useDecks({ cards, cardReferences, onBegin: beginBuilding, onNotice: setNotice });
  const building = buildingActive && !!deckController.draft;
  const canShowMissing = !building && !achievementScope && filters.set && filters.ownership === 'incomplete';
  const missingOpen = canShowMissing && sidePanel === 'missing';
  const finishBuilding = () => {
    setBuildingActive(false); setView('decks'); setPage(0);
    if (filtersBeforeBuild.current) setFilters(filtersBeforeBuild.current);
    filtersBeforeBuild.current = null;
  };
  const deckOnly = building && deckController.deckOnly;
  const collectionCards = useMemo(() => !building ? cards : deckOnly
    ? deckCollectionCards(deckController.draft, cards, deckController.deckOnlyRetainedIds) : cards.filter(card => eligibleForDeck(card, deckController.heroClass)),
    [cards, building, deckOnly, deckController.draft, deckController.deckOnlyRetainedIds, deckController.heroClass]);
  const scoped = useMemo(() => scopeCards(!building && achievementScope
    ? collectionCards.filter(card => achievementScope.ids.has(card.dbfId)) : collectionCards, { ...filters, query }), [collectionCards, filters, query, building, achievementScope]);
  const filteredCards = useMemo(() => filterAndSort(scoped, filters), [scoped, filters]);
  const result = useMemo(() => deckOnly ? scoped.filter(card => (!filters.quality || card.displayQuality === filters.quality)
    && (filters.ownership === 'owned' ? !card.deckMissing : ['missing', 'incomplete'].includes(filters.ownership) ? card.deckMissing > 0 : true))
    : expandQualityCards(filteredCards, filters.quality), [scoped, filters, deckOnly, filteredCards]);
  const coverage = countQuality(filters);
  const stats = useMemo(() => progress([...new Map(scoped.map(card => [card.dbfId, card])).values()], coverage), [scoped, coverage]);
  const sets = useMemo(() => [...new Set(catalog.map(card => card.set))].sort(compareSetsByRelease), [catalog]);
  const selectedSeries = sets.includes(filters.set) ? filters.set : '';
  function openBackgroundMenu(event) {
    if (building || achievementScope || event.defaultPrevented ||
        event.target.closest('button, input, select, label, a, [role="menu"], [role="listbox"]')) return;
    event.preventDefault();
    setBackgroundMenu({ x: event.clientX, y: event.clientY });
  }
  const currentPage = Math.min(page, Math.max(0, Math.ceil(result.length / 10) - 1));
  const visible = result.slice(currentPage * 10, currentPage * 10 + 10);
  const nextPageCards = useMemo(() => result.slice((currentPage + 1) * 10, (currentPage + 2) * 10), [result, currentPage]);
  const updateFilters = useCallback(change => {
    if ('set' in change || 'format' in change || 'ownership' in change) beforeMissing.current = null;
    if (['set', 'format', 'class'].some(key => key in change)) setAchievementScope(null);
    setFilters(previous => {
      const next = { ...previous, ...change };
      if ('quality' in change || 'ownership' in change) delete next.statsGolden;
      return next;
    }); setPage(0);
  }, []);
  const showMissingCollection = useCallback((nextFilters, previous = null) => {
    beforeMissing.current = previous;
    setAchievementScope(null);
    setBuildingActive(false);
    filtersBeforeBuild.current = null;
    setFilters(nextFilters);
    setSidePanel('missing');
    setPage(0);
    setModal(null);
    setView('collection');
  }, [setView]);
  // Cancelling the search also exits the incomplete-only filter. A statistics
  // search has no previous collection page, so keep its selected series.
  function cancelMissing() {
    const previous = beforeMissing.current;
    beforeMissing.current = null;
    setSidePanel(null);
    if (previous && previous.filters.set === selectedSeries) {
      setFilters({ ...previous.filters, quality: filters.quality });
      setPage(previous.page);
    } else updateFilters({ ownership: '' });
  }
  function toggleRefundPanel() {
    transitionPanel(() => {
      if (missingOpen) cancelMissing();
      setSidePanel(refundOpen ? null : 'refund');
    });
  }
  function closePanel() {
    transitionPanel(() => setSidePanel(null));
  }
  const showAchievementCollection = useCallback((entry, progress) => {
    setBuildingActive(false);
    filtersBeforeBuild.current = null;
    const pool = entry.criterion ? progress.pool : progress.reward ? [progress.reward] : [];
    setAchievementScope({ title: entry.title, ids: new Set(pool.map(card => card.dbfId)), missing: !!entry.criterion && !progress.satisfied });
    setFilters({ ...DEFAULT_FILTERS, set: entry.criterion?.set || (entry.criterion ? '' : progress.reward?.set || ''),
      ownership: entry.criterion && !progress.satisfied ? 'missing' : '', threshold: '1', quality: entry.criterion ? '' : entry.quality });
    setPage(0); setModal(null); setView('collection');
  }, [setView]);
  const selectCard = useCallback(card => { setSelectedCard(card.dbfId); setSelectedQuality(card.displayQuality || ''); setModal('card'); }, []);
  const selectDeckCard = selectCard;
  const closeModal = useCallback(() => setModal(null), []);
  const updated = useCallback((value, message) => { setSnapshot(value); setNotice(message); }, []);
  const updateSyncPreferences = useCallback(value => setSyncPreferences(saveSyncPreferences(value)), []);
  const updateDeckArtMode = useCallback(value => setDeckArtMode(saveDeckArtMode(value)), []);
  async function syncDefault() {
    if (syncBusy || syncInFlight.current) return;
    if (syncPreferences.defaultMethod === 'file') {
      void openMainCollectionPicker();
      return;
    }
    syncInFlight.current = true;
    setSyncBusy(true);
    try {
      const auth = await request('hsreplay/status');
      if (auth.phase !== 'connected') {
        if (auth.phase === 'expired' && auth.hasCollectionSnapshot) {
          const latest = await request('collection/sync', {});
          setSnapshot(latest);
          setNotice(syncResultMessage(latest, '已载入 HSReplay 收藏快照。'));
        }
        setModal('settings');
        if (auth.phase !== 'expired' || !auth.hasCollectionSnapshot) setNotice('请先在设置的“收藏同步”中连接 HSReplay 国服账号。');
        return;
      }
      const result = await request('collection/sync', {});
      updated(result, syncResultMessage(result, 'HSReplay 收藏已同步。'));
    } catch (error) {
      setNotice(error.message);
      if (/登录|会话|账号地区/.test(error.message)) setModal('settings');
    } finally { syncInFlight.current = false; setSyncBusy(false); }
  }
  async function importMainSyncContent(name, text, size, lockHeld = false) {
    if (!lockHeld && (syncBusy || syncInFlight.current)) return;
    if (!lockHeld) { syncInFlight.current = true; setSyncBusy(true); }
    try {
      if (size > 20 * 1024 * 1024) throw new Error('文件超过 20 MB，请选择 HDT 导出的收藏 JSON。');
      const raw = JSON.parse(text.replace(/^\uFEFF/, ''));
      validateImport(raw);
      const result = await request('collection/import', { data: raw, source: name });
      updated(result, '收藏文件已导入，进度已更新。');
    } catch (error) {
      setNotice(error instanceof SyntaxError ? '无法解析 JSON，请检查文件是否是有效的收藏导出文件。' : error.message);
    } finally {
      if (!lockHeld) { syncInFlight.current = false; setSyncBusy(false); }
    }
  }
  async function importMainSyncFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try { await importMainSyncContent(file.name, await file.text(), file.size); }
    catch (error) { setNotice(error.message || '无法读取所选收藏文件。'); }
  }
  async function openMainCollectionPicker() {
    if (syncBusy || syncInFlight.current) return;
    let selected;
    try { selected = await chooseCollectionJson(); }
    catch (error) { setNotice(error.message || '无法打开收藏文件。'); return; }
    if (!selected.available) { mainSyncFile.current?.click(); return; }
    if (!selected.file) return;
    syncInFlight.current = true;
    setSyncBusy(true);
    await importMainSyncContent(selected.file.name, selected.file.text, selected.file.size, true);
    syncInFlight.current = false;
    setSyncBusy(false);
  }
  useEffect(() => {
    function keydown(event) {
      if (view !== 'collection' || modal || event.altKey || event.ctrlKey || event.metaKey || /INPUT|TEXTAREA|SELECT|BUTTON/.test(event.target.tagName)) return;
      if (event.key === 'ArrowRight') { event.preventDefault(); setPage(value => Math.min(Math.max(0, Math.ceil(result.length / 10) - 1), value + 1)); }
      if (event.key === 'ArrowLeft') { event.preventDefault(); setPage(value => Math.max(0, value - 1)); }
    }
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, [modal, result.length, view]);
  const card = selectedCard ? cards.find(card => card.dbfId === selectedCard) : null;
  const className = CLASSES.find(([key]) => key === filters.class)?.[1];
  const packPage = PACK_PAGES.find(([, , key]) => key === view);
  const collectionTool = ['collection', 'decks', 'collection-stats', 'achievements'].includes(view);
  return <div className="shell">
    <nav className="rail" aria-label="主导航"><div className="crest"><img src={brand} className="hs-brand-sigil" alt="炉石传说" /></div>
      <div className="rail-section-label">收藏工具</div>
      <button className={`nav ${view === "collection" ? "active" : ""}`} aria-current={view === "collection" ? "page" : undefined} onClick={() => { setAchievementScope(null); setView("collection"); }}><b><Icon name="collection" /></b><span>我的收藏</span></button>
      <button className={`nav ${view === "decks" ? "active" : ""}`} aria-current={view === "decks" ? "page" : undefined} onClick={() => setView("decks")}><b><Icon name="deck" /></b><span>我的套牌</span></button>
      <button className={`nav ${view === 'collection-stats' ? 'active' : ''}`} aria-label="收藏统计" title="收藏统计" aria-current={view === 'collection-stats' ? 'page' : undefined} onClick={() => setView('collection-stats')}><b><Icon name="pie" /></b><span>收藏统计</span></button>
      <button className={`nav ${view === 'achievements' ? 'active' : ''}`} aria-current={view === 'achievements' ? 'page' : undefined} onClick={() => setView('achievements')}><b><Icon name="trophy" /></b><span>成就进度</span></button>
      {PACK_PAGES.map(([icon, name, key], index) => <div className="nav-entry" key={key}>{index === 0 ? <div className="rail-section-label">开包工具</div> : null}
        <button className={`nav pack-nav ${view === key ? 'active' : ''}`} aria-label={name} title={name} aria-current={view === key ? 'page' : undefined} onClick={() => setView(key)}><b><Icon name={icon} /></b><span>{name}</span></button>
      </div>)}
      <button className={`nav ${view === 'compare' ? 'active' : ''}`} onClick={() => setView('compare')}><b><Icon name="compare" /></b><span>对比工具</span></button>
      <div className="rail-spacer" /><button className="nav" onClick={() => setModal('settings')}><b><Icon name="settings" /></b><span>设置</span></button>
    </nav>
    <main className="main" ref={mainRef}><header className="top"><div className="top-title"><small>{view === 'achievements' ? 'COLLECTION ACHIEVEMENTS' : view === 'collection-stats' ? 'COLLECTION INSIGHTS' : packPage ? { 'pack-records': 'PACK HISTORY', 'pack-analysis': 'PACK ANALYSIS', 'pack-overview': 'PACK OVERVIEW' }[view] : view === 'compare' ? 'DECK COMPARISON' : view === 'collection' && achievementScope ? achievementScope.title : 'HEARTHSTONE COLLECTION'}</small><h1>{view === 'achievements' ? '成就进度' : view === 'collection-stats' ? '收藏统计' : packPage ? packPage[1] : view === 'compare' ? '对比工具' : view === 'decks' ? '我的套牌' : achievementScope ? achievementScope.missing ? '成就所缺卡牌' : '成就所需收藏' : className ? `${className}收藏` : '我的收藏'}</h1></div>
      {view === 'achievements' ? <div className="pack-top-context"><span>收藏工具</span><b>奖励卡牌 · 成就条件 · 我的进度</b></div> : view === 'collection-stats' ? <div className="pack-top-context"><span>我的收藏</span><b>扩展包 · 稀有度 · 卡牌品质</b></div> : packPage ? <div className="pack-top-context"><span>开包工具</span><b>记录 · 分析 · 总览</b></div> : view === 'compare' ? <div className="pack-top-context"><span>对比分析</span><b>卡组差异 · 开包数据</b></div> : <>{view === 'collection' && achievementScope ? <button className="ac-back-button" onClick={() => setView('achievements')}>返回成就进度</button> : null}<button className="top-progress" onClick={() => setModal('progress')} title={`已集齐 ${stats.copies.toLocaleString()} / ${stats.needed.toLocaleString()} 张构筑数量，点击查看完整收藏进度`} aria-label="查看收藏进度" disabled={loading || !!error}>
        <span>已拥有 <b>{stats.ownedTypes.toLocaleString()}</b> / {stats.types.toLocaleString()} 种 <em>构筑 {stats.percent}%</em></span>
        <span className="progress-track"><span style={{ width: `${stats.percent}%` }} /></span>
      </button></>}
      {view === 'collection' && canShowMissing && !missingOpen && <button type="button" className="simple-button refund-reopen" onClick={() => transitionPanel(() => setSidePanel('missing'))}>缺卡清单</button>}
      {view === 'collection' && !building && refundSelections.length > 0 && <button type="button" className="simple-button refund-reopen" aria-expanded={refundOpen} onClick={toggleRefundPanel}>预分解 · {refundSelections.length}</button>}
      {collectionTool ? <div className="sync-control"><div className="sync-time-copy"><span>最近同步</span><time className="last-sync-time" dateTime={snapshot.meta.importedAt || undefined} title={snapshot.meta.importedAt ? `最近同步：${new Date(snapshot.meta.importedAt).toLocaleString('zh-CN')}` : '尚未同步'}>
          <span className="sync-time-full">{snapshot.meta.importedAt ? new Date(snapshot.meta.importedAt).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }) : '尚未同步'}</span>
          <span className="sync-time-short">{snapshot.meta.importedAt ? new Date(snapshot.meta.importedAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false }) : '未同步'}</span>
        </time></div>
        <button className="gold-button sync-button" aria-label={syncBusy ? '正在同步收藏' : syncPreferences.defaultMethod === 'file' ? '导入收藏 JSON 文件' : '立即同步收藏'} disabled={syncBusy} title={syncBusy ? '正在同步收藏' : syncPreferences.defaultMethod === 'file' ? '选择收藏 JSON 文件导入' : '立即从 HSReplay 同步收藏'} onClick={syncDefault}><Icon className={syncBusy ? 'sync-icon is-syncing' : 'sync-icon'} name="sync" /></button>
        <input ref={mainSyncFile} type="file" accept=".json,application/json" aria-label="选择收藏 JSON 文件以同步收藏" hidden onChange={importMainSyncFile} />
      </div> : null}
    </header>
    <div className="pack-page-host" hidden={!packPage}><Packs view={packPage ? view : 'pack-records'} cards={cards} onNavigate={setView} onNotice={setNotice} /></div>
    <div className="ac-page-host" hidden={view !== 'achievements'}>{view === 'achievements' || achievementsVisited ? <Suspense fallback={<p role="status">正在载入成就进度…</p>}><Achievements cards={cards} hasCollection={!!snapshot.meta.importedAt || Object.keys(snapshot.collection).length > 0} loading={loading} error={error} onRetry={() => setReload(value => value + 1)} onCollection={showAchievementCollection} onCard={selectCard} onNotice={setNotice} /></Suspense> : null}</div>
    {view === 'collection-stats' && <CollectionStats cards={cards} loading={loading} error={error} preferences={statsPreferences} change={setStatsPreferences} onRetry={() => setReload(value => value + 1)} onShowMissing={showMissingCollection} />}
    {view === 'decks' && <Decks cards={cards} cardReferences={deckController.cardReferences} loading={loading} collectionError={error} onRetryCollection={() => setReload(value => value + 1)} controller={deckController} onNotice={setNotice} />}
    {view === 'compare' && <CompareTools decks={deckController.decks} cards={cards} cardReferences={deckController.cardReferences} loading={loading || !deckController.ready} artMode={deckArtMode} />}
    {view === "collection" && <div id="content-grid" className={`content-grid ${building ? 'deck-mode collection-building' : refundOpen || missingOpen ? 'refund-mode' : 'no-deck'}`}><section id="collection-view" className="view active" aria-label="我的收藏">
      <div className="paper" onContextMenu={openBackgroundMenu}><ClassSelector value={filters.class} onChange={updateFilters} allowedClasses={building ? [deckController.heroClass, 'NEUTRAL'] : undefined} />
        {building && <div className="deck-collection-toolbar"><span>{deckOnly ? '套牌用牌 · 未拥有优先 · 默认排序' : '全部收藏 · 点击卡牌加入套牌'}</span>
          <button className="simple-button" onClick={() => { deckController.setDeckOnly(!deckOnly); updateFilters({ ...DEFAULT_FILTERS }); }}>{deckOnly ? '浏览全部收藏' : '只看套牌用牌'}</button></div>}
        {error ? <UnavailableState title="收藏暂时无法载入" message={error} onRetry={() => setReload(value => value + 1)} /> :
          <CollectionGrid cards={visible} nextPageCards={nextPageCards} quality={filters.quality} page={currentPage} total={result.length} filterKey={JSON.stringify({ ...filters, query, deckOnly,
            cards: visible.map(card => [card.dbfId, card.displayQuality || '', ...(card.counts || []), card.deckCount || 0, card.deckMissing || 0]),
            draft: building ? deckController.draft.entries.map(({ id, count, variants }) => [id, count, variants]) : null })} onPage={setPage} onSelect={building && !deckOnly ? deckController.addCard : selectCard}
            deckEntries={building ? deckController.draft.entries : undefined} onDetails={building ? selectCard : undefined} addMode={building && !deckOnly} dragMode={building} onNotice={setNotice}
            refundSelections={refundSelections} onRefund={addRefund} refundDragMode={!building && refundOpen}
            onReset={() => updateFilters({ ...DEFAULT_FILTERS })} loading={loading} />}
      </div>
      {backgroundMenu && <RecordContextMenu title="我的收藏" subtitle={SET_NAMES[selectedSeries]}
        x={backgroundMenu.x} y={backgroundMenu.y} onClose={() => setBackgroundMenu(null)} actions={[
          { label: refundOpen ? '取消预览' : '全额预分解', icon: 'collection', run: toggleRefundPanel },
          missingOpen ? { label: '取消展示缺卡', icon: 'search', run: () => transitionPanel(cancelMissing) } :
          { label: '展示缺卡', icon: 'search', disabled: !selectedSeries,
            title: selectedSeries ? '查看该系列构筑数量未齐的卡牌' : '请先选择一个扩展包系列',
            run: () => transitionPanel(() => showMissingCollection({ ...filters, ownership: 'incomplete' },
              filters.ownership === 'incomplete' ? null : { filters, page: currentPage })) },
        ]} />}
      <Filters filters={filters} sets={sets} total={result.length} onChange={updateFilters} onMore={() => setModal('filters')} />
    </section>{building ? <DeckEditor controller={deckController} cards={cards} cardReferences={deckController.cardReferences} onCard={selectDeckCard} onFinish={finishBuilding} artMode={deckArtMode} /> : refundOpen ? <RefundPanel selections={refundSelections} cards={filteredCards} quality={filters.quality}
      onRemove={key => setRefundSelections(previous => previous.filter(entry => refundKey(entry) !== key))}
      onClear={keys => setRefundSelections(previous => previous.filter(entry => !keys.has(refundKey(entry))))}
      onClose={closePanel} onCard={selectCard} onAdd={addRefund} onNotice={setNotice} />
      : missingOpen ? <MissingPanel key={`${filters.set}-${filters.quality}`} set={filters.set} cards={result} quality={filters.quality} artMode={deckArtMode}
        onCard={selectCard} onClose={closePanel} /> : null}</div>}
    </main>
    {notice ? createPortal(<div className={`toast ${document.querySelector('dialog[open]') ? 'toast-in-modal' : ''}`} role="status">{notice}<button aria-label="关闭通知" onClick={() => setNotice('')}><Icon name="close" /></button></div>, document.querySelector('dialog[open]') || document.body) : null}
    <span className="sr-only" role="status">{view === 'achievements' ? '成就进度，使用我的收藏数据' : view === 'collection-stats' ? '收藏统计，使用我的收藏数据' : loading ? '正在载入收藏' : `已找到 ${result.length} 个卡牌版本，第 ${currentPage + 1} 页`}</span>
    <DeckDialogs controller={deckController} cards={cards} cardReferences={deckController.cardReferences} onReferences={setCardReferences} onNotice={setNotice} artMode={deckArtMode} />
    {modal === 'card' && card ? <Suspense fallback={null}><CardDetails card={card} preferredQuality={selectedQuality || filters.quality} onClose={closeModal} /></Suspense> : null}
    {modal === 'settings' ? <SyncDialog snapshot={snapshot} onUpdated={updated} onClose={closeModal} syncPreferences={syncPreferences} onSyncPreferencesChange={updateSyncPreferences} deckArtMode={deckArtMode} onDeckArtModeChange={updateDeckArtMode} onNotice={setNotice} /> : null}
    {modal === 'progress' ? <ProgressDialog cards={cards} meta={snapshot.meta} onClose={closeModal} onChooseSet={set => { updateFilters({ ...DEFAULT_FILTERS, set }); closeModal(); }} /> : null}
    {modal === 'filters' ? <MoreFilters filters={filters} onChange={updateFilters} onClose={closeModal} /> : null}
  </div>;
}

