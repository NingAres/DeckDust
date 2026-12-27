import { useState } from 'react';
import { Lightbox } from '../packs/PackCardArt.jsx';
import CardArt from './CardArt.jsx';

export default function RelatedCardArt({ cards, quality }) {
  const [slide, setSlide] = useState(null);
  const [main, ...children] = cards;
  function scrollStrip(event) {
    const strip = event.currentTarget;
    if (strip.scrollWidth > strip.clientWidth && Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
      strip.scrollLeft += event.deltaY;
    }
  }
  return <>
    <button type="button" className={`detail-art related-trigger quality-${quality}`}
      aria-label={`放大查看${main.name}，另有${children.length}张关联牌`} onClick={() => setSlide(0)}>
      <CardArt card={main} quality={quality} detail />
    </button>
    <div className="related-faces" role="group" aria-label="关联卡牌" onWheel={scrollStrip}>
      {children.map((card, i) => <button type="button" key={card.id} className="detail-art related-trigger"
        aria-label={`放大查看${card.name}`} title={card.name} onClick={() => setSlide(i + 1)}>
        <CardArt card={card} quality={quality} />
      </button>)}
    </div>
    {slide !== null && <Lightbox cards={cards} initial={slide} quality={quality} onClose={() => setSlide(null)} />}
  </>;
}
