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

for(const scheme of ['light','dark']){
  const p=await browser.newPage();
  await p.setViewport({width:412,height:915,isMobile:true,hasTouch:true,deviceScaleFactor:2.625});
  await p.goto(`http://127.0.0.1:${port}/index.html`,{waitUntil:'load'});
  await p.evaluate((scheme)=>{
    const names=['عامل أ','مشرف ب','فني ج'];
    state={...state, workers:names.map((n,i)=>({id:'wf'+i,name:n})), hiddenWorkers:[], rows:[], theme:scheme};
    document.documentElement.setAttribute('data-theme',scheme);
    saveState(state); show('bench');
  }, scheme);
  await new Promise(r=>setTimeout(r,300));
  await p.click('#worker'); await p.type('#worker','عامل أ',{delay:30});
  await p.click('#tons'); await p.type('#tons','90',{delay:30});
  await p.click('#add-row');
  await new Promise(r=>setTimeout(r,400));
  const info = await p.evaluate(()=>{
    const f=document.getElementById('saved-flash'), s=document.getElementById('add-summary'), b=document.getElementById('add-row');
    const fr=f.getBoundingClientRect(), br=b.getBoundingClientRect();
    return {flash:f.textContent.trim(), hidden:f.hidden, flashTop:Math.round(fr.top), flashBottom:Math.round(fr.bottom),
      btnBottom:Math.round(br.bottom), summary:s.textContent.trim(), vh:innerHeight, scrollY:Math.round(scrollY)};
  });
  console.log(scheme, JSON.stringify(info));
  await p.screenshot({path:`/downloads/ore-saved-${scheme}.png`});
  const card=await p.$('#bench .form-card');
  if(card) await card.screenshot({path:`/downloads/ore-saved-card-${scheme}.png`});
  await p.close();
}
await browser.close(); server.close();
