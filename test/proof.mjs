import puppeteer from '/downloads/ore-app/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const ROOT='/tmp/apk-assets/';
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.txt':'text/plain'};
const server=createServer(async(req,res)=>{const u=req.url.split('?')[0];const p=ROOT+(u==='/'?'index.html':u.replace(/^\//,''));
 try{const b=await readFile(p);res.writeHead(200,{'Content-Type':types[p.slice(p.lastIndexOf('.'))]||'application/octet-stream'});res.end(b);}catch(e){res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
const p=await browser.newPage();
await p.setViewport({width:393,height:900,isMobile:true,hasTouch:true,deviceScaleFactor:3});
await p.evaluateOnNewDocument(()=>{window.WorkHours={read:()=>localStorage.getItem('ore')||'',store:s=>{localStorage.setItem('ore',s);return true;}};});
await p.goto(`http://127.0.0.1:${server.address().port}/index.html`,{waitUntil:'load'});
await p.evaluate(()=>document.fonts.ready);
const numbers = await p.evaluate(()=>{
  const seed=[[0,0,'عامل أأ',30],[0,0,'مقاول ي',100],[0,0,'حارس ه',60],
    [0,1,'فني ج',40],[0,1,'عامل أ',30],[0,1,'مقاول ي',50],[0,1,'فني جد',100],
    [0,2,'حارس ه',400],[0,2,'مقاول ي1',80],[0,2,'فريق ظ',160],[0,2,'فني ج',120],[0,2,'مساعد و',80],[0,2,'مقاول ي2',90],
    [0,3,'فريق ط',60],[0,3,'أمين ح',60],[0,3,'مخزن ز',70],[0,3,'مقاول ي',25],[0,3,'حارس ه',15],
    [1,0,'فني جج',10],[1,0,'مخزن ز',6]];
  const rows=[];
  for(const [t,b,w,tons] of seed){
    let worker=state.workers.find(x=>x.name===w);
    if(!worker){ worker={id:'w-'+state.workers.length,name:w}; state.workers.push(worker); }
    rows.push({id:'r-'+rows.length,type:state.types[t].id,bench:state.benches[b].id,worker:worker.id,tons,qualities:[]});
  }
  state={...state,rows,updatedAt:Date.now()};
  saveState(state); show('totals');
  const perType = state.types.map(t=>({name:t.name, total:typeTotal(t.id), rows:state.rows.filter(r=>r.type===t.id).length}));
  return {grand:grandTotal(), perType, sum:Math.round(perType.reduce((a,x)=>a+x.total,0)*100)/100, rowCount:state.rows.length,
          cards:[...document.querySelectorAll('#totals-view .totals-card')].map(c=>c.textContent.replace(/\s+/g,' ').trim())};
});
console.log(JSON.stringify(numbers,null,1));
await new Promise(r=>setTimeout(r,250));
await p.screenshot({path:'/downloads/ore-totals-proof.png', fullPage:true});
/* تكبير على الأرقام */
const boxes = await p.$$('#totals-view .totals-card');
for(let i=0;i<boxes.length;i++){
  const b=await boxes[i].boundingBox();
  await p.screenshot({path:`/downloads/ore-card-${i}.png`, clip:{x:b.x,y:b.y,width:b.width,height:b.height}});
}
await browser.close(); server.close();
