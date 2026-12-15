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

/* ثلاث صفوف زي الصورة اللي بعتها: ٢٢٠ / ١٨٠ / ١٥٠، والأحدث مش الأكبر كمية */
const seed = (scheme) => {
  const t = state.types[0].id, b = state.benches[0].id;
  const names = ['مشرف ب','فني ج','عامل أ'];
  const workers = names.map((name,i)=>({id:'wr'+i,name}));
  const mk = (i, tons, at) => ({id:'ws'+i, type:t, bench:b, worker:'wr'+i, tons, qualities:[], at});
  state = {...state, workers, hiddenWorkers:[], rows:[mk(0,220,1000), mk(1,180,3000), mk(2,150,2000)], workerSort:'newest', theme:scheme};
  state.last.type = t; state.last.bench = b;
  document.documentElement.setAttribute('data-theme',scheme);
  saveState(state);
  expandedAreas.clear(); expandedAreas.add(t+'|'+b);
  show('benches');
  renderAll();
};

const probe = () => ({
  tab: (()=>{const b=document.getElementById('tab-bench');const r=b.getBoundingClientRect();return {label:b.textContent.trim(),scroll:b.scrollWidth,client:b.clientWidth,w:Math.round(r.width),h:Math.round(r.height),font:getComputedStyle(b).fontSize};})(),
  heading: document.querySelector('#bench .card-heading h2').textContent.trim(),
  hint: document.querySelector('#bench .card-heading p').textContent.trim(),
  chip: (()=>{const c=document.querySelector('#benches-view .sort-chip');const r=c.getBoundingClientRect();
    return {text:c.textContent.trim(), sort:c.dataset.sort, scroll:c.scrollWidth, client:c.clientWidth, w:Math.round(r.width), h:Math.round(r.height),
      gapToCaret: Math.round(Math.abs(r.right - document.querySelector('#benches-view .bl-caret').getBoundingClientRect().left))};})(),
  order: [...document.querySelectorAll('#benches-view .area-rows .bench-row')].map(r=>r.querySelector('.row-worker').textContent.trim() + ' ' + r.querySelector('.row-tons').textContent.trim()),
  nameWrap: [...document.querySelectorAll('#benches-view .area-rows .row-worker')].map(e=>Math.round(e.getBoundingClientRect().height)),
  count: document.querySelector('#benches-view .bl-count').textContent.trim(),
  benchTons: document.querySelector('#benches-view .bl-tons').textContent.trim(),
  cardTons: document.querySelector('#benches-view .type-top strong').textContent.trim(),
  navChips: [...document.querySelectorAll('.tabs button')].map(b=>({t:b.textContent.trim(), w:Math.round(b.getBoundingClientRect().width), clip:b.scrollWidth>b.clientWidth+1}))
});

for(const scheme of ['light','dark']){
  const p = await browser.newPage();
  await p.setViewport({width:412,height:900,deviceScaleFactor:2.625});
  await p.goto(`http://127.0.0.1:${port}/index.html`,{waitUntil:'networkidle0'});
  await p.evaluate(seed, scheme);
  await new Promise(r=>setTimeout(r,350));
  console.log(scheme, 'newest', JSON.stringify(await p.evaluate(probe)));
  await p.screenshot({path:`/downloads/ore-sort-newest-${scheme}.png`});
  await p.screenshot({path:`/downloads/ore-nav-${scheme}.png`, clip:{x:0,y:0,width:412,height:250}});
  const card = await p.$('#benches-view .type-card');
  if(card) await card.screenshot({path:`/downloads/ore-sort-newest-card-${scheme}.png`});
  await p.evaluate(()=>document.querySelector('#benches-view .sort-chip').click());
  await new Promise(r=>setTimeout(r,300));
  console.log(scheme, 'tons', JSON.stringify(await p.evaluate(probe)));
  await p.screenshot({path:`/downloads/ore-sort-tons-${scheme}.png`});
  const card2 = await p.$('#benches-view .type-card');
  if(card2) await card2.screenshot({path:`/downloads/ore-sort-tons-card-${scheme}.png`});
  await p.close();
}
await browser.close(); server.close();
