import { useMemo } from 'react';
import Icon from '../components/Icon.jsx';
import DeckCardRow from '../decks/DeckCardRow.jsx';
import PackSymbol from '../packs/PackSymbol.jsx';
import { missingGroups, QUALITIES, RARITIES, SET_NAMES } from './model.js';
import './missing.css';

function RarityLabel({ rarity, quality, compact }) {
  const prefix = quality && quality !== 'normal' ? QUALITIES.find(([key]) => key === quality)?.[1] : '';
  return <span><PackSymbol rarity={rarity === 'FREE' ? 'common' : rarity.toLowerCase()}
    golden={quality === 'golden'} diamond={quality === 'diamond'} signature={quality === 'signature'} />
    {!compact && prefix}{RARITIES[rarity]}</span>;
}

export default function MissingPanel({ set, cards, quality, artMode, onCard, onClose }) {
  const groups = useMemo(() => missingGroups(cards, quality), [cards, quality]);
  const total = groups.reduce((sum, group) => sum + group.count, 0);
  return <aside className="deck refund-panel missing-panel" aria-label="构筑缺卡清单">
    <header className="refund-heading">
      <div><small>{SET_NAMES[set] || set}</small><h2>构筑缺卡 · {total} 张</h2></div>
      <button type="button" className="simple-button" aria-label="关闭缺卡清单" onClick={onClose}><Icon name="close" /></button>
    </header>
    <div className="missing-summary" aria-live="polite">
      {groups.map(({ rarity, count }) => <div key={rarity}><RarityLabel rarity={rarity} quality={quality} compact /><strong>{count}</strong></div>)}
    </div>
    <div className="refund-list missing-list deck-editor" tabIndex={0} aria-label="缺卡明细">
      {groups.filter(group => group.count).map(({ rarity, rows, count }) => <section key={rarity} data-rarity={rarity}>
        <h3><RarityLabel rarity={rarity} quality={quality} /><span>缺失 {count} 张</span></h3>
        {rows.map(({ card, missing }) => <DeckCardRow key={card.dbfId} card={card} artMode={artMode}
          quality={quality || 'normal'} count={missing} missing={!quality || quality === 'normal'}
          aria-label={`${card.name}，缺 ${missing} 张，查看详情`} title={`${card.name} · 缺 ${missing} 张`}
          onClick={() => onCard(card)} />)}
      </section>)}
      {!total && <p className="deck-empty">当前筛选范围内没有缺卡</p>}
    </div>
  </aside>;
}
