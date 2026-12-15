import puppeteer from '/downloads/ore-app/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const ROOT='/tmp/apk-assets/';
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf'};
const server=createServer(async(req,res)=>{const u=req.url.split('?')[0];const p=ROOT+(u==='/'?'index.html':u.replace(/^\//,''));
 try{const b=await readFile(p);res.writeHead(200,{'Content-Type':types[p.slice(p.lastIndexOf('.'))]||'application/octet-stream'});res.end(b);}catch(e){res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const port=server.address().port;
const browser=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});

const seed = (scheme, twoTypes) => {
  const t1 = state.types[0].id, t2 = state.types[1].id, b1 = state.benches[0].id, b2 = state.benches[1].id;
  const names = ['مشرف ب','فني ج','عامل أ','اسم اختبار طويل للعرض'];
  const workers = names.map((name,i)=>({id:'wr'+i,name}));
  const q = state.qualities.slice(0,2).map(x=>x.id);
  const rows = [
    {id:'s1', type:t1, bench:b1, worker:'wr0', tons:220, qualities:[q[0]], at:1000},
    {id:'s2', type:t1, bench:b1, worker:'wr1', tons:180, qualities:[q[0],q[1]], at:3000},
    {id:'s3', type:t1, bench:b1, worker:'wr2', tons:150, qualities:[], at:2000},
    {id:'s4', type:t1, bench:b2, worker:'wr3', tons:95, qualities:[q[1]], at:4000}
  ];
  if(twoTypes) rows.push({id:'s5', type:t2, bench:b1, worker:'wr2', tons:70, qualities:[], at:5000});
  state = {...state, workers, hiddenWorkers:[], rows, workerSort:'oldest', theme:scheme};
  state.last.type = t1; state.last.bench = b1;
  document.documentElement.setAttribute('data-theme',scheme);
  saveState(state); show('benches');
};

const probe = () => {
  const box = (sel) => { const e = document.querySelector(sel); if(!e) return null; const cs = getComputedStyle(e), r = e.getBoundingClientRect();
    return {h: Math.round(r.height), r: cs.borderRadius, pad: cs.padding, border: cs.borderWidth}; };
  const rows = [...document.querySelectorAll('#benches-view .area-rows .bench-row')].map(r => {
    const name = r.querySelector('.row-worker'), tons = r.querySelector('.row-tons'), q = r.querySelector('.row-q');
    const nr = name.getBoundingClientRect(), tr = tons.getBoundingClientRect(), qr = q ? q.getBoundingClientRect() : null;
    return {name: name.textContent.trim(), nameRight: Math.round(nr.right), tonsRight: Math.round(tr.right), tonsLeft: Math.round(tr.left),
      qUnderName: qr ? (qr.top >= nr.bottom - 1 && Math.abs(qr.right - nr.right) <= 1) : null, qText: q ? q.textContent.trim() : '',
      rowH: Math.round(r.getBoundingClientRect().height), nameLines: Math.round(nr.height / parseFloat(getComputedStyle(name).lineHeight))};
  });
  return {
    carets: document.querySelectorAll('#benches-view .bl-caret').length,
    toggles: document.querySelectorAll('#benches-view [data-toggle]').length,
    cards: document.querySelectorAll('#benches-view .type-card').length,
    rows, chips: [...document.querySelectorAll('#benches-view .type-top .sort-chip')].map(e=>e.textContent.trim()),
    topLine: (()=>{const t=document.querySelector('#benches-view .type-top'); const h=t.querySelector('h2'), s=t.querySelector('strong'), c=t.querySelector('.sort-chip');
      const mid=e=>{const r=e.getBoundingClientRect(); return Math.round(r.top + r.height/2);};
      const hs=[h,s,c].map(mid);
      return {sameLine: Math.max(...hs)-Math.min(...hs) <= 2, h: Math.round(t.getBoundingClientRect().height), name: h.textContent.trim(), total: s.textContent.trim(), chip: c.textContent.trim()};})(),
    boxes: {field: box('.field'), pick: box('#bench-pick'), seg: box('#type-seg'), segSpan: box('#type-seg span'), save: box('#add-row'),
      chip: box('#quality-chips .chip'), addchip: box('#quality-add-toggle'), action: box('.row-action'), sortchip: box('#benches-view .sort-chip'), card: box('#benches-view .type-card')}
  };
};

for(const scheme of ['light','dark']){
  for(const two of [false,true]){
    const p = await browser.newPage();
    await p.setViewport({width:412,height:900,deviceScaleFactor:2.625});
    await p.goto(`http://127.0.0.1:${port}/index.html`,{waitUntil:'networkidle0'});
    await p.evaluate(seed, scheme, two);
    await new Promise(r=>setTimeout(r,350));
    const info = await p.evaluate(probe);
    console.log(scheme, two?'2types':'1type', JSON.stringify({carets:info.carets, toggles:info.toggles, cards:info.cards, chips:info.chips, topLine:info.topLine}));
    console.log('   rows', JSON.stringify(info.rows));
    if(!two){
      const b = await p.evaluate(() => {
        show('bench');
        const box = (sel) => { const e = document.querySelector(sel); if(!e) return null; const cs = getComputedStyle(e), r = e.getBoundingClientRect();
          return {h: Math.round(r.height), r: cs.borderRadius, pad: cs.padding, border: cs.borderWidth}; };
        return {field: box('.field'), pick: box('#bench-pick'), seg: box('#type-seg'), segSpan: box('#type-seg span'), save: box('#add-row'),
          chip: box('#quality-chips .chip'), addchip: box('#quality-add-toggle'), tab: box('#tab-bench'), tabTrack: box('.tabs')};
      });
      console.log('   boxes', JSON.stringify(b));
      await new Promise(r=>setTimeout(r,200));
      await p.evaluate(()=>{ show('benches'); });
      await new Promise(r=>setTimeout(r,200));
    }
    await p.screenshot({path:`/downloads/ore-nofold-${two?'2types':'1type'}-${scheme}.png`});
    const card = await p.$('#benches-view .type-card');
    if(card) await card.screenshot({path:`/downloads/ore-card-${two?'2types':'1type'}-${scheme}.png`});
    await p.close();
  }
}
/* الصناديق جنب بعض في الفورم */
const pf = await browser.newPage();
await pf.setViewport({width:412,height:900,deviceScaleFactor:2.625});
await pf.goto(`http://127.0.0.1:${port}/index.html`,{waitUntil:'networkidle0'});
await pf.evaluate(seed,'light',false);
await pf.evaluate(()=>{ show('bench'); const w=document.getElementById('worker'); w.value=''; w.focus(); renderWorkerSuggest(); });
await new Promise(r=>setTimeout(r,300));
const form = await pf.$('#bench .form-card');
if(form) await form.screenshot({path:'/downloads/ore-boxes-light.png'});
await pf.close();
await browser.close(); server.close();
