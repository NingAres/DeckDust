import React, { useLayoutEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createPortal } from 'react-dom';
import CardDetails from '../../src/collection/CardDetails.jsx';
import CardArt from '../../src/packs/PackCardArt.jsx';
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

function Preview({cards}) {
  const [example,setExample] = useState(initial);
  const [host,setHost] = useState(null);
  const [quality,setQuality] = useState('normal');
  const [show,setShow] = useState(false);
  const [open,setOpen] = useState(true);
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
    art.addEventListener('pointerenter',reveal);
    details.addEventListener('pointerover',move);
    details.addEventListener('pointerleave',hide);
    details.addEventListener('focusin',move);
    return ()=>{
      clearTimeout(timer);
      observer.disconnect();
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
      {show && <section className={`companions ${related.length>4?'many':''}`} aria-label="关联卡牌">
        <div className="faces" style={{'--count':related.length}} onWheel={e=>{if (Math.abs(e.deltaY)>Math.abs(e.deltaX)) e.currentTarget.scrollLeft+=e.deltaY;}}>
          {related.map(card=><div key={card.id+quality} className="detail-art" title={card.name}><CardArt card={card} quality={quality} detail/></div>)}
        </div>
      </section>}
      {createPortal(controls,host.parentElement.querySelector('.modal-head'))}
    </>,host)}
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
