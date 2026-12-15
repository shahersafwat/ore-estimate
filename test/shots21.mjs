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

const seed = (scheme) => {
  const t = state.types[0].id;
  const b = (state.benches.find(x => x.name === 'ميدان أ') || state.benches[0]).id;
  state = {...state, workers:[{id:'w1',name:'فني ج'},{id:'w3',name:'عامل أ'},{id:'w4',name:'سائق د'}],
    hiddenWorkers:[], theme:scheme,
    rows:[{id:'r1', type:t, bench:b, worker:'w1', tons:180, qualities:[], at:1000},
          {id:'r3', type:t, bench:b, worker:'w3', tons:150, qualities:[], at:3000},
          {id:'r4', type:t, bench:b, worker:'w4', tons:120, qualities:[], at:4000}]};
  state.last.type = t; state.last.bench = b;
  document.documentElement.setAttribute('data-theme', scheme);
  saveState(state); show('bench');
};

for(const scheme of ['light','dark']){
  const p=await browser.newPage();
  await p.setViewport({width:412,height:915,isMobile:true,hasTouch:true,deviceScaleFactor:2.625});
  await p.evaluateOnNewDocument(() => {
    window.__calls = []; window.__sharedUri = null;
    window.WorkHours = {
      read: () => localStorage.getItem('ore') || '',
      store: s => { localStorage.setItem('ore', s); return true; },
      saveExport: (b64,n,m) => { window.__calls.push({n,via:'saveExport'}); return JSON.stringify({name:n,folder:'التنزيلات',uri:'content://com.loader.ore.exports/'+encodeURIComponent(n)}); },
      saveExportReplace: (b64,n,m) => { window.__calls.push({n,via:'saveExportReplace'}); return JSON.stringify({name:n,folder:'التنزيلات',uri:'content://media/external/downloads/'+encodeURIComponent(n)}); },
      shareUri: (uri,n,s) => { window.__sharedUri = {uri,n,s}; return true; },
      shareSaved: n => true,
      shareApkDirect: () => 'ok:direct:1:/data/app/base.apk', shareApk: () => 'ok:copy:1',
      openUrl: () => true, openUrlPkg: () => true, restart: () => true,
      appVersion: () => '1.9.4', deviceInfo: () => 'sdk=34 test-device',
      readKey: () => '', storeKey: () => true, removeKey: () => true
    };
  });
  await p.goto(`http://127.0.0.1:${port}/index.html`,{waitUntil:'load'});
  await p.evaluate(()=>document.fonts.ready);
  await p.evaluate(seed, scheme);
  await new Promise(r=>setTimeout(r,250));
  await p.evaluate(()=>settings());
  await new Promise(r=>setTimeout(r,300));
  await p.evaluate(()=>{ const el=document.getElementById('do-export-sheet'); if(el) el.scrollIntoView({block:'center'}); });
  await new Promise(r=>setTimeout(r,300));
  await p.screenshot({path:`/downloads/ore-export-btn-${scheme}.png`});
  await p.click('#do-export-sheet');
  await new Promise(r=>setTimeout(r,500));
  const one = await p.evaluate(()=>({calls:window.__calls, uri:window.__sharedUri, line:document.getElementById('export-result').textContent.trim(), toast:document.getElementById('toast').textContent.trim()}));
  console.log(scheme,'export1', JSON.stringify(one));
  await p.evaluate(()=>{ const el=document.getElementById('export-result'); if(el) el.scrollIntoView({block:'center'}); });
  await new Promise(r=>setTimeout(r,250));
  await p.screenshot({path:`/downloads/ore-export-done-${scheme}.png`});
  await p.click('#do-export-sheet');
  await new Promise(r=>setTimeout(r,500));
  const two = await p.evaluate(()=>({calls:window.__calls, line:document.getElementById('export-result').textContent.trim(), last:document.getElementById('last-export-line').textContent.trim()}));
  console.log(scheme,'export2', JSON.stringify(two));
  await p.evaluate(()=>{ const el=document.getElementById('export-result'); if(el) el.scrollIntoView({block:'center'}); });
  await new Promise(r=>setTimeout(r,250));
  await p.screenshot({path:`/downloads/ore-export-twice-${scheme}.png`});
  await p.close();
}
await browser.close(); server.close();
