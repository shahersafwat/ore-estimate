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

const seed = (scheme) => {
  const t = state.types[0].id, b1 = state.benches[0].id, b2 = state.benches[1].id;
  const names = ['مشرف ب','فني ج','عامل أ'];
  const workers = names.map((name,i)=>({id:'wr'+i,name}));
  const mk = (i, tons, at, bench) => ({id:'ws'+i, type:t, bench, worker:'wr'+i, tons, qualities:[], at});
  state = {...state, workers, hiddenWorkers:[],
    rows:[mk(0,220,1000,b1), mk(1,180,3000,b1), mk(2,150,2000,b1), mk(3,90,4000,b2)],
    workerSort:'newest', theme:scheme};
  state.last.type = t; state.last.bench = b1;
  document.documentElement.setAttribute('data-theme',scheme);
  saveState(state);
  expandedAreas.clear(); expandedAreas.add(t+'|'+b1);
  renderAll();
};

for(const scheme of ['light','dark']){
  const p = await browser.newPage();
  await p.setViewport({width:412,height:900,deviceScaleFactor:2.625});
  await p.goto(`http://127.0.0.1:${port}/index.html`,{waitUntil:'networkidle0'});
  await p.evaluate(seed, scheme);
  await new Promise(r=>setTimeout(r,300));
  /* (أ) كارت التسجيل الجديد: العنوان + السطر التوضيحي */
  await p.evaluate(()=>{ show('bench'); });
  await new Promise(r=>setTimeout(r,250));
  const head = await p.$('#bench .card');
  if(head) await head.screenshot({path:`/downloads/ore-entry-head-${scheme}.png`});
  /* (ب) كارت فيه ميدانين: واحد مفتوح وواحد مقفول، والشيب على الاتنين */
  await p.evaluate(()=>{ show('benches'); });
  await new Promise(r=>setTimeout(r,250));
  const card = await p.$('#benches-view .type-card');
  if(card) await card.screenshot({path:`/downloads/ore-sort-twoareas-${scheme}.png`});
  const info = await p.evaluate(() => ({
    heads: [...document.querySelectorAll('#benches-view .bench-head')].map(h=>({
      name: h.querySelector('.bl-name').textContent.trim(),
      expanded: h.querySelector('.bench-line').getAttribute('aria-expanded'),
      chip: h.querySelector('.sort-chip').textContent.trim(),
      chipClip: h.querySelector('.sort-chip').scrollWidth > h.querySelector('.sort-chip').clientWidth + 1,
      nameLines: Math.round(h.querySelector('.bl-name').getBoundingClientRect().height)
    })),
    rows: document.querySelectorAll('#benches-view .bench-row').length
  }));
  console.log(scheme, JSON.stringify(info));
  await p.close();
}
await browser.close(); server.close();
