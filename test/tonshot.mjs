import puppeteer from '/downloads/ore-app/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const ROOT='/tmp/apk-assets/';
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.txt':'text/plain'};
const server=createServer(async(req,res)=>{const u=req.url.split('?')[0];const p=ROOT+(u==='/'?'index.html':u.replace(/^\//,''));
 try{const b=await readFile(p);res.writeHead(200,{'Content-Type':types[p.slice(p.lastIndexOf('.'))]||'application/octet-stream'});res.end(b);}catch(e){res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
for(const scheme of ['light','dark']){
  const p=await browser.newPage();
  await p.setViewport({width:393,height:800,isMobile:true,hasTouch:true,deviceScaleFactor:3});
  await p.emulateMediaFeatures([{name:'prefers-color-scheme',value:scheme}]);
  await p.evaluateOnNewDocument(()=>{window.WorkHours={read:()=>'',store:()=>true,readKey:()=>'',storeKey:()=>true};});
  await p.goto(`http://127.0.0.1:${server.address().port}/index.html`,{waitUntil:'load'});
  await p.evaluate(()=>document.fonts.ready);
  await p.evaluate(()=>{ document.getElementById('tons').scrollIntoView({block:'center'}); });
  await new Promise(r=>setTimeout(r,200));
  const el=await p.$('.tons-field');
  await el.screenshot({path:`/downloads/ore-tons-${scheme}.png`});
  console.log('shot',scheme, await p.$eval('#tons',e=>e.placeholder));
  await p.close();
}
await browser.close(); server.close();
