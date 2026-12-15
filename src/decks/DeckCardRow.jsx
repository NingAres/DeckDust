import DeckStripArt from './DeckStripArt.jsx';

/** The editor and deficit list share the entire row, including finish and missing states. */
export default function DeckCardRow({ card, id = card.dbfId, quality, count, missing, artMode, ...events }) {
  return <div data-card-id={id} data-quality={quality}
    className={`row quality-${quality} ${missing ? 'deck-missing' : ''}`} role="button" tabIndex={0}
    onKeyDown={event => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); events.onClick(); }
    }} {...events}>
    {card && <DeckStripArt card={card} quality={quality} mode={artMode} />}
    <b className="cost">{card?.cost ?? '?'}</b><span className="card-name">{card?.name || `未知卡牌 #${id}`}</span>
    {count != null && <span className="deck-count">×{count}</span>}
  </div>;
}
