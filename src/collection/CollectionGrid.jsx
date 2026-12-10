import { memo, useEffect, useState } from 'react';
import CardArt from './CardArt.jsx';
import { prefetchArt } from './api.js';
import { bestQuality, ownedCount, QUALITIES, requiredCopies } from './model.js';
import Icon from '../components/Icon.jsx';
import usePageTurn from './usePageTurn.js';
import { deckEntryVariants } from '../decks/model.js';
import RecordContextMenu from '../packs/RecordContextMenu.jsx';
import { fullRefundValue, refundKey, refundSelectionError, REFUND_DRAG_TYPE } from './refund.js';

const CollectionCard = memo(function CollectionCard({ card, quality, onSelect, deckCount, deckTotal, onDetails, onMenu, pending, addMode, dragMode, refundDragMode, onNotice }) {
  const [aspectRatio, setAspectRatio] = useState(256 / 333);
  const visualQuality = card.displayQuality || quality || bestQuality(card);
  const count = ownedCount(card, visualQuality);
  const qualityUsedUp = dragMode && count > 0 && deckCount >= count && deckTotal >= requiredCopies(card);
  const label = QUALITIES.find(([key]) => key === visualQuality)?.[1];
  return <button type="button" draggable={dragMode || refundDragMode} className={`card quality-${visualQuality} ${dragMode ? 'deck-draggable' : ''} ${qualityUsedUp ? 'quality-used-up' : ''} ${count && !card.deckMissing ? '' : 'unowned'}`}
    data-card-id={card.dbfId}
    aria-disabled={qualityUsedUp || undefined}
    title={`${card.name} · ${label} · ${count ? `已拥有 ${count} 张` : '未拥有'}${qualityUsedUp ? ' · 此品质数量已用完' : addMode ? ' · 点击或拖拽加入套牌' : refundDragMode ? ' · 可拖入右侧全额预分解' : ''}${onDetails ? ' · 右键查看详情' : ' · 右键打开卡牌操作'}${pending ? ' · 预分解' : ''}`}
    aria-label={`${card.name}，${label}，${count ? `已拥有 ${count} 张` : '未拥有'}，${qualityUsedUp ? '此品质数量已用完' : addMode ? `添加到套牌，已加入 ${deckCount} 张` : '查看详情'}`}
    aria-haspopup={!onDetails ? 'menu' : undefined}
    onContextMenu={event => { event.preventDefault(); if (onDetails) onDetails(card); else onMenu(event, { ...card, displayQuality: visualQuality }); }}
    onDragStart={dragMode || refundDragMode ? event => {
      if (qualityUsedUp) {
        event.preventDefault();
        onNotice?.(`${card.name}的${label}卡牌数量已用完。`);
        return;
      }
      if (refundDragMode) {
        const message = refundSelectionError({ ...card, displayQuality: visualQuality });
        if (message) { event.preventDefault(); onNotice?.(message); return; }
      }
      const payload = JSON.stringify({ dbfId: card.dbfId, quality: visualQuality });
      event.dataTransfer.setData(refundDragMode ? REFUND_DRAG_TYPE : 'application/x-deck-dust-card', payload);
      event.dataTransfer.setData('text/plain', payload);
      event.dataTransfer.effectAllowed = 'copy';
      event.currentTarget.classList.add('dragging-card');
    } : undefined}
    onDragEnd={dragMode || refundDragMode ? event => event.currentTarget.classList.remove('dragging-card') : undefined}
    onClick={() => onSelect(card)}>
    <div className="collection-card-face" style={{ '--face-ratio': aspectRatio }}><CardArt card={card} quality={visualQuality} trim onAspectRatio={setAspectRatio} />
    <span className="owned">{card.deckMissing ? `缺 ${card.deckMissing} 张` : count ? `×${count}` : '未拥有'}</span>
    {onDetails && deckCount > 0 && <span className="deck-card-count">已加入 ×{deckCount}</span>}</div>
    {pending && <span className="refund-pending">预分解</span>}
  </button>;
});

export default function CollectionGrid({ cards, nextPageCards = [], quality, page, total, filterKey, onPage, onSelect, onReset, loading, deckEntries, onDetails, addMode, dragMode, refundDragMode, onNotice, refundSelections = [], onRefund }) {
  const [menu, setMenu] = useState(null);
  useEffect(() => setMenu(null), [page, filterKey, loading]);
  const showMenu = (event, card) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    setMenu({ card, x: event.clientX || bounds.left, y: event.clientY || bounds.top });
  };
  const pending = new Set(refundSelections.map(refundKey));
  const pages = Math.max(1, Math.ceil(total / 10));
  const turn = usePageTurn({ page, filterKey, loading, pages, onPage });
  useEffect(() => {
    if (!loading && nextPageCards.length) prefetchArt(nextPageCards, quality);
  }, [nextPageCards, quality, loading]);
  return <>
    <div className="collection-page" ref={turn.stage} role="region" aria-label="收藏卡牌页面，支持滚轮翻页" aria-busy={turn.busy || loading}>
    {loading ? <div className="cards skeleton-grid" aria-label="正在载入收藏" aria-busy="true">{Array.from({ length: 10 }, (_, index) => <div className="skeleton-card" key={index} />)}</div> :
      cards.length ? <div className="cards" id="collection-cards" ref={turn.grid} onLoadCapture={turn.remember} aria-label="收藏卡牌">
        {cards.map(card => <CollectionCard key={`${card.dbfId}-${card.displayQuality || quality}`} card={card} quality={quality} onSelect={onSelect} addMode={addMode} dragMode={dragMode} refundDragMode={refundDragMode} onNotice={onNotice}
          onMenu={showMenu} pending={!onDetails && pending.has(refundKey(card))}
          deckTotal={deckEntries?.find(entry => entry.id === card.dbfId)?.count || 0}
          deckCount={deckEntries ? deckEntryVariants(deckEntries.find(e => e.id === card.dbfId) || {id:card.dbfId,count:0,variants:{}}, card).find(row => row.quality === (card.displayQuality || quality || bestQuality(card)))?.count || 0 : 0} onDetails={onDetails} />)}
      </div> : <div className="empty-state"><Icon name="search" /><h2>没有符合条件的卡牌</h2><p>试试其他职业、扩展包或搜索词。</p><button className="simple-button" onClick={onReset}>重置筛选</button></div>}
    </div>
    <div className="pagination" aria-label="收藏分页" title="支持鼠标滚轮翻页和左右方向键翻页">
      <span className="result-count">{total.toLocaleString()} 个版本</span>
      <button type="button" aria-label="上一页" disabled={page === 0 || loading || turn.busy} onClick={() => onPage(page - 1)}><Icon name="left" /></button>
      <label className="page-label">第 <input aria-label="页码" type="number" min="1" max={pages} key={`${page}-${pages}`} defaultValue={page + 1}
        onBlur={event => { const value = Number(event.target.value); onPage(Number.isFinite(value) ? Math.min(pages - 1, Math.max(0, Math.trunc(value) - 1)) : 0); event.target.value = String(page + 1); }}
        onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }} /> / {pages.toLocaleString()} 页</label>
      <button type="button" aria-label="下一页" disabled={page >= pages - 1 || loading || turn.busy} onClick={() => onPage(page + 1)}><Icon name="right" /></button>
      <span className="page-size">每页 10 张</span>
      <button type="button" className="page-motion-toggle" aria-label="结果动画" aria-pressed={turn.motionEnabled}
        title="筛选、翻页和收藏更新时淡入淡出；设置会自动保存" onClick={turn.toggleMotion}>结果动画{turn.motionEnabled ? '：开' : '：关'}</button>
    </div>
    {menu && !onDetails && <RecordContextMenu title={menu.card.name} subtitle={QUALITIES.find(([key]) => key === menu.card.displayQuality)?.[1]} x={menu.x} y={menu.y}
      onClose={() => setMenu(null)} actions={[
        { label: '查看详情', icon: 'search', run: () => onSelect(menu.card) },
        { label: pending.has(refundKey(menu.card)) ? '已加入全额预分解' : '加入全额预分解', icon: 'collection',
          disabled: pending.has(refundKey(menu.card)) || !ownedCount(menu.card, menu.card.displayQuality) || !fullRefundValue(menu.card, menu.card.displayQuality),
          title: !ownedCount(menu.card, menu.card.displayQuality) ? '未拥有此品质' : !fullRefundValue(menu.card, menu.card.displayQuality) ? '核心、免费及钻石卡牌不计分解收益' : '将此品质的已拥有卡牌加入全额返尘预估',
          run: () => onRefund?.(menu.card) },
      ]} />}
  </>;
}

