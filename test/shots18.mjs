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
  const t = state.types[0].id, b = state.benches[0].id;
  state = {...state, workers:[{id:'wq1',name:'عامل أ'},{id:'wq2',name:'مشرف ب'}], hiddenWorkers:[],
    rows:[{id:'q1', type:t, bench:b, worker:'wq1', tons:90, qualities:[], at:1000}], workerSort:'oldest', theme:scheme};
  state.last.type = t; state.last.bench = b;
  document.documentElement.setAttribute('data-theme', scheme);
  saveState(state); show('bench');
  const w = document.getElementById('worker'); w.value=''; w.dispatchEvent(new Event('input',{bubbles:true}));
  document.getElementById('tons').value='';
};

for(const scheme of ['light','dark']){
  const p=await browser.newPage();
  await p.setViewport({width:412,height:915,isMobile:true,hasTouch:true,deviceScaleFactor:2.625});
  await p.goto(`http://127.0.0.1:${port}/index.html`,{waitUntil:'load'});
  await p.evaluate(seed, scheme);
  await new Promise(r=>setTimeout(r,250));
  await p.click('#worker'); await p.type('#worker','عامل أ',{delay:30});
  await p.click('#tons'); await p.type('#tons','120',{delay:30});
  await new Promise(r=>setTimeout(r,250));
  const before = await p.evaluate(()=>({warn:!document.getElementById('worker-warn').hidden, rows:state.rows.length, tons:state.rows[0].tons}));
  console.log(scheme, 'before', JSON.stringify(before));
  await p.screenshot({path:`/downloads/ore-replace-before-${scheme}.png`});
  await p.click('#worker-warn [data-nw="use"]');
  await new Promise(r=>setTimeout(r,350));
  console.log(scheme, 'sheet', JSON.stringify(await p.evaluate(()=>({title:document.getElementById('sheet-title').textContent.trim(), text:document.getElementById('sheet-content').textContent.replace(/\s+/g,' ').trim()}))));
  await p.screenshot({path:`/downloads/ore-replace-confirm-${scheme}.png`});
  await p.click('#rep-yes');
  await new Promise(r=>setTimeout(r,400));
  const after = await p.evaluate(()=>({rows:state.rows.length, tons:state.rows[0].tons,
    flash:document.getElementById('saved-flash').textContent.trim(), summary:document.getElementById('add-summary').textContent.trim()}));
  console.log(scheme, 'after', JSON.stringify(after));
  await p.screenshot({path:`/downloads/ore-replace-after-${scheme}.png`});
  await p.evaluate(()=>{ show('benches'); });
  await new Promise(r=>setTimeout(r,300));
  const card = await p.$('#benches-view .type-card');
  if(card) await card.screenshot({path:`/downloads/ore-replace-card-${scheme}.png`});
  await p.close();
}
await browser.close(); server.close();
