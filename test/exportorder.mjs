import puppeteer from '/downloads/ore-app/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
const ROOT='/tmp/apk-assets/';
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf'};
const server=createServer(async(req,res)=>{const u=req.url.split('?')[0];const p=ROOT+(u==='/'?'index.html':u.replace(/^\//,''));
 try{const b=await readFile(p);res.writeHead(200,{'Content-Type':types[p.slice(p.lastIndexOf('.'))]||'application/octet-stream'});res.end(b);}catch(e){res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const port=server.address().port;
const browser=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});

const seed = () => {
  const t = state.types[0].id, b1 = state.benches[0].id, b2 = state.benches[1].id;
  const names = ['مشرف ب','فني ج','عامل أ','مساعد و'];
  const workers = names.map((name,i)=>({id:'wr'+i,name}));
  const mk = (i, tons, at, bench, w) => ({id:'ws'+i, type:t, bench, worker:'wr'+w, tons, qualities:[], at});
  state = {...state, workers, hiddenWorkers:[],
    rows:[mk(0,220,1000,b1,0), mk(1,180,3000,b1,1), mk(2,150,2000,b1,2), mk(3,90,4000,b2,3)],
    workerSort:'newest'};
  state.last.type = t; state.last.bench = b1;
  saveState(state); renderAll();
};

const p = await browser.newPage();
await p.setViewport({width:412,height:900,deviceScaleFactor:2});
await p.goto(`http://127.0.0.1:${port}/index.html`,{waitUntil:'networkidle0'});
await p.evaluate(seed);

for(const mode of ['newest','tons']){
  const b64 = await p.evaluate((m) => {
    state = {...state, workerSort:m}; saveState(state); renderAll();
    const wb = buildWorkbook();
    return XLSX.write(wb, {bookType:'xlsx', type:'base64'});
  }, mode);
  await writeFile(`/tmp/ore-export-${mode}.b64`, b64, 'utf8');
  const dump = await p.evaluate(() => {
    const wb = buildWorkbook();
    const out = {};
    for(const name of wb.SheetNames){
      out[name] = XLSX.utils.sheet_to_json(wb.Sheets[name], {header:1, blankrows:false}).slice(0,8).map(r => r.map(c => String(c ?? '')).filter(x=>x!=='').join(' | '));
    }
    return out;
  });
  console.log('==', mode, JSON.stringify(dump[state_types()]));
  function state_types(){ return Object.keys(dump)[0]; }
  console.log('   details', JSON.stringify(dump['التفاصيل']));
  console.log('   totals', JSON.stringify(dump['الإجماليات']));
}
await browser.close(); server.close();
