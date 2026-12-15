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
const p=await browser.newPage();
await p.setViewport({width:412,height:915,isMobile:true,hasTouch:true,deviceScaleFactor:2.625});
await p.goto(`http://127.0.0.1:${port}/index.html`,{waitUntil:'load'});
await p.evaluate(()=>{
  const names=['عامل أ','مشرف ب','فني ج','اسم اختبار طويل للعرض'];
  state={...state, workers:names.map((n,i)=>({id:'w'+i,name:n})), hiddenWorkers:[], rows:[], workerSort:'oldest'};
  saveState(state); show('bench');
});
await new Promise(r=>setTimeout(r,300));

const warn = () => p.evaluate(() => {
  const b = document.getElementById('worker-warn');
  const btns = [...b.querySelectorAll('button')].map(e => {
    const r = e.getBoundingClientRect();
    const cx = r.left + r.width/2, cy = r.top + r.height/2;
    const top = document.elementFromPoint(cx, cy);
    return {t: e.textContent.trim(), w: Math.round(r.width), h: Math.round(r.height), inView: r.top >= 0 && r.bottom <= innerHeight, hit: top === e || e.contains(top)};
  });
  return {shown: !b.hidden, text: b.textContent.trim(), h: Math.round(b.getBoundingClientRect().height), btns};
});

/* كتابة حقيقية بالكيبورد مش بس set value */
const typeInto = async (sel, text) => {
  await p.click(sel, {clickCount: 3});
  await p.evaluate(s => { document.querySelector(s).value = ''; }, sel);
  await p.type(sel, text, {delay: 40});
  await new Promise(r=>setTimeout(r,220));
};

for(const [label, text] of [
  ['exact عامل أ','عامل أ'],
  ['exact مشرف ب','مشرف ب'],
  ['hamza/space','فني ج'],
  ['taa marbouta','مشرف به'],
  ['yaa/alef maqsura','على وشريف'],
  ['near عامل أ','عامل أه'],
  ['long near','اسم اختبار طويل للعرض'],
  ['far','زائر']
]){
  await typeInto('#worker', text);
  const w = await warn();
  console.log(label.padEnd(18), JSON.stringify(w));
}
/* في شيت التعديل */
await p.evaluate(()=>{ show('benches'); const k=state.types[0].id+'|'+state.benches[0].id; expandedAreas.add(k);
  state={...state, rows:[{id:'r1',type:state.types[0].id,bench:state.benches[0].id,worker:'w0',tons:20,qualities:[],at:1}]}; saveState(state); renderBenches(); });
await new Promise(r=>setTimeout(r,300));
await p.evaluate(()=>document.querySelector('#benches-view [data-edit]').click());
await new Promise(r=>setTimeout(r,300));
await p.evaluate(()=>{ const e=document.getElementById('edit-worker'); e.focus(); e.value=''; });
await p.type('#edit-worker','عامل أه',{delay:40});
await new Promise(r=>setTimeout(r,250));
console.log('edit sheet        ', JSON.stringify(await p.evaluate(()=>{
  const b=document.getElementById('edit-worker-warn');
  return {shown:!b.hidden, text:b.textContent.trim(), btns:[...b.querySelectorAll('button')].map(e=>e.textContent.trim())};
})));
await p.evaluate(()=>closeSheet());
/* في الإعدادات */
await p.evaluate(()=>settings());
await new Promise(r=>setTimeout(r,350));
await p.type('#new-type','خام 11',{delay:40});
await new Promise(r=>setTimeout(r,250));
console.log('settings type     ', JSON.stringify(await p.evaluate(()=>{
  const b=document.getElementById('warn-type');
  return {shown:!b.hidden, text:b.textContent.trim(), btns:[...b.querySelectorAll('button')].map(e=>e.textContent.trim())};
})));
await browser.close(); server.close();
