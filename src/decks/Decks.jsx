import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import ClassEmblem from '../components/ClassEmblem.jsx';
import { allocateDeckVariants, deckClass, deckClipboardText, deckStats, encodeDeck, FORMATS, HERO_ART } from './model.js';
import Icon from '../components/Icon.jsx';
import UnavailableState from '../components/UnavailableState.jsx';
import PackSymbol from '../packs/PackSymbol.jsx';
import DeckClassArt from './DeckClassArt.jsx';
import PackCardArt from '../packs/PackCardArt.jsx';
import { request, saveDeckExport } from '../collection/api.js';
import { exportDeckPng } from './deckPngExport.js';
import RecordContextMenu from '../packs/RecordContextMenu.jsx';
import useComparisonMotion from './useComparisonMotion.js';
import { writeClipboardText } from './clipboard.js';
import './decks.css';

function DustBreakdown({ kind, value, entries, craftEntries = [], loading }) {
  const [open, setOpen] = useState(false);
  const [tooltipPosition, setTooltipPosition] = useState(null);
  const anchorRef = useRef(null);
  const tooltipRef = useRef(null);
  const tooltipTimer = useRef(null);
  const tooltipId = useId();
  useEffect(() => () => clearTimeout(tooltipTimer.current), []);
  const golden = kind === 'golden';
  const label = golden ? '待镀金粉尘' : '缺卡合成粉尘';
  const allEntries = [...entries, ...craftEntries];
  const totalCopies = allEntries.reduce((sum, entry) => sum + (entry.missing || 0), 0);
  const rarityOrder = ['COMMON', 'RARE', 'EPIC', 'LEGENDARY'];
  const rarityLabels = { COMMON: '普通', RARE: '稀有', EPIC: '史诗', LEGENDARY: '传说' };
  const rarityIcons = { COMMON: 'common', RARE: 'rare', EPIC: 'epic', LEGENDARY: 'legendary' };
  const raritySummary = rarityOrder.map(rarity => ({
    rarity,
    count: allEntries.reduce((sum, entry) => sum + ((entry.card?.rarity || 'COMMON') === rarity ? (entry.missing || 0) : 0), 0),
  })).filter(item => item.count > 0);
  const renderEntries = (list, upgradeToGolden = false) => list.length ? <div className="dust-tooltip-grid">
    {list.map(entry => {
      const unowned = entry.owned === 0;
      const rarity = entry.card?.rarity || 'COMMON';
      const amount = entry.missing || 0;
      const ownedCounts = entry.card?.counts || [];
      const displayQuality = upgradeToGolden && (ownedCounts[0] || 0) > 0 ? 'normal'
        : ['diamond', 'signature', 'golden', 'normal'].find((quality, index) => ownedCounts[{ diamond: 2, signature: 3, golden: 1, normal: 0 }[quality]] > 0) || 'normal';
      const missingStyle = golden ? unowned : entry.missing > 0 || unowned;
      return <div className={`dust-breakdown-card ${missingStyle ? 'is-missing' : ''}`} key={entry.id} title={`${entry.name} · ${rarityLabels[rarity] || '普通'} ×${amount}`}>
        {entry.card ? <PackCardArt card={entry.card} quality={displayQuality} /> : <div className="dust-unknown-card">未知卡牌</div>}
        <div className="dust-breakdown-info"><b>{entry.name}</b><span><PackSymbol rarity={rarityIcons[rarity] || 'common'} golden={displayQuality === 'golden'} signature={displayQuality === 'signature'} diamond={displayQuality === 'diamond'} />{rarityLabels[rarity] || '普通'}</span></div>
        <strong className="dust-breakdown-count">×{amount}</strong>
      </div>;
    })}
  </div> : <div className="dust-tooltip-empty">没有卡牌</div>;
  function showTooltip(element) {
    clearTimeout(tooltipTimer.current);
    anchorRef.current = element.querySelector('.dust-value') || element;
    tooltipTimer.current = setTimeout(() => {
      setTooltipPosition(null);
      setOpen(true);
    }, 500);
  }
  function hideTooltip() { clearTimeout(tooltipTimer.current); setOpen(false); }
  function openTooltipImmediately(event) {
    clearTimeout(tooltipTimer.current);
    setOpen(current => event.detail === 0 ? !current : true);
  }
  useLayoutEffect(() => {
    if (!open) {
      setTooltipPosition(null);
      return undefined;
    }
    const tooltip = tooltipRef.current;
    const anchor = anchorRef.current;
    if (!tooltip || !anchor) return undefined;

    const placeTooltip = () => {
      const viewportWidth = document.documentElement.clientWidth || window.innerWidth;
      const viewportHeight = document.documentElement.clientHeight || window.innerHeight;
      const margin = 12, gap = 8;
      const pageRect = anchor.closest('.main')?.getBoundingClientRect();
      const bounds = pageRect || { left: 0, right: viewportWidth, top: 0, bottom: viewportHeight };
      const leftEdge = Math.max(margin, bounds.left + margin);
      const rightEdge = Math.min(viewportWidth - margin, bounds.right - margin);
      const topEdge = Math.max(margin, bounds.top + margin);
      const bottomEdge = Math.min(viewportHeight - margin, bounds.bottom - margin);
      const anchorRect = anchor.getBoundingClientRect();
      const maxWidth = Math.max(1, Math.min(440, rightEdge - leftEdge));
      const maxViewportHeight = Math.max(1, bottomEdge - topEdge);
      tooltip.style.width = `${maxWidth}px`;
      tooltip.style.maxWidth = `${maxWidth}px`;
      tooltip.style.maxHeight = `${maxViewportHeight}px`;
      const width = tooltip.getBoundingClientRect().width;
      const height = tooltip.getBoundingClientRect().height;
      const belowSpace = Math.max(0, bottomEdge - anchorRect.bottom - gap);
      const aboveSpace = Math.max(0, anchorRect.top - topEdge - gap);
      const side = height <= belowSpace ? 'below'
        : height <= aboveSpace ? 'above'
          : belowSpace >= aboveSpace ? 'below' : 'above';
      const availableHeight = side === 'above' ? aboveSpace : belowSpace;
      const maxHeight = Math.max(1, Math.min(maxViewportHeight, availableHeight));
      tooltip.style.maxHeight = `${maxHeight}px`;
      const placedHeight = tooltip.getBoundingClientRect().height;
      const preferredLeft = kind === 'golden' ? anchorRect.right - width : anchorRect.left;
      const left = Math.max(leftEdge, Math.min(preferredLeft, rightEdge - width));
      const preferredTop = side === 'above'
        ? anchorRect.top - gap - placedHeight
        : anchorRect.bottom + gap;
      const top = Math.max(topEdge, Math.min(preferredTop, bottomEdge - placedHeight));
      const next = { left, top, width: maxWidth, maxWidth, maxHeight, side };
      setTooltipPosition(current => current
        && current.left === next.left && current.top === next.top
        && current.width === next.width
        && current.maxWidth === next.maxWidth && current.maxHeight === next.maxHeight
        && current.side === next.side ? current : next);
    };

    placeTooltip();
    window.addEventListener('resize', placeTooltip);
    window.addEventListener('scroll', placeTooltip, true);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(placeTooltip);
    observer?.observe(tooltip);
    observer?.observe(anchor);
    return () => {
      window.removeEventListener('resize', placeTooltip);
      window.removeEventListener('scroll', placeTooltip, true);
      observer?.disconnect();
    };
  }, [open, kind, entries, craftEntries, loading]);
  return <div className={`dust ${golden ? 'golden-dust' : 'normal-dust'} dust-breakdown ${golden ? 'golden-breakdown' : 'missing-breakdown'}`}
    onMouseEnter={event => showTooltip(event.currentTarget)} onFocus={event => showTooltip(event.currentTarget)} onMouseLeave={event => {
      clearTimeout(tooltipTimer.current);
      if (event.relatedTarget?.closest?.('.pack-card-lightbox')) return;
      if (!event.currentTarget.contains(document.activeElement)) setOpen(false);
    }} onBlur={event => {
      const nextTarget = event.relatedTarget;
      if (!event.currentTarget.contains(nextTarget) && !nextTarget?.closest?.('.pack-card-lightbox')) hideTooltip();
    }}>
    <button type="button" className="dust-value" aria-label={`${label} ${loading && !golden ? '—' : value.toLocaleString()}`}
      aria-expanded={open} aria-describedby={open ? tooltipId : undefined} title="悬浮半秒或点击查看卡牌明细" onClick={openTooltipImmediately}
      onKeyDown={event => { if (event.key === 'Escape') hideTooltip(); }}>
      <PackSymbol rarity="dust" />{loading && !golden ? '—' : value.toLocaleString()}
    </button>
      {open && <div ref={tooltipRef} className={`dust-tooltip ${tooltipPosition?.side === 'above' ? 'opens-above' : 'opens-below'}`}
        style={tooltipPosition ? {
          left: tooltipPosition.left,
          top: tooltipPosition.top,
          width: tooltipPosition.width,
          maxWidth: tooltipPosition.maxWidth,
          maxHeight: tooltipPosition.maxHeight,
        } : { visibility: 'hidden' }} id={tooltipId} role="tooltip">
      <header><strong>{golden ? '金卡制作清单' : '普通卡缺卡清单'}</strong>
        <span>{golden ? `缺少 ${totalCopies} 张` : `缺少 ${totalCopies} 张`}</span></header>
      {!loading && raritySummary.length > 0 && <div className="dust-tooltip-summary" aria-label="按卡牌稀有度汇总">
        {raritySummary.map(item => <span key={item.rarity} title={`${rarityLabels[item.rarity]} ×${item.count}`}>
          <PackSymbol rarity={rarityIcons[item.rarity]} golden={golden} /><b>×{item.count}</b>
        </span>)}
        <strong className="dust-breakdown-total" title="缺少的合成粉尘"><span className="dust-deficit-label">缺</span><PackSymbol rarity="dust" />{value.toLocaleString()} <small>尘</small></strong>
      </div>}
      {loading ? <div className="dust-tooltip-empty">卡牌资料载入中…</div> : golden ? <div className="golden-card-lists">
        <section><h4>待镀金卡清单 <small>{entries.reduce((sum, entry) => sum + entry.missing, 0)} 张</small></h4>{renderEntries(entries, true)}</section>
        <section><h4>待合成金卡清单 <small>{craftEntries.reduce((sum, entry) => sum + entry.missing, 0)} 张</small></h4>{renderEntries(craftEntries)}</section>
      </div> : entries.length ? renderEntries(entries) : <div className="dust-tooltip-empty">没有缺卡</div>}
    </div>}
  </div>;
}

function DeckCard({ deck, cards, cardReferences, loading, selected = false, onContextMenu, nameNode, actions, className = '' }) {
  const stats = deckStats(deck, cards), cls = deckClass(deck, [...cards, ...cardReferences]);
  const ownershipState = stats.missing > 0 ? 'is-missing' : stats.owned >= stats.limit ? 'is-complete' : 'is-partial';
  return <article className={`saved-card ${selected ? 'selected' : ''} ${className}`.trim()} onContextMenu={onContextMenu}>
    <DeckClassArt cardId={cardReferences.find(card => card.dbfId === deck.hero)?.id || HERO_ART[cls]} fallbackCardId={HERO_ART[cls]} className="saved-class-art" />
    <header className="saved-head"><ClassEmblem cardClass={cls} /><div className="saved-title">
      <div className="saved-title-line">{nameNode || <h3>{deck.name}</h3>}<div className="saved-tags" aria-label="卡组模式与进度">
        <span className={`saved-tag saved-tag-format format-${deck.format}`}>{FORMATS[deck.format]}</span>
        <span className={`saved-tag saved-tag-progress ${ownershipState}`}
          aria-label={stats.missing > 0 ? `已拥有 ${stats.owned} 张，卡组上限 ${stats.limit} 张，缺少 ${stats.missing} 张` : `已拥有 ${stats.owned} 张，卡组上限 ${stats.limit} 张`}
          title={stats.missing > 0 ? `已拥有 ${stats.owned} 张，卡组上限 ${stats.limit} 张，缺少 ${stats.missing} 张` : `已拥有 ${stats.owned} 张，卡组上限 ${stats.limit} 张`}>
          {stats.owned}/{stats.limit}
        </span>
      </div></div>
    </div></header>
    <div className="dust-grid"><DustBreakdown kind="missing" value={stats.dust} entries={stats.missingCards} loading={loading} /><DustBreakdown kind="golden" value={stats.fullDust} entries={stats.goldenCards} craftEntries={stats.goldenCraftCards} loading={loading} /></div>
    <div className="saved-actions">{actions}</div>
  </article>;
}

export default function Decks({ cards, cardReferences = [], loading, collectionError = '', onRetryCollection, controller, onNotice }) {
  const {
    decks, draft, ready, busy, refreshing, refreshDecks, error, setDialog,
    gameDecks, gameMeta, gameLoading, gameRefreshing, gameError, refreshGameDecks,
  } = controller;
  const [tab, setTab, stageRef] = useComparisonMotion('imported');
  const [, , refreshRef, replayRefresh] = useComparisonMotion(0);
  const [contextMenu, setContextMenu] = useState(null);
  const [renaming, setRenaming] = useState(null);
  const [exporting, setExporting] = useState(false);
  const nameInput = useRef(null);
  useLayoutEffect(() => {
    if (renaming) {
      nameInput.current?.focus();
      nameInput.current?.select();
    }
  }, [renaming?.id]);
  async function saveName(deck, value) {
    setRenaming(null);
    const name = value.trim();
    if (!name || name === deck.name) return;
    const result = await controller.renameDeck(deck, name);
    if (!result) setRenaming({ id: deck.id, name });
  }
  async function copyCode(deck) {
    try {
      const code = deck.code || encodeDeck(deck);
      const copied = await writeClipboardText(deckClipboardText(deck.name, code));
      if (!copied) throw new Error('copy failed');
      if (!deck.code) {
        const saved = await controller.saveCode(deck, code);
        onNotice(saved ? '卡组代码已复制并保存。' : '卡组代码已复制，但保存失败。');
      } else onNotice('卡组代码已复制。');
    } catch { onNotice('卡组代码复制失败，请重试。'); }
  }
  async function saveFile(deck, format) {
    if (exporting) return;
    setExporting(true);
    try {
      const knownCards = [...cards, ...cardReferences];
      const ids = [...new Set([deck.hero, ...deck.entries.map(entry => entry.id), ...(deck.sideboards || []).map(entry => entry.id)])]
        .filter(id => Number.isSafeInteger(id) && !knownCards.some(card => card.dbfId === id));
      const references = ids.length
        ? await request(`cards/lookup?ids=${ids.join(',')}`).then(result => result.cards).catch(() => [])
        : [];
      const exportCards = [...knownCards, ...references];
      if (format === 'png') await exportDeckPng(deck, exportCards);
      else {
        const name = `${deck.name.replace(/[<>:"/\\|?*]/g, '_')}.json`;
        const blob = new Blob([JSON.stringify({ decks: [allocateDeckVariants(deck, exportCards)] }, null, 2)], { type: 'application/json' });
        await saveDeckExport(name, blob);
      }
      onNotice(`套牌 ${format.toUpperCase()} 已保存。`);
    } catch (error) { onNotice(error.message || '套牌导出失败。'); }
    finally { setExporting(false); }
  }
  function deckActions(deck) {
    return [
      { label: '编辑卡组名称', icon: 'rename', disabled: busy, run: () => setRenaming({ id: deck.id, name: deck.name }) },
      { label: '构筑套牌', icon: 'pencil', disabled: busy || loading, run: () => controller.start(structuredClone(deck)) },
      { label: '复制代码', icon: 'copy', disabled: busy, run: () => copyCode(deck) },
      { label: '保存为图片', icon: 'image', disabled: exporting, run: () => saveFile(deck, 'png') },
      { label: '保存为 JSON', icon: 'file', disabled: exporting, run: () => saveFile(deck, 'json') },
      { label: '删除', icon: 'trash', danger: true, disabled: busy, run: () => setDialog({ type: 'delete', deck }) },
    ];
  }
  const unavailableMessage = collectionError || (!ready ? error : '');
  async function openExportFolder() {
    try { await request('deck-exports/open', {}); }
    catch (error) { onNotice(error.message || '无法打开套牌导出文件夹。'); }
  }
  if (unavailableMessage) return <section className="cs-workspace deck-unavailable" aria-label="套牌记录"><div className="paper cs-paper">
    <UnavailableState title="套牌暂时无法载入" message={unavailableMessage} onRetry={collectionError ? onRetryCollection : refreshDecks} />
  </div></section>;
  const gameEmptyTitle = gameMeta.status === 'not-found' ? '未找到炉石日志目录'
    : gameMeta.status === 'waiting' ? '等待游戏生成套牌日志'
      : '还没有可读取的游戏内套牌';
  const views = [
    { key: 'imported', kicker: 'IMPORTED DECKS', title: '导入的套牌', description: '新建或导入套牌，在我的收藏中构筑。', count: ready ? `${decks.length} 套` : '…' },
    { key: 'game', kicker: 'IN-GAME DECKS', title: '游戏内套牌', description: '从本机炉石日志读取当前账号的套牌。', count: gameLoading ? '…' : `${gameDecks.length} 套` },
  ];
  const activeRefreshing = tab === 'game' ? gameRefreshing : refreshing;
  const refreshDisabled = tab === 'game' ? gameLoading || gameRefreshing : !ready || busy || refreshing || loading;
  function chooseTab(next) {
    setContextMenu(null);
    setTab(next);
  }
  function refreshActive() {
    setContextMenu(null);
    replayRefresh(tab === 'game' ? refreshGameDecks() : refreshDecks());
  }
  return <section className="decks-library" aria-label="套牌记录">
    <div className="saved-heading deck-page-heading">
      <div className="deck-view-switch" role="tablist" aria-label="套牌列表">
        {views.map(({ key, kicker, title, description, count }, index) => <button key={key} type="button" id={`decks-tab-${key}`} role="tab" aria-selected={tab === key}
          aria-controls={`decks-panel-${key}`} tabIndex={tab === key ? 0 : -1} className="deck-view-option" onClick={() => chooseTab(key)} onKeyDown={event => {
            if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
            event.preventDefault();
            const next = event.key === 'Home' ? 'imported' : event.key === 'End' ? 'game' : index === 0 ? 'game' : 'imported';
            chooseTab(next); document.getElementById(`decks-tab-${next}`)?.focus();
          }}>
          <small>{kicker}</small>
          <span className="deck-view-title">{title}</span>
          <span className="deck-view-meta"><span className="deck-view-desc">{description}</span><span className="deck-record-count">{count}</span></span>
        </button>)}
      </div>
      <div className="deck-library-actions">
        <button type="button" className="deck-refresh-icon" aria-label="打开套牌导出文件夹" title="打开套牌导出文件夹" onClick={openExportFolder}><Icon name="folder" /></button>
        <button type="button" className={`deck-refresh-icon${activeRefreshing ? ' is-refreshing' : ''}`}
          aria-label={tab === 'game' ? '刷新游戏内套牌' : '刷新套牌列表'} aria-busy={activeRefreshing}
          title={tab === 'game' ? '刷新游戏内套牌（重新读取炉石日志）' : '刷新套牌列表'}
          disabled={refreshDisabled} onClick={refreshActive}><Icon name="refresh" /></button>
        <button className="simple-button" disabled={!ready || busy || loading} onClick={() => setDialog({ type: 'import' })}>导入套牌</button>
        <button className="gold-button" disabled={!ready || busy || loading} onClick={() => setDialog({ type: 'new' })}>新建套牌</button>
      </div>
    </div>
    <div className="deck-tab-stage" ref={stageRef}>
      <div className="deck-refresh-surface" ref={refreshRef}>
      <div className="deck-tab-panel" id="decks-panel-imported" role="tabpanel" aria-labelledby="decks-tab-imported" hidden={tab !== 'imported'}>
        {error && <p className="deck-error" role="alert">{error}</p>}
        {draft && <div className="draft-resume"><span>当前草稿：<b>{draft.name || '未命名套牌'}</b>{controller.dirty ? ' · 未保存' : ''}</span><div className="draft-resume-actions"><button className="simple-button" onClick={() => controller.dirty ? setDialog({ type: 'cancel' }) : controller.setDraft(null)} disabled={busy}>取消构筑</button><button className="simple-button" onClick={() => controller.start(draft)} disabled={busy}>继续构筑</button></div></div>}
        {!ready ? <p role="status">正在读取本机套牌…</p> : !decks.length ? <div className="deck-empty"><h3>开始你的第一套构筑</h3><p>选择职业新建，或通过卡组代码 / JSON 文件导入。</p><small>新建后会进入我的收藏，直接点卡添加。</small></div> : <div className="saved-list">{decks.map(deck => <DeckCard key={deck.id} deck={deck} cards={cards} cardReferences={cardReferences} loading={loading}
          selected={draft?.id === deck.id}
          onContextMenu={event => {
            if (event.target.closest('input')) return;
            event.preventDefault();
            setContextMenu({ deck, x: event.clientX, y: event.clientY });
          }}
          nameNode={renaming?.id === deck.id ? <input ref={nameInput} className="saved-name-input" aria-label="卡组名称" defaultValue={renaming.name} maxLength={80}
            onBlur={event => saveName(deck, event.target.value)} onKeyDown={event => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur(); }
              if (event.key === 'Escape') { event.preventDefault(); setRenaming(null); }
            }} /> : null}
          actions={<>
            <button className="saved-icon-action" aria-label="构筑" title="构筑" disabled={busy || loading} onClick={() => controller.start(structuredClone(deck))}><Icon name="pencil" /></button>
            <button className="saved-icon-action" aria-label="复制卡组代码" title="复制卡组代码" onClick={() => copyCode(deck)}><Icon name="copy" /></button>
            <button className="saved-icon-action" aria-label="导出" title="导出" onClick={() => setDialog({ type: 'export', deck })}><Icon name="export" /></button>
            <button className="saved-icon-action danger" aria-label="删除" title="删除" disabled={busy} onClick={() => setDialog({ type: 'delete', deck })}><Icon name="trash" /></button>
          </>} />)}</div>}
      </div>
      <div className="deck-tab-panel" id="decks-panel-game" role="tabpanel" aria-labelledby="decks-tab-game" hidden={tab !== 'game'}>
        {gameError && <p className="deck-error" role="alert">{gameError}</p>}
        {gameLoading ? <p role="status">正在读取游戏日志…</p> : gameDecks.length ? <div className="saved-list">{gameDecks.map(deck => <DeckCard key={deck.deckId} deck={deck} cards={cards} cardReferences={cardReferences} loading={loading} className="game-deck-card"
          actions={<>
            <button className="saved-icon-action" aria-label="复制卡组代码" title="复制卡组代码" onClick={() => copyCode(deck)}><Icon name="copy" /></button>
            <button className="saved-icon-action" aria-label="导出" title="导出" onClick={() => setDialog({ type: 'export', deck })}><Icon name="export" /></button>
            <button className="saved-icon-action" aria-label="转发到导入的套牌" title="转发到导入的套牌" disabled={busy} onClick={() => controller.forwardGameDeck(deck)}><Icon name="forward" /></button>
          </>} />)}</div>
          : !gameError && <div className="deck-empty"><h3>{gameEmptyTitle}</h3><p>{gameMeta.message || '点击右上角刷新重新读取日志。'}</p></div>}
      </div>
      </div>
    </div>
    {contextMenu && <RecordContextMenu title={contextMenu.deck.name} x={contextMenu.x} y={contextMenu.y} actions={deckActions(contextMenu.deck)} onClose={() => setContextMenu(null)} />}
  </section>;
}

