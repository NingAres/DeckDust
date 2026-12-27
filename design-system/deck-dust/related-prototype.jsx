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
const variants = {side:'右侧并排', below:'下方横排', gallery:'大图对照'};

function Preview({cards}) {
  const [example,setExample] = useState(initial);
  const [variant,setVariant] = useState(Object.hasOwn(variants,params.get('variant')) ? params.get('variant') : 'side');
  const [host,setHost] = useState(null);
  const [open,setOpen] = useState(true);
  const [main,...related] = examples[example].map(id=>cards.get(id));
  useLayoutEffect(()=>{
    setHost(document.querySelector('.card-details'));
    document.body.dataset.layout = variant;
    history.replaceState(null,'',`?card=${example}&variant=${variant}`);
  },[variant,example,open]);
  const controls = <nav className="demo-controls">
    {Object.entries(variants).map(([key,label])=><button key={key} aria-pressed={key===variant} onClick={()=>setVariant(key)}>{label}</button>)}
    <select aria-label="示例卡牌" value={example} onChange={e=>setExample(e.target.value)}>
      {Object.entries(examples).map(([key,[id,...rest]])=><option key={key} value={key}>{cards.get(id).name} · {rest.length}</option>)}
    </select>
  </nav>;
  if (!open) return <button className="reopen" onClick={()=>setOpen(true)}>打开卡牌详情</button>;
  return <>
    <CardDetails key={example} card={main} preferredQuality="normal" onClose={()=>setOpen(false)}/>
    {host && createPortal(<>
      <section className={`companions ${related.length>4?'many':''}`}>
        <h3>{main.set==='TIME_TRAVEL'?'奇闻套组':'关联卡牌'}<small>{related.length} 张</small></h3>
        <div className="faces" style={{'--columns':Math.min(related.length,related.length===4?2:3)}}>
          {related.map(card=><div key={card.id} className="detail-art" title={card.name}><CardArt card={card} quality="normal" detail/></div>)}
        </div>
      </section>
      {controls}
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
