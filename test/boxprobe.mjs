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
await p.setViewport({width:412,height:900,deviceScaleFactor:2});
await p.goto(`http://127.0.0.1:${port}/index.html`,{waitUntil:'load'});
const info = await p.evaluate(() => {
  const pick = (sel) => {
    const e = document.querySelector(sel);
    if(!e) return null;
    const cs = getComputedStyle(e), r = e.getBoundingClientRect();
    return {sel, h: Math.round(r.height), w: Math.round(r.width), minH: cs.minHeight, pad: cs.padding, radius: cs.borderRadius, border: cs.borderWidth, lh: cs.lineHeight, fs: cs.fontSize, box: cs.boxSizing, display: cs.display};
  };
  return ['#type-seg','.segments','#type-seg span','#bench-pick','#worker','.field','#tons','#quality-add-toggle','#quality-chips .chip','#worker-suggest .worker-chip','#add-row','#tab-bench','#tabs .tabs button','.sort-chip','.row-action'].map(pick).filter(Boolean);
});
console.log(JSON.stringify(info, null, 1));
await browser.close(); server.close();
