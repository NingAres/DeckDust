import React, { useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createPortal } from 'react-dom';
import CardDetails from '../../src/collection/CardDetails.jsx';
import CardArt from '../../src/packs/PackCardArt.jsx';
import Face from '../../src/collection/CardArt.jsx';
import '../../src/packs/packs.css';
import '../../src/packs/packs-refinements.css';
import '../../src/prototype.css';
import '../../src/collection.css';
import '../../src/ui-skin.css';
import '../../src/motion.css';
import './related-prototype.css';

// Firestone hs-reference-data bbad6dad, selected examples only. No account data.
const examples = {
  sylvanas: [119707,119705,119706],
  rafaam: [119432,119433,119434,119441,119443,119444,119445,119446,119447,119450],
  fire: [41323,42044],
  helya: [97683,101924,101928,101927,78608],
};
const params = new URLSearchParams(location.search);
const initial = Object.hasOwn(examples, params.get('card')) ? params.get('card') : 'sylvanas';
const qualities = ['normal','golden','diamond','signature'];

function Album({items, quality, start, close}) {
  const [index,setIndex]=useState(start);
  const ref=useRef(null);
  const card=items[index];
  useLayoutEffect(()=>{
    const dialog=ref.current;
    const previous=document.activeElement;
    dialog.showModal();
    return ()=>{dialog.close(); previous?.focus({preventScroll:true});};
  },[]);
  useLayoutEffect(()=>{
    ref.current.querySelector('[aria-pressed=true]').scrollIntoView({block:'nearest'});
  },[index]);
  function keys(event) {
    if (event.key==='Escape') {
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) close();
      return;
    }
    const step={ArrowUp:-1,ArrowLeft:-1,ArrowDown:1,ArrowRight:1}[event.key];
    if (!step) return;
    event.preventDefault();
    const next=Math.max(0,Math.min(items.length-1,index+step));
    setIndex(next);
    ref.current.querySelectorAll('.album-strip button')[next].focus({preventScroll:true});
  }
  return createPortal(<dialog className="pack-card-lightbox album" ref={ref} aria-label="卡牌大图"
    onKeyDown={keys} onCancel={e=>{e.preventDefault();close();}}
    onClick={e=>{if(e.target===ref.current)close();}}>
    <button className="lightbox-close" aria-label="关闭大图" onClick={close}>×</button>
    <div className="lightbox-art" key={card.id}><Face card={card} quality={quality} detail/></div>
    <p aria-live="polite">{card.name}<span>{index+1} / {items.length}</span></p>
    <nav className="album-strip" aria-label="主卡和衍生卡">
      {items.map((item,i)=><button type="button" key={item.id} title={item.name}
        aria-label={item.name} aria-pressed={i===index} onClick={()=>setIndex(i)}>
        <Face card={item} quality={quality}/>
      </button>)}
    </nav>
  </dialog>,document.body);
}

function Preview({cards}) {
  const [example,setExample] = useState(initial);
  const [host,setHost] = useState(null);
  const [quality,setQuality] = useState('normal');
  const [show,setShow] = useState(false);
  const [open,setOpen] = useState(true);
  const [album,setAlbum] = useState(null);
  const [main,...related] = examples[example].map(id=>cards.get(id));
  useLayoutEffect(()=>{
    const details = document.querySelector('.card-details');
    setHost(details);
    setShow(false);
    if (!details) return;
    history.replaceState(null,'',`?card=${example}`);
    const art = details.querySelector('.detail-art-column');
    const readQuality = () => setQuality(qualities.find(q=>details.querySelector(`.quality-choice.${q}[aria-pressed=true]`)) || 'normal');
    readQuality();
    const observer = new MutationObserver(readQuality);
    observer.observe(details.querySelector('.quality-options'),{subtree:true,attributes:true,attributeFilter:['aria-pressed']});
    let timer;
    const reveal = () => {clearTimeout(timer); setShow(true);};
    const hide = () => {clearTimeout(timer); timer=setTimeout(()=>setShow(false),160);};
    const move = e => e.target.closest('.detail-art-column,.companions') ? reveal() : hide();
    // Limit the album to this isolated preview; the production viewer stays unchanged.
    const enlarge = e => {
      if (e.type==='keydown' && !['Enter',' '].includes(e.key)) return;
      const target=e.target.closest('.pack-clickable-art');
      if (!target) return;
      e.preventDefault();
      e.stopPropagation();
      setAlbum(Number(target.closest('[data-slide]')?.dataset.slide || 0));
    };
    details.addEventListener('click',enlarge,true);
    details.addEventListener('keydown',enlarge,true);
    art.addEventListener('pointerenter',reveal);
    details.addEventListener('pointerover',move);
    details.addEventListener('pointerleave',hide);
    details.addEventListener('focusin',move);
    return ()=>{
      clearTimeout(timer);
      observer.disconnect();
      details.removeEventListener('click',enlarge,true);
      details.removeEventListener('keydown',enlarge,true);
      art.removeEventListener('pointerenter',reveal);
      details.removeEventListener('pointerover',move);
      details.removeEventListener('pointerleave',hide);
      details.removeEventListener('focusin',move);
    };
  },[example,open]);
  useLayoutEffect(()=>{
    if (!host) return;
    const dialog=host.closest('dialog');
    function fit(){
      const scale=Math.min(1,(innerWidth-20)/850,innerHeight*.61/690);
      dialog.style.zoom=scale;
      const height=dialog.offsetHeight*scale;
      const faceHeight=Math.min(230,innerHeight-height-24,innerHeight*.27);
      dialog.style.marginTop=`${Math.max(6,(innerHeight-height-faceHeight-8)/2)/scale}px`;
      dialog.style.setProperty('--tray-top',`${parseFloat(dialog.style.marginTop)+dialog.offsetHeight-34}px`);
      dialog.style.setProperty('--face-height',`${faceHeight/scale}px`);
      dialog.style.setProperty('--screen-width',`${innerWidth/scale}px`);
      const art=host.querySelector('.detail-art-column');
      const center=dialog.offsetLeft+dialog.clientLeft+art.offsetLeft+art.offsetWidth/2;
      dialog.style.setProperty('--main-center',`${center}px`);
    }
    fit();
    const observer=new ResizeObserver(fit);
    observer.observe(dialog);
    window.addEventListener('resize',fit);
    return ()=>{observer.disconnect();window.removeEventListener('resize',fit);};
  },[host]);
  const controls = <select className="demo-select" aria-label="示例卡牌" value={example} onChange={e=>setExample(e.target.value)}>
      {Object.entries(examples).map(([key,[id,...rest]])=><option key={key} value={key}>{cards.get(id).name} · {rest.length}</option>)}
    </select>;
  if (!open) return <button className="reopen" onClick={()=>setOpen(true)}>打开卡牌详情</button>;
  return <>
    <CardDetails key={example} card={main} preferredQuality={params.get('quality') || 'normal'} onClose={()=>setOpen(false)}/>
    {host && createPortal(<>
      {show && album===null && <section className={`companions ${related.length>4?'many':''}`} aria-label="关联卡牌">
        <div className="faces" style={{'--count':related.length}} onWheel={e=>{if (Math.abs(e.deltaY)>Math.abs(e.deltaX)) e.currentTarget.scrollLeft+=e.deltaY;}}>
          {related.map((card,i)=><div key={card.id+quality} data-slide={i+1} className="detail-art" title={card.name}><CardArt card={card} quality={quality} detail/></div>)}
        </div>
      </section>}
      {createPortal(controls,host.parentElement.querySelector('.modal-head'))}
    </>,host)}
    {album!==null && <Album items={[main,...related]} quality={quality} start={album} close={()=>setAlbum(null)}/>}
  </>;
}

const root = createRoot(document.getElementById('root'));
Promise.all(['/api/catalog',`/api/cards/lookup?ids=${Object.values(examples).flat().join(',')}`]
  .map(url=>fetch(url).then(r=>r.json()))).then(([catalog,lookup])=>{
  const cards = new Map([...lookup.cards,...catalog.cards].map(c=>[c.dbfId,c]));
  for (const [id] of Object.values(examples)) {
    const c = cards.get(id);
    c.counts=[1,0,0,0,0];
    c.text=c.text.split('@')[0];
  }
  root.render(<Preview cards={cards}/>);
}).catch(()=>root.render('请先启动 Deck Dust 本地服务。'));
