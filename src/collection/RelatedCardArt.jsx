import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Lightbox } from '../packs/PackCardArt.jsx';
import CardArt from './CardArt.jsx';

export default function RelatedCardArt({ cards, quality }) {
  const anchor = useRef(null);
  const timer = useRef(null);
  const [visible, setVisible] = useState(false);
  const [slide, setSlide] = useState(null);
  const [main, ...children] = cards;

  useLayoutEffect(() => {
    const art = anchor.current;
    const dialog = art.closest('dialog');
    // ResizeObserver also handles longer rules text and late font loads.
    // Use layout offsets so the opening transform cannot move the preview.
    function fit() {
      const height = Math.min(230, innerHeight * .27);
      const top = Math.max(8, (innerHeight - dialog.offsetHeight - height - 10) / 2);
      dialog.style.marginTop = `${top}px`;
      dialog.style.setProperty('--tray-top', `${top + dialog.offsetHeight - 32}px`);
      dialog.style.setProperty('--main-center', `${dialog.offsetLeft + dialog.clientLeft + art.offsetLeft + art.offsetWidth / 2}px`);
    }
    const observer = new ResizeObserver(fit);
    observer.observe(dialog);
    observer.observe(art);
    window.addEventListener('resize', fit);
    return () => { observer.disconnect(); window.removeEventListener('resize', fit); };
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);
  function reveal() { clearTimeout(timer.current); setVisible(true); }
  function hide() {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setVisible(false), 220);
  }
  function enlarge(index) {
    clearTimeout(timer.current);
    setVisible(false);
    setSlide(index);
  }
  return <>
    <button type="button" ref={anchor} className={`detail-art related-trigger quality-${quality}`}
      aria-label={`放大查看${main.name}，另有${children.length}张关联牌`}
      onPointerEnter={reveal} onPointerLeave={hide} onFocus={reveal} onBlur={hide} onClick={() => enlarge(0)}>
      <CardArt card={main} quality={quality} detail />
    </button>
    {visible && slide === null && <div className="related-tray" onPointerEnter={reveal} onPointerLeave={hide}
      onFocus={reveal} onBlur={hide} role="group" aria-label="关联卡牌">
      <div className="related-faces" style={{ '--count': children.length }}
        onWheel={event => { if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) event.currentTarget.scrollLeft += event.deltaY; }}>
        {children.map((card, i) => <button type="button" key={card.id} className="detail-art related-trigger"
          aria-label={`放大查看${card.name}`} title={card.name} onClick={() => enlarge(i + 1)}>
          <CardArt card={card} quality={quality} detail />
        </button>)}
      </div>
    </div>}
    {slide !== null && <Lightbox cards={cards} initial={slide} quality={quality} onClose={() => setSlide(null)} />}
  </>;
}
