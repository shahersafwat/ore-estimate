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

const SEED = [
  ['خام 1',0,'فني ج',160,['جودة 1','تداخلات']],
  ['خام 1',0,'عامل أأ',300,[]],
  ['خام 1',1,'مخزن ز',120,['جودة 1']],
  ['خام 2',0,'عامل س',300,['تداخلات']]
];

for(const scheme of ['light','dark']){
  const p=await browser.newPage();
  await p.setViewport({width:412,height:900,deviceScaleFactor:2.625});
  await p.goto(`http://127.0.0.1:${port}/index.html`,{waitUntil:'networkidle0'});
  await p.evaluate(([seed,scheme])=>{
    const rows=[];
    for(const [tname,bidx,w,tons,qs] of seed){
      const t=state.types.find(x=>x.name===tname)||state.types[0];
      let worker=state.workers.find(x=>x.name===w);
      if(!worker){ worker={id:'w-seed-'+state.workers.length,name:w}; state.workers.push(worker); }
      const qualities=[];
      for(const q of qs){
        let item=state.qualities.find(x=>x.name===q);
        if(!item){ item={id:'q-seed-'+state.qualities.length,name:q}; state.qualities.push(item); }
        qualities.push(item.id);
      }
      rows.push({id:'r-seed-'+rows.length,type:t.id,bench:state.benches[bidx].id,worker:worker.id,tons,qualities});
    }
    state={...state,rows,updatedAt:Date.now(),theme:scheme};
    document.documentElement.setAttribute('data-theme',scheme);
    saveState(state); renderAll();
  },[SEED,scheme]);
  await new Promise(r=>setTimeout(r,300));
  // 1) entry form collapsed
  await p.evaluate(()=>document.querySelector('#tab-bench').click());
  await new Promise(r=>setTimeout(r,250));
  const fit = await p.evaluate(()=>({bottom:Math.round(document.getElementById('add-row').getBoundingClientRect().bottom), vh:window.innerHeight,
    pick:Math.round(document.getElementById('bench-pick').getBoundingClientRect().height), type:Math.round(document.getElementById('type-seg').getBoundingClientRect().height),
    qhidden:document.getElementById('quality-input-wrap').hidden}));
  console.log(scheme,'entry fit',JSON.stringify(fit));
  await p.screenshot({path:`/downloads/ore-entry-${scheme}.png`});
  // 2) areas tab expanded
  await p.evaluate(()=>{
    document.querySelector('#tab-benches').click();
    const line=document.querySelector('#benches-view .bench-line');
    if(line) line.click();
  });
  await new Promise(r=>setTimeout(r,300));
  await p.screenshot({path:`/downloads/ore-areas-${scheme}.png`});
  const rowInfo = await p.evaluate(()=>{
    const row=document.querySelector('#benches-view .area-rows .bench-row');
    if(!row) return null;
    const btns=[...row.querySelectorAll('.row-action')];
    return {h:Math.round(row.getBoundingClientRect().height), btns:btns.map(b=>({t:b.textContent.trim(), w:Math.round(b.getBoundingClientRect().width), h:Math.round(b.getBoundingClientRect().height), bg:getComputedStyle(b).backgroundColor, color:getComputedStyle(b).color})),
      name:row.querySelector('.row-worker').getBoundingClientRect().toJSON()};
  });
  console.log(scheme,'row',JSON.stringify(rowInfo));
  await p.close();
}

// 3) light-only extras: bench list open, quality input open, delete confirm
const p=await browser.newPage();
await p.setViewport({width:412,height:900,deviceScaleFactor:2.625});
await p.goto(`http://127.0.0.1:${port}/index.html`,{waitUntil:'networkidle0'});
await p.evaluate(()=>{
  const rows=[]; const t=state.types[0].id, b=state.benches[0].id;
  const mk=(n)=>{let w=state.workers.find(x=>x.name===n); if(!w){w={id:'w-'+n,name:n};state.workers.push(w);} return w.id;};
  rows.push({id:'r1',type:t,bench:b,worker:mk('فني ج'),tons:160,qualities:[]});
  state={...state,rows,updatedAt:Date.now(),theme:'light'};
  document.documentElement.setAttribute('data-theme','light'); saveState(state); renderAll();
});
await new Promise(r=>setTimeout(r,200));
await p.evaluate(()=>document.getElementById('bench-pick').click());
await new Promise(r=>setTimeout(r,250));
await p.screenshot({path:'/downloads/ore-entry-bench-open-light.png'});
await p.evaluate(()=>{ document.getElementById('bench-pick').click(); document.getElementById('quality-add-toggle').click(); });
await new Promise(r=>setTimeout(r,250));
await p.screenshot({path:'/downloads/ore-entry-quality-open-light.png'});
await p.evaluate(()=>{ document.getElementById('quality-add-toggle').click();
  document.querySelector('#tab-benches').click(); document.querySelector('#benches-view .bench-line').click(); });
await new Promise(r=>setTimeout(r,250));
await p.evaluate(()=>document.querySelector('#benches-view [data-del]').click());
await new Promise(r=>setTimeout(r,300));
await p.screenshot({path:'/downloads/ore-delete-sheet-light.png'});
console.log('sheet:', await p.evaluate(()=>document.getElementById('sheet-title').textContent + ' | ' + document.getElementById('sheet-content').textContent.replace(/\s+/g,' ').slice(0,160)));
await p.close();
await browser.close(); server.close();
