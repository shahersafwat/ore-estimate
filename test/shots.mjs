import puppeteer from '/downloads/ore-app/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
const ROOT='/tmp/apk-assets/';
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.txt':'text/plain'};
const server=createServer(async(req,res)=>{const u=req.url.split('?')[0];const p=ROOT+(u==='/'?'index.html':u.replace(/^\//,''));
 try{const b=await readFile(p);res.writeHead(200,{'Content-Type':types[p.slice(p.lastIndexOf('.'))]||'application/octet-stream'});res.end(b);}catch(e){res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});

const SEED = [
  [0,0,'عامل أأ',30,[]],[0,0,'مقاول ي',100,[]],[0,0,'حارس ه',60,[]],
  [0,1,'فني ج',40,[]],[0,1,'عامل أ',30,[]],[0,1,'مقاول ي',50,[]],[0,1,'فني جد',100,[]],
  [0,2,'حارس ه',400,[]],[0,2,'مقاول ي1',80,['جودة 1']],[0,2,'فريق ظ',160,['جودة 1']],
  [0,2,'فني ج',120,['جودة 1','تداخلات']],[0,2,'مساعد و',80,['جودة 1']],[0,2,'مقاول ي2',90,['تداخلات']],
  [0,3,'فريق ط',60,[]],[0,3,'أمين ح',60,[]],[0,3,'مخزن ز',70,[]],[0,3,'مقاول ي',25,[]],[0,3,'حارس ه',15,[]],
  [1,0,'فني جج',10,[]],[1,0,'مخزن ز',6,['جودة 2']]
];
async function seedData(p){
  await p.evaluate((seed)=>{
    const rows=[];
    for(const [t,b,w,tons,qs] of seed){
      const typeId=state.types[t].id, benchId=state.benches[b].id;
      let worker=state.workers.find(x=>x.name===w);
      if(!worker){ worker={id:'w-seed-'+state.workers.length,name:w}; state.workers.push(worker); }
      const qualities=[];
      for(const q of qs){
        let item=state.qualities.find(x=>x.name===q);
        if(!item){ item={id:'q-seed-'+state.qualities.length,name:q}; state.qualities.push(item); }
        qualities.push(item.id);
      }
      rows.push({id:'r-seed-'+rows.length,type:typeId,bench:benchId,worker:worker.id,tons,qualities});
    }
    const now=Date.now();
    state={...state, rows, updatedAt:now, touched:{[state.types[0].id+'|'+state.benches[2].id]:now,[state.types[0].id+'|'+state.benches[0].id]:now-86400000}};
    saveState(state); renderAll();
  }, SEED);
  await new Promise(r=>setTimeout(r,150));
}
async function open(scheme){
  const p=await browser.newPage();
  await p.setViewport({width:393,height:800,isMobile:true,hasTouch:true,deviceScaleFactor:3});
  await p.emulateMediaFeatures([{name:'prefers-color-scheme',value:scheme}]);
  await p.evaluateOnNewDocument(()=>{
    window.WorkHours={read:()=>localStorage.getItem('ore')||'',store:s=>{localStorage.setItem('ore',s);return true;},
      saveExport:(b64,n,m)=>{window.__exp={b64,n,m};return JSON.stringify({name:n,folder:'التنزيلات'});},
      shareSaved:()=>true, shareApkDirect:()=>'ok:direct:1:/x', shareApk:()=>'ok:copy:1',
      readKey:k=>localStorage.getItem('bk:'+k)||'', storeKey:(k,v)=>{localStorage.setItem('bk:'+k,v);return true;},
      removeKey:k=>true, restart:()=>{}, appVersion:()=>'1.6', deviceInfo:()=>'sdk=34'};
  });
  await p.goto(`http://127.0.0.1:${server.address().port}/index.html`,{waitUntil:'load'});
  await p.evaluate(()=>document.fonts.ready);
  return p;
}
async function shot(p,name){ await new Promise(r=>setTimeout(r,220)); await p.screenshot({path:'/downloads/'+name}); console.log('shot', name); }

for(const scheme of ['light','dark']){
  const p=await open(scheme);
  await seedData(p);
  /* تاب التسجيل */
  await p.evaluate(()=>show('bench'));
  await shot(p,`ore-entry-${scheme}.png`);
  /* تاب الميادين: ميدان مفتوح */
  await p.evaluate(()=>{ show('benches'); const key=state.types[0].id+'|'+state.benches[2].id; expandedAreas.add(key); renderBenches(); });
  await shot(p,`ore-areas-${scheme}.png`);
  /* تاب الإجماليات */
  await p.evaluate(()=>show('totals'));
  await shot(p,`ore-totals-${scheme}.png`);
  if(scheme==='light'){
    const b64=await p.evaluate(()=>XLSX.write(buildWorkbook(),{bookType:'xlsx',type:'base64',compression:true}));
    await writeFile('/downloads/ore-export-sample.xlsx', Buffer.from(b64,'base64'));
    await p.evaluate(()=>{ settings(); });
    await shot(p,'ore-settings-light.png');
    await p.evaluate(()=>{ document.getElementById('sheet').scrollTop=99999; });
    await shot(p,'ore-settings-footer-light.png');
    console.log('xlsx written');
  } else {
    await p.evaluate(()=>{ settings(); });
    await shot(p,'ore-settings-dark.png');
  }
  await p.close();
}
await browser.close(); server.close();
console.log('done');
