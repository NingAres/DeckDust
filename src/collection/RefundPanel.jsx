import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import Icon from '../components/Icon.jsx';
import PackSymbol from '../packs/PackSymbol.jsx';
import DeckStripArt from '../decks/DeckStripArt.jsx';
import { QUALITIES } from './model.js';
import { refundPreview, refundDropCard, REFUND_DRAG_TYPE } from './refund.js';
import './refund.css';
import { transitionPanel } from './panelMotion.js';

/** Preview full-refund totals without writing collection or deck data. */
export default function RefundPanel({ selections, cards, quality, onRemove, onClear, onClose, onCard, onAdd, onNotice }) {
  const [dropActive, setDropActive] = useState(false);
  const list = useRef(null);
  const positions = useRef(null);
  function removeRow(key) {
    if (list.current.childElementCount === 1) return transitionPanel(() => onRemove(key));
    // Capture visible positions mid-animation too, so rapid removals don't jump.
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      positions.current = new Map(Array.from(list.current.children, row => [row, row.getBoundingClientRect().top]));
    }
    onRemove(key);
  }
  useLayoutEffect(() => {
    const before = positions.current;
    if (!before) return;
    positions.current = null;
    const rows = Array.from(list.current.children).filter(row => before.has(row));
    for (const row of rows) {
      for (const animation of row.getAnimations()) if (animation.id === 'refund-slide') animation.cancel();
    }
    const offsets = rows.map(row => before.get(row) - row.getBoundingClientRect().top);
    rows.forEach((row, index) => {
      if (Math.abs(offsets[index]) < 0.5) return;
      row.animate([{ transform: `translateY(${offsets[index]}px)` }, { transform: 'translateY(0)' }],
        { id: 'refund-slide', duration: 240, easing: 'ease-in-out' });
    });
  }, [selections]);
  const preview = useMemo(() => refundPreview(selections, cards, quality), [selections, cards, quality]);
  const filtered = preview.rows.length < selections.length;
  return <aside className={`deck refund-panel ${dropActive ? 'drop-ready' : ''}`} aria-label="全额预分解"
    onDragOver={event => {
      if (!Array.from(event.dataTransfer.types).includes(REFUND_DRAG_TYPE)) return;
      event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; setDropActive(true);
    }}
    onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget)) setDropActive(false); }}
    onDrop={event => {
      setDropActive(false);
      if (!Array.from(event.dataTransfer.types).includes(REFUND_DRAG_TYPE)) return;
      event.preventDefault();
      const card = refundDropCard(event.dataTransfer.getData(REFUND_DRAG_TYPE), cards);
      if (card) onAdd(card); else onNotice('无法识别拖入的收藏卡牌。');
    }}>
    {dropActive && <div className="refund-drop-hint" role="status">松开鼠标，加入全额预分解</div>}
    <header className="refund-heading"><div><small>粉尘预估</small><h2>全额预分解</h2></div>
      <button type="button" className="simple-button" aria-label="关闭预分解侧栏" onClick={onClose}><Icon name="close" /></button></header>
    <div className="refund-summary" aria-live="polite">
      <div title="每种品质分别保留：传说 1 张，其他卡牌 2 张；仅分解多余张数。"><span>保留基础张数</span><strong><PackSymbol rarity="dust" />{preview.keepDust.toLocaleString()}</strong></div>
      <div title="按清单中各品质当前拥有的全部张数计算。"><span>全部分解</span><strong><PackSymbol rarity="dust" />{preview.allDust.toLocaleString()}</strong></div>
    </div>
    <div className="refund-list-heading"><span>{preview.rows.length}{filtered && ` / ${selections.length}`} 个版本</span><span>保留基础 / 全部</span></div>
    <div className="refund-list" ref={list}>{preview.rows.length ? preview.rows.map(row => {
      const label = QUALITIES.find(([key]) => key === row.quality)[1];
      return <div className={`refund-row quality-${row.quality}`} key={row.key}>
        <button type="button" className="refund-card" onClick={() => onCard({ ...row.card, displayQuality: row.quality })} title="查看详情">
          <DeckStripArt card={row.card} quality={row.quality} mode="layered" />
          <span className="refund-card-info">
            <PackSymbol rarity={row.card.rarity.toLowerCase()} golden={row.quality === 'golden'} signature={row.quality === 'signature'} />
            <b>{row.card.name}</b><small>{label} · 拥有 {row.count} 张{!row.unit ? ' · 不计收益' : ''}</small>
          </span>
        </button>
        <button type="button" className="refund-remove" aria-label={`移除${row.card.name}（${label}）`} onClick={() => removeRow(row.key)}><Icon name="close" /></button>
        <div className="refund-row-totals"><span>{row.extra} 张 / {row.count} 张</span><strong>{row.keepDust.toLocaleString()} / {row.allDust.toLocaleString()} <PackSymbol rarity="dust" /></strong></div>
      </div>;
    }) : <p className="deck-empty">{filtered ? '当前筛选下没有已选版本，调整筛选可查看其他预分解卡牌。' : '从左侧拖入卡牌，或右键加入全额预分解。'}</p>}</div>
    <details className="refund-help"><summary>计算说明</summary><p>仅作全额返尘预估，不会实际分解。请自行确认游戏内该卡牌、品质及返尘期限；不会自动判断削弱名单。</p><p>每种品质分别保留传说 1 张、其他 2 张。普通按普通合成价，金色和异画按金色合成价；核心、免费和钻石不计收益。卡库缺少逐卡可分解标记，特殊赠送卡等可能无法分解，以游戏内为准。</p><p>清单在本次页面打开期间保留，刷新页面后清空。</p></details>
    <footer className="refund-footer"><button type="button" className="simple-button" disabled={!preview.rows.length}
      onClick={() => transitionPanel(() => onClear(new Set(preview.rows.map(row => row.key))))}>{filtered ? '清空当前筛选' : '清空清单'}</button><span>仅预估</span></footer>
  </aside>;
}
