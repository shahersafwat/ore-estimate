import puppeteer from '/downloads/ore-app/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
const browser=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
const p=await browser.newPage();
await p.setViewport({width:1240,height:1200,deviceScaleFactor:2});
await p.goto('file:///tmp/xl2/ore-export-sample.html',{waitUntil:'load'});
await p.addStyleTag({content:`
body{background:#fff;margin:0;padding:16px;font-family:"Noto Sans Arabic","DejaVu Sans",sans-serif}
table{border-collapse:collapse}
td{border:1px solid #e6e6e6;padding:3px 8px;font-size:13px;white-space:nowrap}
h1{font-size:15px;margin:0 0 8px;font-weight:700}
hr,p{display:none}
`});
const tables=await p.$$('table');
const shots=[['ore-sheet-kwartz.png',0],['ore-sheet-details.png',2],['ore-sheet-totals.png',3]];
for(const [name,idx] of shots){
  const box=await tables[idx].boundingBox();
  await p.screenshot({path:'/downloads/'+name, clip:{x:0,y:Math.max(0,box.y-46),width:Math.min(1240,box.width+32),height:Math.min(1150,box.height+60)}});
  console.log('shot',name,JSON.stringify(box));
}
await browser.close();
