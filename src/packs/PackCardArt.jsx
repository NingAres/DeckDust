import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import CardArt from '../collection/CardArt.jsx';

export function Lightbox({ cards, initial = 0, quality, onClose }) {
  const ref = useRef(null);
  const [index, setIndex] = useState(initial);
  const card = cards[index];
  const album = cards.length > 1;
  useLayoutEffect(() => {
    const previous = document.activeElement;
    const dialog = ref.current;
    dialog.showModal();
    // Firestone's largest published renders are 512px wide. Limit physical
    // upscaling on high-DPI screens while keeping the card readable.
    const size = () => dialog.style.setProperty('--face-limit', `${Math.min(690, Math.max(480, 800 / window.devicePixelRatio))}px`);
    size();
    window.addEventListener('resize', size);
    return () => {
      window.removeEventListener('resize', size);
      dialog.close();
      previous?.focus?.({ preventScroll: true });
    };
  }, []);
  useLayoutEffect(() => {
    ref.current.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' });
  }, [index]);
  function navigate(event) {
    if (event.key === 'Escape') {
      event.preventDefault(); event.stopPropagation();
      if (!event.repeat) onClose();
      return;
    }
    const step = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[event.key];
    if (!album || !step) return;
    event.preventDefault(); event.stopPropagation();
    const next = Math.max(0, Math.min(cards.length - 1, index + step));
    setIndex(next);
    ref.current.querySelectorAll('.album-strip button')[next].focus({ preventScroll: true });
  }
  return createPortal(<dialog ref={ref} className={`pack-card-lightbox${album ? ' album' : ''}`} aria-label={`${card.name}放大卡面`} onKeyDown={navigate} onCancel={event => { event.preventDefault(); event.stopPropagation(); onClose(); }} onClick={event => { event.stopPropagation(); if (event.target === ref.current) onClose(); }}>
    <button className="lightbox-close" aria-label="关闭放大卡面" onClick={onClose}>×</button>
    <div className="lightbox-art" key={card.id}><CardArt card={card} quality={quality} detail /></div>
    <p aria-live="polite">{card.name}{album && <span>{index + 1} / {cards.length}</span>}</p>
    {album && <nav className="album-strip" aria-label="主卡和衍生卡">
      {cards.map((item, i) => <button type="button" key={item.id} title={item.name} aria-label={item.name}
        aria-pressed={i === index} onClick={() => setIndex(i)}>
        <CardArt card={item} quality={quality} />
      </button>)}
    </nav>}
  </dialog>, document.body);
}
export default function PackCardArt({ card, quality, detail = false }) {
  const [open, setOpen] = useState(false);
  return <><div className="pack-clickable-art" role="button" tabIndex={0} aria-label={`放大查看${card.name}`} onClick={event => { event.stopPropagation(); setOpen(true); }} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); event.stopPropagation(); setOpen(true); } }}><CardArt card={card} quality={quality} detail={detail} /></div>{open ? <Lightbox cards={[card]} quality={quality} onClose={() => setOpen(false)} /> : null}</>;
}

