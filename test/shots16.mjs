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
await p.evaluateOnNewDocument(()=>{
  window.WorkHours = {appVersion:()=>'1.9.1', deviceInfo:()=>'sdk=34 test-device', read:()=>localStorage.getItem('ore')||'', store:s=>{localStorage.setItem('ore',s);return true;},
    readKey:k=>localStorage.getItem('bk:'+k)||'', storeKey:(k,v)=>{localStorage.setItem('bk:'+k,v);return true;}, removeKey:k=>{localStorage.removeItem('bk:'+k);return true;}};
});
await p.goto(`http://127.0.0.1:${port}/index.html`,{waitUntil:'load'});
await p.evaluate(()=>{ settings(); });
await new Promise(r=>setTimeout(r,400));
await p.evaluate(()=>{ const l=document.getElementById('app-version-line'); if(l) l.scrollIntoView({block:'center'}); });
await new Promise(r=>setTimeout(r,300));
console.log(JSON.stringify(await p.evaluate(()=>({version: (document.getElementById('app-version-line')||{}).textContent}))));
await p.screenshot({path:'/downloads/ore-version-line.png'});
await browser.close(); server.close();
