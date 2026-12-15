import puppeteer from '/downloads/ore-app/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const ROOT='/tmp/apk-assets/';
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.txt':'text/plain'};
const server=createServer(async(req,res)=>{const u=req.url.split('?')[0];const p=ROOT+(u==='/'?'index.html':u.replace(/^\//,''));
 try{const b=await readFile(p);res.writeHead(200,{'Content-Type':types[p.slice(p.lastIndexOf('.'))]||'application/octet-stream'});res.end(b);}catch(e){res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const port=server.address().port;
const browser=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
for(const scheme of ['light','dark']){
  const p=await browser.newPage();
  await p.setViewport({width:412,height:900,deviceScaleFactor:2.625});
  await p.goto(`http://127.0.0.1:${port}/index.html`,{waitUntil:'networkidle0'});
  await p.evaluate((scheme)=>{
    const rows=[]; const t0=state.types[0].id, t1=state.types[1].id, b=state.benches[2].id;
    const mk=(id,name)=>{let w=state.workers.find(x=>x.name===name); if(!w){w={id:'w-'+id,name};state.workers.push(w);} return w.id;};
    rows.push({id:'r1',type:t0,bench:b,worker:mk('a','عامل أأ'),tons:30,qualities:[]});
    rows.push({id:'r2',type:t0,bench:b,worker:mk('b','حارس ه'),tons:1230,qualities:[]});
    rows.push({id:'r3',type:t0,bench:b,worker:mk('c','مساعد و'),tons:310,qualities:[]});
    rows.push({id:'r4',type:t1,bench:b,worker:mk('d','مخزن ز'),tons:16,qualities:[]});
    state={...state,rows,updatedAt:Date.now()};
    saveState(state);
    if(scheme==='dark'){document.documentElement.setAttribute('data-theme','dark'); state.theme='dark'; saveState(state);}
    else {document.documentElement.setAttribute('data-theme','light'); state.theme='light'; saveState(state);}
    renderAll();
    document.querySelector('#tab-totals').click();
  },scheme);
  await new Promise(r=>setTimeout(r,400));
  const info = await p.evaluate(()=>{
    const cards=[...document.querySelectorAll('#totals-view .totals-card')];
    return cards.map(c=>{
      const boxes=[...c.querySelectorAll('.totals>div')];
      const d=(el,sel)=>{const b=el.getBoundingClientRect(),t=el.querySelector(sel).getBoundingClientRect();return Math.round((b.right-t.right)*10)/10;};
      const r=boxes[0].getBoundingClientRect();
      const kb=boxes[0].getBoundingClientRect(), kt=boxes[0].querySelector('.kicker').getBoundingClientRect();
      return {name:d(boxes[0],'.kicker'),label:d(boxes[1],'.kicker'),num:d(boxes[1],'strong'),topGap:Math.round(kt.top-kb.top),botGap:Math.round(kb.bottom-kt.bottom),h:Math.round(r.height),w:Math.round(r.width),
        numBg:getComputedStyle(boxes[1]).backgroundColor, pageBg:getComputedStyle(document.body).backgroundColor, text:boxes[0].querySelector('.kicker').textContent};
    });
  });
  console.log(scheme, JSON.stringify(info));
  await p.screenshot({path:`/downloads/ore-totals-${scheme}.png`,fullPage:false});
  const card=await p.$('#totals-view .totals-card');
  await card.screenshot({path:`/downloads/ore-totals-card-${scheme}.png`});
  await p.close();
}
await browser.close(); server.close();
