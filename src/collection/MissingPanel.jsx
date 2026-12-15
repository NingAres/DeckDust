import { useMemo } from 'react';
import Icon from '../components/Icon.jsx';
import DeckStripArt from '../decks/DeckStripArt.jsx';
import PackSymbol from '../packs/PackSymbol.jsx';
import { missingGroups, RARITIES, SET_NAMES } from './model.js';
import './missing.css';

function RarityLabel({ rarity }) {
  return <span><PackSymbol rarity={rarity === 'FREE' ? 'common' : rarity.toLowerCase()} />{RARITIES[rarity]}</span>;
}

export default function MissingPanel({ set, cards, quality, onCard, onClose }) {
  const groups = useMemo(() => missingGroups(cards, quality), [cards, quality]);
  const total = groups.reduce((sum, group) => sum + group.count, 0);
  return <aside className="deck refund-panel missing-panel" aria-label="构筑缺卡清单">
    <header className="refund-heading">
      <div><small>{SET_NAMES[set] || set}</small><h2>构筑缺卡 · {total} 张</h2></div>
      <button type="button" className="simple-button" aria-label="关闭缺卡清单" onClick={onClose}><Icon name="close" /></button>
    </header>
    <div className="missing-summary" aria-live="polite">
      {groups.map(({ rarity, count }) => <div key={rarity}><RarityLabel rarity={rarity} /><strong>{count}</strong></div>)}
    </div>
    <div className="refund-list missing-list" tabIndex={0} aria-label="缺卡明细">
      {groups.filter(group => group.count).map(({ rarity, rows, count }) => <section key={rarity} data-rarity={rarity}>
        <h3><RarityLabel rarity={rarity} /><span>缺失 {count} 张</span></h3>
        {rows.map(({ card, missing }) => <button key={card.dbfId} type="button" className="refund-card missing-card"
          title={`${card.name} · 缺 ${missing} 张`} onClick={() => onCard(card)}>
          <DeckStripArt card={card} />
          <span><b>{card.name}</b><strong>×{missing}</strong></span>
        </button>)}
      </section>)}
      {!total && <p className="deck-empty">当前筛选范围内没有缺卡</p>}
    </div>
  </aside>;
}
