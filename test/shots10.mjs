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
const NAMES=['فني ج','عامل س','اسم اختبار طويل جدا جدا للعرض','حارس ه','مساعد و','مخزن ز'];
for(const scheme of ['light','dark']){
  const p=await browser.newPage();
  await p.setViewport({width:412,height:900,deviceScaleFactor:2.625});
  await p.goto(`http://127.0.0.1:${port}/index.html`,{waitUntil:'networkidle0'});
  await p.evaluate(([names,scheme])=>{
    state={...state, workers:names.map((name,i)=>({id:'wv'+i,name})), hiddenWorkers:[], theme:scheme};
    document.documentElement.setAttribute('data-theme',scheme);
    saveState(state); renderAll();
    const w=document.getElementById('worker'); w.value=''; w.focus(); renderWorkerSuggest();
  },[NAMES,scheme]);
  await new Promise(r=>setTimeout(r,300));
  const info = await p.evaluate(()=>{
    const box=document.getElementById('worker-suggest');
    const chips=[...box.querySelectorAll('.worker-chip')];
    return {n:chips.length, more:(box.querySelector('[data-more]')||{}).textContent,
      w:chips.map(c=>Math.round(c.getBoundingClientRect().width)),
      boxW:Math.round(box.getBoundingClientRect().width),
      xVisible:chips.map(c=>{const x=c.querySelector('.wc-x').getBoundingClientRect(); const cr=c.getBoundingClientRect(); return x.right<=cr.right+1 && x.width>0;}),
      nameEllipsis:chips.map(c=>{const n=c.querySelector('.wc-name'); return n.scrollWidth>n.clientWidth+1;}),
      order:[...document.querySelectorAll('#entry-form .field-label, #entry-form legend, #entry-form #add-row')].map(e=>e.textContent.trim()).slice(0,8),
      formBottom:Math.round(document.getElementById('add-row').getBoundingClientRect().bottom), vh:window.innerHeight};
  });
  console.log(scheme, JSON.stringify(info));
  await p.screenshot({path:`/downloads/ore-entry-${scheme}.png`});
  await p.evaluate(()=>document.querySelector('#worker-suggest [data-more]').click());
  await new Promise(r=>setTimeout(r,250));
  await p.screenshot({path:`/downloads/ore-entry-names-more-${scheme}.png`});
  await p.close();
}
// confirm dialog + long name crop
const p=await browser.newPage();
await p.setViewport({width:412,height:900,deviceScaleFactor:2.625});
await p.goto(`http://127.0.0.1:${port}/index.html`,{waitUntil:'networkidle0'});
await p.evaluate((names)=>{
  state={...state, workers:names.map((name,i)=>({id:'wv'+i,name})), hiddenWorkers:[], theme:'light'};
  document.documentElement.setAttribute('data-theme','light'); saveState(state); renderAll();
  const w=document.getElementById('worker'); w.value=''; w.focus(); renderWorkerSuggest();
},NAMES);
await new Promise(r=>setTimeout(r,250));
const box=await p.$('#worker-suggest');
await box.screenshot({path:'/downloads/ore-worker-chips-light.png'});
await p.evaluate(()=>document.querySelector('#worker-suggest .wc-x').click());
await new Promise(r=>setTimeout(r,300));
await p.screenshot({path:'/downloads/ore-name-delete-sheet-light.png'});
await p.close();
await browser.close(); server.close();
