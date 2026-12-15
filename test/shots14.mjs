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
  const names = ['مشرف ب','فني ج','عامل أ'];
  state = {...state, workers: names.map((name,i)=>({id:'wn'+i,name})), hiddenWorkers:[], rows:[], theme:scheme};
  document.documentElement.setAttribute('data-theme',scheme);
  saveState(state); show('bench');
  const w = document.getElementById('worker'); w.value=''; w.dispatchEvent(new Event('input',{bubbles:true}));
};

const probe = () => {
  const b = document.getElementById('worker-warn');
  const r = b.getBoundingClientRect();
  return {shown: !b.hidden, text: b.textContent.trim(), h: Math.round(r.height), w: Math.round(r.width),
    chip: (b.querySelector('.nw-use')||{}).textContent, value: document.getElementById('worker').value,
    formBottom: Math.round(document.getElementById('add-row').getBoundingClientRect().bottom)};
};

for(const scheme of ['light','dark']){
  for(const [label, value] of [['exact','عامل أ'],['near','عامل أه'],['none','زائر']]){
    const p = await browser.newPage();
    await p.setViewport({width:412,height:900,deviceScaleFactor:2.625});
    await p.goto(`http://127.0.0.1:${port}/index.html`,{waitUntil:'networkidle0'});
    await p.evaluate(seed, scheme);
    await new Promise(r=>setTimeout(r,250));
    await p.$eval('#worker',(e,v)=>{ e.value=v; e.dispatchEvent(new Event('input',{bubbles:true})); }, value);
    await new Promise(r=>setTimeout(r,300));
    console.log(scheme, label, JSON.stringify(await p.evaluate(probe)));
    const card = await p.$('#bench .form-card');
    if(card) await card.screenshot({path:`/downloads/ore-warn-${label}-${scheme}.png`});
    await p.close();
  }
}
/* نوع خام قريب في الإعدادات */
const ps = await browser.newPage();
await ps.setViewport({width:412,height:900,deviceScaleFactor:2.625});
await ps.goto(`http://127.0.0.1:${port}/index.html`,{waitUntil:'networkidle0'});
await ps.evaluate(seed, 'light');
await new Promise(r=>setTimeout(r,200));
await ps.evaluate(()=>{ settings(); });
await new Promise(r=>setTimeout(r,300));
await ps.$eval('#new-type',(e)=>{ e.value='خام 11'; e.dispatchEvent(new Event('input',{bubbles:true})); });
await new Promise(r=>setTimeout(r,250));
console.log('settings', JSON.stringify(await ps.evaluate(()=>({hidden:document.getElementById('warn-type').hidden, text:document.getElementById('warn-type').textContent.trim()}))));
const block = await ps.evaluate(()=>{ const b=document.getElementById('warn-type'); b.scrollIntoView({block:'center'}); return true; });
await new Promise(r=>setTimeout(r,200));
await ps.screenshot({path:'/downloads/ore-warn-settings-light.png'});
await ps.close();
await browser.close(); server.close();
