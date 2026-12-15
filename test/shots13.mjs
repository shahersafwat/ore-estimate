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

const seedSingle = (scheme, sort) => {
  const t = state.types[0].id, b1 = state.benches[0].id;
  const names = ['مشرف ب','فني ج','عامل أ'];
  const workers = names.map((name,i)=>({id:'wr'+i,name}));
  const mk = (i, tons, at) => ({id:'ws'+i, type:t, bench:b1, worker:'wr'+i, tons, qualities:[], at});
  state = {...state, workers, hiddenWorkers:[],
    rows:[mk(0,220,1000), mk(1,180,3000), mk(2,150,2000)], workerSort:sort, theme:scheme};
  state.last.type = t; state.last.bench = b1;
  document.documentElement.setAttribute('data-theme',scheme);
  saveState(state); expandedAreas.clear(); show('benches');
};

const seedMulti = (scheme) => {
  const t1 = state.types[0].id, t2 = state.types[1].id, b1 = state.benches[0].id;
  const names = ['مشرف ب','فني ج','عامل أ','مساعد و'];
  const workers = names.map((name,i)=>({id:'wr'+i,name}));
  const mk = (i, tons, at, t) => ({id:'ws'+i, type:t, bench:b1, worker:'wr'+i, tons, qualities:[], at});
  state = {...state, workers, hiddenWorkers:[],
    rows:[mk(0,220,1000,t1), mk(1,180,3000,t1), mk(2,150,2000,t1), mk(3,90,4000,t2)], workerSort:'oldest', theme:scheme};
  state.last.type = t1; state.last.bench = b1;
  document.documentElement.setAttribute('data-theme',scheme);
  saveState(state); expandedAreas.clear(); show('benches');
};

const probe = () => ({
  cards: document.querySelectorAll('#benches-view .type-card').length,
  chip: (()=>{const c=document.querySelector('#benches-view .sort-chip');const r=c.getBoundingClientRect();
    return {text:c.textContent.trim(), sort:c.dataset.sort, w:Math.round(r.width), h:Math.round(r.height), clip:c.scrollWidth>c.clientWidth+1};})(),
  carets: document.querySelectorAll('#benches-view .bl-caret').length,
  statics: document.querySelectorAll('#benches-view .bench-line.is-static').length,
  order: [...document.querySelectorAll('#benches-view .area-rows .bench-row')].map(r=>r.querySelector('.row-worker').textContent.trim()+' '+r.querySelector('.row-tons').textContent.trim()),
  benchTons: (document.querySelector('#benches-view .bl-tons')||{}).textContent,
  cardTons: (document.querySelector('#benches-view .type-top strong')||{}).textContent
});

for(const scheme of ['light','dark']){
  /* الحالات التلاتة للترتيب على نوع واحد (الكارت مفتوح لوحده) */
  for(const sort of ['oldest','tons','newest']){
    const p = await browser.newPage();
    await p.setViewport({width:412,height:900,deviceScaleFactor:2.625});
    await p.goto(`http://127.0.0.1:${port}/index.html`,{waitUntil:'networkidle0'});
    await p.evaluate(seedSingle, scheme, sort);
    await new Promise(r=>setTimeout(r,300));
    console.log(scheme, sort, JSON.stringify(await p.evaluate(probe)));
    const card = await p.$('#benches-view .type-card');
    if(card) await card.screenshot({path:`/downloads/ore-sort-${sort}-${scheme}.png`});
    await p.close();
  }
  /* أكتر من نوع: الطي العادي زي الأول */
  const pm = await browser.newPage();
  await pm.setViewport({width:412,height:900,deviceScaleFactor:2.625});
  await pm.goto(`http://127.0.0.1:${port}/index.html`,{waitUntil:'networkidle0'});
  await pm.evaluate(seedMulti, scheme);
  await new Promise(r=>setTimeout(r,300));
  console.log(scheme, 'multi', JSON.stringify(await pm.evaluate(probe)));
  await pm.screenshot({path:`/downloads/ore-multitype-${scheme}.png`});
  await pm.close();
  /* الخلفية المعتمة للشيت + بعد الضغط برة */
  const ps = await browser.newPage();
  await ps.setViewport({width:412,height:900,deviceScaleFactor:2.625});
  await ps.goto(`http://127.0.0.1:${port}/index.html`,{waitUntil:'networkidle0'});
  await ps.evaluate(seedSingle, scheme, 'oldest');
  await new Promise(r=>setTimeout(r,300));
  await ps.evaluate(()=>{ show('bench'); document.getElementById('bench-pick').click(); });
  await new Promise(r=>setTimeout(r,300));
  const sheetTop = await ps.evaluate(()=>{const d=document.getElementById('sheet');const r=d.getBoundingClientRect();return {open:d.open, top:Math.round(r.top), vh:window.innerHeight};});
  console.log(scheme, 'sheet', JSON.stringify(sheetTop));
  await ps.screenshot({path:`/downloads/ore-sheet-scrim-${scheme}.png`});
  await ps.touchscreen.tap(206, 40);
  await new Promise(r=>setTimeout(r,300));
  console.log(scheme, 'after backdrop', JSON.stringify(await ps.evaluate(()=>({open:document.getElementById('sheet').open, label:document.getElementById('bench-pick-label').textContent.trim()}))));
  await ps.screenshot({path:`/downloads/ore-sheet-closed-${scheme}.png`});
  await ps.close();
}
await browser.close(); server.close();
