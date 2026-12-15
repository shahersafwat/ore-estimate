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

/* نسخة من حالته: ميدان أ فيه ٥ تسجيلات، منهم سائق د مرتين (٩٠ و ٨٠) */
const seed = (scheme) => {
  const t = state.types[0].id;
  const b = (state.benches.find(x => x.name === 'ميدان أ') || state.benches[0]).id;
  state = {...state,
    workers:[{id:'w1',name:'فني ج'},{id:'w2',name:'مشرف ب'},{id:'w3',name:'عامل أ'},{id:'w4',name:'سائق د'}],
    hiddenWorkers:[], workerSort:'oldest', theme:scheme,
    rows:[
      {id:'r1', type:t, bench:b, worker:'w1', tons:180, qualities:[], at:1000},
      {id:'r2', type:t, bench:b, worker:'w2', tons:220, qualities:[], at:2000},
      {id:'r3', type:t, bench:b, worker:'w3', tons:150, qualities:[], at:3000},
      {id:'r4', type:t, bench:b, worker:'w4', tons:90, qualities:[], at:4000},
      {id:'r5', type:t, bench:b, worker:'w4', tons:80, qualities:[], at:5000}]};
  state.last.type = t; state.last.bench = b;
  document.documentElement.setAttribute('data-theme', scheme);
  saveState(state); show('benches');
  const w = document.getElementById('worker'); w.value=''; w.dispatchEvent(new Event('input',{bubbles:true}));
  document.getElementById('tons').value='';
};

for(const scheme of ['light','dark']){
  const p=await browser.newPage();
  await p.setViewport({width:412,height:915,isMobile:true,hasTouch:true,deviceScaleFactor:2.625});
  await p.goto(`http://127.0.0.1:${port}/index.html`,{waitUntil:'load'});
  await p.evaluate(seed, scheme);
  await new Promise(r=>setTimeout(r,300));
  const card = await p.$('#benches-view .type-card');
  if(card) await card.screenshot({path:`/downloads/ore-dup-card-${scheme}.png`});
  console.log(scheme,'card', JSON.stringify(await p.evaluate(()=>({
    total:(document.querySelector('#benches-view .type-card strong')||{}).textContent,
    dup:(document.querySelector('#benches-view .dup-line')||{}).textContent.replace(/\s+/g,' ').trim(),
    rows:state.rows.length}))));

  /* يكتب الاسم بس، من غير كمية: لازم يظهر شريط الاستبدال بالكمية القديمة */
  await p.evaluate(()=>{ show('bench'); window.scrollTo(0,0); });
  await new Promise(r=>setTimeout(r,250));
  await p.click('#worker'); await p.type('#worker','سائق د',{delay:40});
  await new Promise(r=>setTimeout(r,300));
  console.log(scheme,'armed', JSON.stringify(await p.evaluate(()=>({
    sheet:document.getElementById('sheet').open,
    bar:document.getElementById('replace-bar').textContent.replace(/\s+/g,' ').trim()}))));
  await p.screenshot({path:`/downloads/ore-replace-armed-${scheme}.png`});

  await p.click('#worker-warn [data-nw="use"]');
  await new Promise(r=>setTimeout(r,300));
  /* من غير كمية مفيش شيت، بيكتب الكمية ويكمل */
  await p.click('#tons'); await p.type('#tons','120',{delay:40});
  await new Promise(r=>setTimeout(r,250));
  await p.screenshot({path:`/downloads/ore-replace-armed2-${scheme}.png`});
  await p.click('#add-row');
  await new Promise(r=>setTimeout(r,350));
  const sheet = await p.evaluate(()=>({
    open:document.getElementById('sheet').open,
    title:document.getElementById('sheet-title').textContent.trim(),
    text:document.getElementById('sheet-content').textContent.replace(/\s+/g,' ').trim()}));
  console.log(scheme,'sheet', JSON.stringify(sheet));
  if(sheet.open) await p.screenshot({path:`/downloads/ore-replace-multi-${scheme}.png`});
  await p.click('#rep-merge');
  await new Promise(r=>setTimeout(r,450));
  const after = await p.evaluate(()=>({rows:state.rows.length, oid:state.rows.filter(r=>r.worker==='w4').map(r=>r.tons),
    total:benchTotal(state.last.type,state.last.bench),
    summary:document.getElementById('add-summary').textContent.trim(),
    flash:!document.getElementById('saved-flash').hidden}));
  console.log(scheme,'after', JSON.stringify(after));
  await p.screenshot({path:`/downloads/ore-replace-done-${scheme}.png`});
  await p.evaluate(()=>{ show('benches'); });
  await new Promise(r=>setTimeout(r,300));
  const card2 = await p.$('#benches-view .type-card');
  if(card2) await card2.screenshot({path:`/downloads/ore-replace-card-${scheme}.png`});

  /* شيت السؤال لما يحفظ من غير ما يدوس استبدال */
  await p.evaluate(()=>{ show('bench'); });
  await new Promise(r=>setTimeout(r,200));
  await p.click('#worker'); await p.type('#worker','سائق د',{delay:30});
  await p.click('#tons'); await p.type('#tons','130',{delay:30});
  await p.click('#add-row');
  await new Promise(r=>setTimeout(r,350));
  console.log(scheme,'guard', JSON.stringify(await p.evaluate(()=>({
    open:document.getElementById('sheet').open,
    title:document.getElementById('sheet-title').textContent.trim(),
    text:document.getElementById('sheet-content').textContent.replace(/\s+/g,' ').trim()}))));
  await p.screenshot({path:`/downloads/ore-save-guard-${scheme}.png`});
  await p.close();
}
await browser.close(); server.close();
