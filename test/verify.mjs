import puppeteer from '/downloads/ore-app/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { strict as assert } from 'node:assert';

const ROOT = process.env.ROOT || '/tmp/apk-assets/';
const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.txt':'text/plain'};
const server = createServer(async (req,res) => {
  const u = req.url.split('?')[0];
  const p = ROOT + (u === '/' ? 'index.html' : u.replace(/^\//,''));
  try { const b = await readFile(p);
    res.writeHead(200,{'Content-Type': types[p.slice(p.lastIndexOf('.'))]||'application/octet-stream'}); res.end(b);
  } catch(e){ res.writeHead(404); res.end(); }
});
await new Promise(r => server.listen(0,'127.0.0.1',r));
const base = `http://127.0.0.1:${server.address().port}/index.html`;
const browser = await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});

async function openPage(colorScheme='light'){
  const p = await browser.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  p.on('console', m => { if(m.type() === 'error' && !m.text().includes('404')) errs.push('CONSOLE ' + m.text()); });
  await p.setViewport({width:393,height:800,isMobile:true,hasTouch:true,deviceScaleFactor:2});
  await p.emulateMediaFeatures([{name:'prefers-color-scheme',value:colorScheme}]);
  await p.evaluateOnNewDocument(() => {
    window.__exp = null; window.__shared = null; window.__direct = null; window.__copy = null;
    window.__expCalls = []; window.__sharedUri = null;
    window.__directResult = 'ok:direct:649423:/data/app/base.apk';
    window.__copyResult = 'ok:copy:649423';
    window.WorkHours = {
      read: () => localStorage.getItem('ore') || '',
      store: s => { localStorage.setItem('ore', s); return true; },
      saveExport: (b64,n,m) => { window.__exp = {b64,n,m}; return JSON.stringify({name:n,folder:'التنزيلات',uri:'content://com.loader.ore.exports/'+encodeURIComponent(n)}); },
      saveExportReplace: (b64,n,m) => { window.__exp = {b64,n,m}; (window.__expCalls = window.__expCalls || []).push(n); return JSON.stringify({name:n,folder:'التنزيلات',uri:'content://media/external/downloads/'+encodeURIComponent(n)}); },
      shareUri: (uri,n,s) => { window.__sharedUri = {uri,n,s}; return true; },
      shareSaved: n => { window.__shared = n; return true; },
      shareApkDirect: n => { window.__direct = n; return window.__directResult; },
      shareApk: n => { window.__copy = n; return window.__copyResult; },
      openUrl: u => true, openUrlPkg: (u,pk) => true,
      restart: () => { window.__restarted = true; },
      appVersion: () => '1.9.4', deviceInfo: () => 'sdk=34 Harness',
      readKey: k => localStorage.getItem('bk:'+k) || '',
      storeKey: (k,v) => { localStorage.setItem('bk:'+k,v); return true; },
      removeKey: k => { localStorage.removeItem('bk:'+k); return true; }
    };
  });
  await p.goto(base,{waitUntil:'load'});
  await p.evaluate(() => document.fonts.ready);
  return {p, errs};
}
const T = (p,sel) => p.$eval(sel, e => e.textContent.trim());
async function tap(p,sel){
  await p.evaluate(s => { const el = document.querySelector(s); if(el) el.scrollIntoView({block:'center'}); }, sel);
  await new Promise(r=>setTimeout(r,200));
  const box = await p.evaluate(s => { const el = document.querySelector(s); if(!el) return null;
    const r = el.getBoundingClientRect(); return {x:r.x+r.width/2, y:r.y+r.height/2}; }, sel);
  assert.ok(box, 'العنصر مش موجود: ' + sel + ' | sheet=' + await p.evaluate(()=>document.getElementById('sheet').open + ' title=' + document.getElementById('sheet-title').textContent));
  await p.touchscreen.tap(box.x, box.y);
  await new Promise(r=>setTimeout(r,90));
}
const rows = p => p.evaluate(() => JSON.stringify(state.rows));
const fmtTonsJS = v => Number(v).toLocaleString('ar-EG');
const benchTotal = p => p.evaluate(() => benchTotal(state.last.type, state.last.bench));
async function fill(p,sel,value){
  await p.$eval(sel,(e,v)=>{ e.value = v; e.dispatchEvent(new Event('input',{bubbles:true})); }, value);
}
async function addRow(p,{worker,tons,quality}){
  await fill(p,'#worker',worker);
  await fill(p,'#tons',tons);
  if(quality){
    const id = await p.evaluate(q => (state.qualities.find(x=>x.name===q)||{}).id || null, quality);
    if(id) await tap(p,`#quality-chips .chip[data-quality="${id}"]`);
    else await fill(p,'#quality',quality);
  }
  await tap(p,'#add-row');
}
async function openArea(p, typeIdx, benchIdx){
  const key = await p.evaluate(([t,b]) => state.types[t].id+'|'+state.benches[b].id, [typeIdx,benchIdx]);
  await tap(p,'#tab-benches');
  /* لما يبقى فيه نوع خام واحد الكارت مفتوح لوحده ومفيش زرار طي */
  const hasToggle = await p.evaluate(k => !!document.querySelector(`#benches-view .bench-line[data-toggle="${k}"]`), key);
  if(hasToggle) await tap(p,`#benches-view .bench-line[data-toggle="${key}"]`);
  return key;
}

/* 1. الشاشة الأولى: تاب التسجيل فيه الفورم بس */
const {p, errs} = await openPage('light');
assert.equal(await p.evaluate(()=>!!document.getElementById('entry-form')),true,'فورم التسجيل موجود');
assert.equal(await p.evaluate(()=>!!document.getElementById('bench-rows')),false,'مفيش قايمة عمال في تاب التسجيل');
assert.equal(await p.evaluate(()=>!!document.getElementById('bench-total')),false,'مفيش كارت ملخص في تاب التسجيل');
assert.equal((await p.$$('#type-seg span')).length,2,'نوعين خام في البداية');
assert.equal(await p.evaluate(()=>state.benches.length),4,'٤ ميادين');
assert.equal(await p.evaluate(()=>!!document.getElementById('bench-seg')),false,'مفيش قايمة ميادين مفتوحة جوه الفورم');
assert.equal(await p.evaluate(()=>state.workers.length),0,'قايمة العمال فاضية');
assert.equal(await p.evaluate(()=>state.accent),'teal','اللون الافتراضي');
assert.equal(await p.evaluate(()=>state.theme),'auto','المظهر الافتراضي');
assert.equal(await p.evaluate(()=>state.unit),'طن','الوحدة الافتراضية');
assert.equal(await p.evaluate(()=>state.rows.length),0,'مفيش تسجيلات');
console.log('1 entry tab = form only OK');

/* 2. إضافة صفوف من الفورم */
await addRow(p,{worker:'عامل أأ',tons:'30'});
assert.equal(JSON.parse(await rows(p)).length,1,'صف واحد');
assert.equal(await benchTotal(p),30,'إجمالي بعد أول صف');
await addRow(p,{worker:'مقاول ي',tons:'100',quality:'جودة 1'});
await addRow(p,{worker:'حارس ه',tons:'٦٠'});
assert.equal(await benchTotal(p),190,'إجمالي ١٩٠');
/* صف بقيمتين جودة مع بعض: شيب متحدد + قيمة جديدة مكتوبة */
await fill(p,'#worker','مخزن ز');
await fill(p,'#tons','40');
const qOx = await p.evaluate(() => state.qualities[0].id);
await tap(p,`#quality-chips .chip[data-quality="${qOx}"]`);
await fill(p,'#quality','تداخلات');
await tap(p,'#add-row');
assert.equal(await benchTotal(p),230,'إجمالي ٢٣٠');
const multi = await p.evaluate(() => { const r = state.rows[state.rows.length-1]; return {n:r.qualities.length, names:r.qualities.map(q=>qualityName(q))}; });
assert.equal(multi.n,2,'الصف فيه قيمتين جودة');
assert.ok(multi.names.includes('تداخلات') && multi.names.includes('جودة 1'),'القيمتين اتحفظوا: ' + multi.names.join(' + '));
assert.equal(await p.evaluate(()=>state.qualities.some(q=>q.name==='تداخلات')),true,'القيمة الجديدة اتضافت للقايمة');
console.log('2 add rows + multi quality OK');

/* 3. تاب الميادين: صف الميدان بيفتح على عماله */
let key = await openArea(p,0,0);
assert.equal(await p.evaluate(()=>document.querySelectorAll('#benches-view .area-rows .bench-row').length),4,'٤ عمال جوه الميدان');
const areaText = await T(p,'#benches-view');
assert.ok(areaText.includes('٢٣٠'),'إجمالي الميدان في الصف');
assert.ok(areaText.includes('٤ عامل'),'عدد العمال في الصف');
assert.ok(areaText.includes('جودة 1، تداخلات'),'القيمتين ظاهرين على الصف');
assert.ok(areaText.includes('مقاول ي'),'اسم العامل ظاهر');
console.log('3 areas tab expands OK');

/* 4. تعديل صف من تاب الميادين (بنستهدف صف «مقاول ي» ١٠٠ طن مهما كان ترتيبه) */
const editId = await p.evaluate(() => state.rows.find(r => r.tons === 100).id);
await tap(p,`#benches-view [data-edit="${editId}"]`);
await p.waitForSelector('#edit-tons');
await fill(p,'#edit-tons','160');
await tap(p,'#edit-save');
assert.equal(await benchTotal(p),290,'الإجمالي بعد التعديل');
assert.equal(await p.evaluate(()=>document.querySelectorAll('#benches-view .area-rows .bench-row').length),4,'القايمة لسه مفتوحة');
console.log('4 edit from areas OK');

/* 5. حذف صف من تاب الميادين */
await tap(p,`#benches-view [data-edit="${editId}"]`);
await p.waitForSelector('#edit-delete');
await tap(p,'#edit-delete');
await p.waitForSelector('#del-yes');
await tap(p,'#del-yes');
assert.equal(JSON.parse(await rows(p)).length,3,'٣ صفوف بعد الحذف');
assert.equal(await benchTotal(p),130,'الإجمالي بعد الحذف');
console.log('5 delete from areas OK');
/* 5ب. حذف من زرار «حذف» على الصف نفسه: تأكيد بالاسم والكمية، وبعدين تحديث كل حاجة */
await tap(p,'#tab-benches');
if(!(await p.evaluate(()=>document.querySelectorAll('#benches-view .area-rows .bench-row').length))) await openArea(p,0,0);
const delInfo = await p.evaluate(() => {
  const r = state.rows.find(x => x.type === state.types[0].id);
  return {id:r.id, name:workerName(r.worker), tons:r.tons, tonsText:fmtTons(r.tons),
          rows:state.rows.length, typeTons:typeTotal(state.types[0].id)};
});
assert.equal(await p.evaluate(()=>document.querySelectorAll('#benches-view [data-del]').length), 3, 'زرار حذف على كل صف عامل');
const delBtns = await p.evaluate(()=>[...document.querySelectorAll('#benches-view .bench-row')].map(r=>({edit:!!r.querySelector('[data-edit]'), del:!!r.querySelector('[data-del]')})));
assert.ok(delBtns.every(b=>b.edit&&b.del),'كل صف فيه تعديل وحذف: ' + JSON.stringify(delBtns));
await tap(p,`#benches-view [data-del="${delInfo.id}"]`);
await p.waitForSelector('#del-yes');
const delSheet = await T(p,'#sheet-content');
assert.ok(delSheet.includes(delInfo.name),'التأكيد فيه اسم العامل: ' + delSheet.slice(0,80));
assert.ok(delSheet.includes(delInfo.tonsText),'التأكيد فيه الكمية');
assert.ok(delSheet.includes('طن'),'التأكيد فيه الوحدة');
await tap(p,'#del-no');
assert.equal(await p.evaluate(()=>state.rows.length), delInfo.rows, '«رجوع» ما حذفش حاجة');
assert.equal(await p.evaluate(id=>state.rows.some(r=>r.id===id), delInfo.id), true, 'الصف لسه موجود بعد الرجوع');
await tap(p,`#benches-view [data-del="${delInfo.id}"]`);
await p.waitForSelector('#del-yes');
await tap(p,'#del-yes');
assert.equal(await p.evaluate(()=>state.rows.length), delInfo.rows-1, 'الصف اتحذف بعد التأكيد');
assert.equal(await p.evaluate(id=>state.rows.some(r=>r.id===id), delInfo.id), false, 'الصف مش موجود خلاص');
const afterDel = await p.evaluate(() => ({
  typeTons: typeTotal(state.types[0].id),
  header: document.querySelector('#benches-view .type-card .type-top strong').textContent.trim(),
  benchLine: document.querySelector('#benches-view .bl-tons').textContent.trim()
}));
const expected = Math.round((delInfo.typeTons - delInfo.tons)*100)/100;
assert.equal(Math.round(afterDel.typeTons*100)/100, expected, 'إجمالي النوع نقص بمقدار الصف');
assert.ok(afterDel.header.includes(fmtTonsJS(expected)), 'هيدر الكارت اتحدث: ' + afterDel.header);
await tap(p,'#tab-totals');
const totalsAfterDel = await T(p,'#totals-view');
assert.ok(totalsAfterDel.includes(fmtTonsJS(expected)), 'كارت النوع في الإجماليات اتحدث');
assert.ok(!totalsAfterDel.includes(fmtTonsJS(delInfo.typeTons)), 'رقم قبل الحذف مش ظاهر في الإجماليات');
const xlsAfterDel = await p.evaluate((typeName) => {
  const wb = buildWorkbook();
  const rows = XLSX.utils.sheet_to_json(wb.Sheets['الإجماليات'],{header:1,blankrows:false});
  const hit = rows.find(r => r && r[0] === typeName);
  return hit ? String(hit[1]) : null;
}, await p.evaluate(()=>state.types[0].name));
assert.equal(Number(xlsAfterDel), expected, 'شيت الإجماليات اتحدث بعد الحذف: ' + xlsAfterDel);
console.log('5b row delete + everywhere update OK');

/* 6. الإجماليات */
await tap(p,'#tab-bench');
await addRow(p,{worker:'مساعد و',tons:'80',quality:'جودة 1'});
await tap(p,'#tab-totals');
const totals = await T(p,'#totals-view');
assert.ok(!totals.includes('بنوع الخام'),'مفيش بلوك بنوع الخام');
assert.ok(!totals.includes('بالتركيبات'),'مفيش قسم تركيبات');
assert.ok(!totals.includes('بالعامل'),'مفيش قسم عامل');
assert.ok(!totals.includes('كل قيمة لوحدها'),'مفيش قسم جودة');
assert.ok(!totals.includes('ميدان أ'),'مفيش قسم ميادين');
assert.ok(!totals.includes('عدد التسجيلات'),'عدد التسجيلات اتشال');
assert.ok(totals.includes('إجمالي التقدير'),'خانة إجمالي التقدير');
assert.ok(totals.includes('خام 1'),'اسم نوع الخام في الكارت');
assert.ok(totals.includes('آخر تحديث'),'سطر آخر تحديث فوق');
const boxesOne = await p.$$eval('#totals-view .type-box strong',els=>els.map(e=>e.textContent.trim()));
assert.deepEqual(boxesOne,['خام 1'],'كارت واحد بالنوع الوحيد، ومفيش كارت إجمالي');
assert.ok(totals.includes('إجمالي التقدير'),'لابل إجمالي التقدير موجود');
assert.equal((await p.$$('#totals-view .totals-card')).length,1,'كارت واحد بس');
const totalsTons = await p.evaluate(()=>fmtTons(typeTotal(state.types[0].id)));
assert.ok(totals.includes(totalsTons),'رقم النوع في الكارت: ' + totalsTons);
/* الإجمالي العام = مجموع الصفوف بالظبط، مش متضاعف */
const grand = await p.evaluate(()=>grandTotal());
const plain = await p.evaluate(()=>state.rows.reduce((t,r)=>t+r.tons,0));
assert.equal(grand, plain, 'الإجمالي العام مجموع عادي');
assert.ok(totals.includes('آخر تحديث'),'سطر آخر تحديث في الإجماليات');
console.log('6 totals OK');

/* 6ب. نوع تاني فيه تسجيلات: كارت لكل نوع + الإجمالي فوق */
await tap(p,'#tab-bench');
await tap(p,'#type-seg input[value="t2"]');
await fill(p,'#worker','أمين ح');
await fill(p,'#tons','20');
await tap(p,'#add-row');
await tap(p,'#tab-totals');
const multiCards = await p.evaluate(()=>document.querySelectorAll('#totals-view .totals-card').length);
assert.equal(multiCards,2,'كارت لكل نوع، ومفيش كارت إجمالي');
const multiBoxes = await p.$$eval('#totals-view .type-box strong',els=>els.map(e=>e.textContent.trim()));
assert.deepEqual(multiBoxes,['خام 1','خام 2'],'كارت لكل نوع بترتيب قايمة الأنواع');
const multiText = await T(p,'#totals-view');
assert.ok(multiText.includes('إجمالي التقدير'),'لابل إجمالي التقدير في كارت النوع');
assert.ok(multiText.includes('آخر تحديث'),'سطر آخر تحديث فوق');
assert.ok(!multiText.includes('بنوع الخام'),'لسه مفيش بلوك بنوع الخام');
assert.ok(!/\bالإجمالي\b/.test(multiText.replace('إجمالي التقدير','')),'مفيش كارت إجمالي');
/* القاعدة: الإجمالي = مجموع كروت الأنواع، ومفيش طن بلا نوع */
const inv = await p.evaluate(() => {
  const byType = state.types.reduce((a,t) => a + typeTotal(t.id), 0);
  const orphan = state.rows.filter(r => !state.types.some(t => t.id === r.type)).reduce((a,r) => a + r.tons, 0);
  const cards = [...document.querySelectorAll('#totals-view .totals-card')].map(c => c.textContent.replace(/\s+/g,' ').trim());
  return {grand: grandTotal(), byType: Math.round(byType*100)/100, orphan: Math.round(orphan*100)/100, cards};
});
assert.equal(Math.round((inv.byType + inv.orphan)*100)/100, Math.round(inv.grand*100)/100, 'الإجمالي = مجموع كروت الأنواع');
assert.equal(inv.orphan, 0, 'مفيش طن بلا نوع');
assert.equal(inv.cards.length, 2, 'كارت لكل نوع، مفيش كارت إجمالي');
/* نفس المحاذاة في الخانتين: مسافة حرف النص من حرف الخانة اليمين متساوية */
const align = await p.evaluate(() => {
  const out = [];
  for(const card of document.querySelectorAll('#totals-view .totals-card')){
    const boxes = [...card.querySelectorAll('.totals>div')];
    const dist = (el, sel) => { const b = el.getBoundingClientRect(); const t = el.querySelector(sel).getBoundingClientRect(); return Math.round((b.right - t.right) * 10) / 10; };
    out.push({name: dist(boxes[0], '.kicker'), label: dist(boxes[1], '.kicker'), num: dist(boxes[1], 'strong'), widths: boxes.map(b => Math.round(b.getBoundingClientRect().width)), typeStrongs: boxes[0].querySelectorAll('strong').length});
  }
  return out;
});
for(const a of align){
  assert.deepEqual([a.name, a.label, a.num], [a.label, a.label, a.label], 'حرف النص على نفس المسافة من حرف الخانة في كل الخانات: ' + JSON.stringify(a));
  assert.ok(a.label > 6 && a.label < 20, 'النص بعيد عن حرف الخانة بمسافة معقولة: ' + a.label);
  assert.equal(a.typeStrongs, 1, 'خانة النوع فيها الاسم تحت اللابل');
}
/* خانة النوع: الاسم بس، متوسّط رأسياً في الخانة */
const typeBox = await p.evaluate(() => {
  const box = document.querySelector('#totals-view .type-box');
  const grey = document.querySelector('#totals-view .num-box');
  const k = box.querySelector('.kicker'), n = box.querySelector('strong');
  const gk = grey.querySelector('.kicker'), gv = grey.querySelector('strong');
  const st = el => getComputedStyle(el);
  return {label: k.textContent.trim(), name: n.textContent.trim(), greyLabel: gk.textContent.trim(), tons: gv.textContent.trim(),
          nameSize: st(n).fontSize, tonsSize: st(gv).fontSize, nameWeight: st(n).fontWeight, tonsWeight: st(gv).fontWeight,
          labelSize: st(k).fontSize, greyLabelSize: st(gk).fontSize,
          labelTop: Math.round(k.getBoundingClientRect().top - gk.getBoundingClientRect().top),
          valueTop: Math.round(n.getBoundingClientRect().top - gv.getBoundingClientRect().top)};
});
assert.equal(typeBox.label, 'نوع الخام', 'لابل خانة النوع');
assert.equal(typeBox.greyLabel, 'إجمالي التقدير', 'لابل الخانة الرمادية');
assert.equal(typeBox.nameSize, typeBox.tonsSize, 'اسم النوع بنفس حجم الطن: ' + JSON.stringify(typeBox));
assert.equal(typeBox.nameWeight, typeBox.tonsWeight, 'اسم النوع بنفس وزن الطن');
assert.equal(typeBox.labelSize, typeBox.greyLabelSize, 'اللابلين بنفس الحجم');
assert.equal(typeBox.labelSize, '12px', 'حجم اللابل زي كارت المرجع: ' + typeBox.labelSize);
assert.equal(typeBox.greyLabelSize, '12px', 'حجم لابل الإجمالي زي المرجع');
assert.equal(typeBox.nameSize, '17px', 'حجم القيمة زي كارت المرجع: ' + typeBox.nameSize);
assert.equal(typeBox.tonsSize, '17px', 'حجم الطن زي كارت المرجع');
assert.equal(typeBox.labelTop, 0, 'اللابلين على نفس السطر');
assert.equal(typeBox.valueTop, 0, 'الاسم والطن على نفس السطر');
assert.ok(!typeBox.name.includes('طن'), 'خانة النوع فيها الاسم مش الطن: ' + typeBox.name);
console.log('typeBox', JSON.stringify(typeBox));
const boxLook = await p.evaluate(() => {
  const box = document.querySelector('#totals-view .num-box');
  const card = document.querySelector('#totals-view .totals-card');
  const page = getComputedStyle(document.body).backgroundColor;
  return {num: getComputedStyle(box).backgroundColor, card: getComputedStyle(card).backgroundColor, page, border: getComputedStyle(box).borderTopWidth};
});
assert.notEqual(boxLook.num, boxLook.page, 'خانة الرقم مختلفة عن خلفية الصفحة');
assert.notEqual(boxLook.border, '0px', 'خانة الرقم ليها حدود واضحة');
console.log('align', JSON.stringify(align), JSON.stringify(boxLook));
await tap(p,'#tab-bench');
await tap(p,'#type-seg input[value="t1"]');

/* 7. إدارة الأنواع + مشاركة آخر ملف (فاضي) */
await tap(p,'#settings');
await p.waitForSelector('#new-type');
await fill(p,'#new-type','خام 1 بجانب خام 2');
await tap(p,'[data-act="add"][data-kind="type"]');
await p.waitForSelector('#type-seg span');
const typesNow = await p.$$eval('#type-seg span',els=>els.map(e=>e.textContent.trim()));
assert.equal(typesNow.length,3,'٣ أنواع');
assert.equal(typesNow[2],'خام 1 بجانب خام 2','النوع الجديد في الآخر');
const newTypeId = await p.evaluate(() => state.types[2].id);
await tap(p,`[data-act="up"][data-kind="type"][data-id="${newTypeId}"]`);
const typesAfterUp = await p.$$eval('#type-seg span',els=>els.map(e=>e.textContent.trim()));
assert.equal(typesAfterUp[1],'خام 1 بجانب خام 2','النوع اتحرك لفوق');
await tap(p,`[data-act="rename"][data-kind="type"][data-id="${newTypeId}"]`);
await p.waitForSelector('#ren-input');
await fill(p,'#ren-input','خام 1 مع خام 2');
await tap(p,'#ren-save');
const typesAfterRename = await p.$$eval('#type-seg span',els=>els.map(e=>e.textContent.trim()));
assert.equal(typesAfterRename[1],'خام 1 مع خام 2','الاسم اتغير والترتيب ثابت');
assert.equal(await p.evaluate(()=>!!document.getElementById('do-restart-app')),false,'مفيش زرار إعادة تشغيل');
assert.equal(await p.$eval('#last-export-line',e=>e.textContent.includes('لسه مفيش ملف اتصدّر')),true,'بيقول لسه مفيش تصدير');
assert.equal(await p.evaluate(()=>!!document.getElementById('do-share-last')),false,'زرار «مشاركة آخر ملف محفوظ» اتشال');
assert.equal((await T(p,'#do-export-sheet')).includes('تصدير الشيت'),true,'زرار «تصدير الشيت» مكانه');
console.log('7 type manage + export button OK');

/* 8. مشاركة = تصدير من المحفوظ دلوقتي + شيت المشاركة */
await tap(p,'#sheet-close');
await p.evaluate(()=>{ window.__exp=null; window.__shared=null; });
await tap(p,'#save-share');
await new Promise(r=>setTimeout(r,400));
const exp = await p.evaluate(() => window.__exp);
assert.ok(exp && exp.b64 && exp.b64.length > 1000,'ملف الإكسل اتبعت للجسر');
assert.ok(/^تقدير الخام - \d{4}-\d{2}-\d{2}\.xlsx$/.test(exp.n),'اسم الملف بالتاريخ: ' + exp.n);
assert.equal(await p.evaluate(()=>window.__sharedUri && window.__sharedUri.n), exp.n, 'شيت المشاركة اتفتح على نفس الملف');
assert.equal(await p.evaluate(()=>!!document.getElementById('export-name')),false,'مفيش شاشة اسم ملف في النص');
const wbInfo = await p.evaluate((b64) => {
  const wb = XLSX.read(b64,{type:'base64'});
  const q = wb.Sheets['خام 1'];
  const aoa = XLSX.utils.sheet_to_json(q,{header:1,blankrows:true});
  const d = XLSX.utils.sheet_to_json(wb.Sheets['التفاصيل'],{header:1,blankrows:false});
  const totalsText = XLSX.utils.sheet_to_json(wb.Sheets['الإجماليات'],{header:1,blankrows:false}).map(r=>r.join(' ')).join(' | ');
  return {names:wb.SheetNames, aoa: aoa.slice(0,10), details:d, detailRows:d.length, detail0:d[0], detail1:d[1], totalsText, merges:(q['!merges']||[]).length};
}, exp.b64);
console.log('sheets:', wbInfo.names.join(' | '));
console.log('detail row1:', JSON.stringify(wbInfo.detail1));
assert.deepEqual(wbInfo.names.slice(0,1),['خام 1'],'شيت النوع الأول');
assert.ok(wbInfo.names.includes('التفاصيل') && wbInfo.names.includes('الإجماليات') && wbInfo.names.includes('الإعدادات'),'شيتات مساعدة');
assert.ok(wbInfo.names.includes('الجودة'),'شيت الجودة موجود');
assert.ok(!wbInfo.totalsText.includes('بالعامل'),'شيت الإجماليات مافيهوش بالعامل');
assert.ok(!wbInfo.totalsText.includes('بالميادين'),'شيت الإجماليات مافيهوش بالميادين');
assert.ok(!wbInfo.totalsText.includes('إجمالي التقدير'),'شيت الإجماليات مافيهوش إجمالي كلي');
assert.ok(wbInfo.totalsText.includes('خام 1'),'شيت الإجماليات فيه نوع خام');
assert.ok(wbInfo.aoa.some(r => r && r[0] === 'اسم العامل'),'عنوان عمود العامل');
assert.ok(wbInfo.aoa.some(r => r && r[0] === 'اجمالي'),'صف اجمالي الميدان');
assert.deepEqual(wbInfo.detail0,['الميدان','نوع الخام','العامل','الكمية (طن)','الجودة','آخر تعديل'],'أعمدة شيت التفاصيل: ' + JSON.stringify(wbInfo.detail0));
assert.ok(String(wbInfo.detail1[5]||'').length > 4,'عمود آخر تعديل فيه تاريخ: ' + wbInfo.detail1[5]);
const savedRows = await p.evaluate(()=>state.rows.length);
assert.equal(wbInfo.detailRows, savedRows + 2, 'صف لكل تسجيل + صف فاضي + صف الإجمالي: ' + wbInfo.detailRows + ' vs ' + savedRows);
const twoQ = wbInfo.details.filter(r => typeof r[4] === 'string' && r[4].includes('، '));
assert.equal(twoQ.length,1,'صف واحد بقيمتين في شيت التفاصيل: ' + JSON.stringify(twoQ[0]||null));
assert.ok(wbInfo.detailRows >= 3,'صفوف التفاصيل: ' + wbInfo.detailRows);
assert.ok(wbInfo.merges > 0,'دمج خلايا العناوين: ' + wbInfo.merges);
console.log('8 export OK');

/* 9. المشاركة */
const shared = exp.n;
assert.ok(shared && shared.endsWith('.xlsx'),'shareSaved اتنادى باسم الملف');
await p.evaluate(()=>{ window.__shared = null; });
/* مشاركة بتقرا المحفوظ دلوقتي: حذف صف لازم يبان في الملف اللي بيتشارك */
const beforeShare = await p.evaluate(()=>state.rows.length);
await p.evaluate(()=>{ window.__removedRow = state.rows[0]; const id=window.__removedRow.id; state={...state, rows: state.rows.filter(r=>r.id!==id)}; saveState(state); renderAll(); });
await p.evaluate(()=>{ window.__exp=null; window.__shared=null; });
await tap(p,'#tab-benches');
await tap(p,'#tab-bench');
await tap(p,'#save-share');
await new Promise(r=>setTimeout(r,400));
const exp2 = await p.evaluate(()=>window.__exp);
const rowsInFile = await p.evaluate((b64)=>{
  const wb = XLSX.read(b64,{type:'base64'});
  const d = XLSX.utils.sheet_to_json(wb.Sheets['التفاصيل'],{header:1,blankrows:false});
  return d.length - 2;
}, exp2.b64);
const storeCount = await p.evaluate(()=>JSON.parse(bridge.read()||'{}').rows.length);
assert.equal(rowsInFile, beforeShare-1, 'الملف بيقرا المحفوظ بعد الحذف فوراً: file=' + rowsInFile + ' store=' + storeCount + ' before=' + beforeShare);
await p.evaluate(()=>{ state={...state, rows: state.rows.concat([window.__removedRow])}; saveState(state); renderAll(); });
await p.evaluate(()=>{ window.__shared = null; window.__sharedUri = null; window.__expCalls = []; });
const openSettings = async () => {
  await p.evaluate(()=>{ const sh=document.getElementById('sheet'); if(sh && sh.open) sh.close(); });
  await new Promise(r=>setTimeout(r,200));
  await tap(p,'#settings');
  await p.waitForSelector('#do-export-sheet');
};
await openSettings();
await tap(p,'#do-export-sheet');
await new Promise(r=>setTimeout(r,400));
const exp1 = await p.evaluate(()=>({calls:window.__expCalls.slice(), uri:window.__sharedUri, line:document.getElementById('export-result').textContent.trim(), hidden:document.getElementById('export-result').hidden}));
assert.equal(exp1.calls.length,1,'التصدير كتب ملف مرة');
assert.ok(exp1.uri && String(exp1.uri.uri).startsWith('content://media/external/downloads/'),'بيشارك الـ URI اللي التنزيلات حفظته: ' + JSON.stringify(exp1.uri));
assert.equal(exp1.uri.n, exp1.calls[0],'المشاركة على نفس اسم الملف');
assert.equal(exp1.hidden,false,'بيوري اسم الملف اللي كتبه');
assert.ok(exp1.line.includes(exp1.calls[0]),'اسم الملف في السطر: ' + exp1.line);
/* تاني مرة في نفس اليوم: نفس الاسم، مش نسخة تانية */
await openSettings();
await tap(p,'#do-export-sheet');
await new Promise(r=>setTimeout(r,400));
const exp3 = await p.evaluate(()=>({calls:window.__expCalls.slice(), uri:window.__sharedUri, last:document.getElementById('last-export-line').textContent.trim()}));
assert.equal(exp3.calls.length,2,'التصدير اتنادى مرتين');
assert.equal(exp3.calls[0],exp3.calls[1],'نفس اسم الملف في المرتين: ' + JSON.stringify(exp3.calls));
assert.ok(!/\d\)\.xlsx$/.test(exp3.calls[1]),'مفيش اسم زي (2).xlsx: ' + exp3.calls[1]);
assert.ok(exp3.last.includes(exp3.calls[1]),'سطر آخر تصدير بيوري الاسم: ' + exp3.last);
console.log('9b export button writes one file per day OK');
await openSettings();
await p.waitForSelector('#do-share-app');
await tap(p,'#do-share-app');
await p.waitForSelector('#app-share-done');
const shareNameExpected = await p.evaluate(() => 'ore-estimate-1.9.4-' + APP_BUILD + '.apk');
assert.equal(await p.evaluate(() => window.__direct), shareNameExpected, 'اسم ملف التطبيق: ' + await p.evaluate(() => window.__direct));
assert.equal(await p.evaluate(()=>window.__copy),null,'ما استخدمش الاحتياطي لما المباشر نجح');
await tap(p,'#app-share-done');
await p.evaluate(() => { window.__directResult = 'direct:nofile'; });
await tap(p,'#settings');
await tap(p,'#do-share-app');
await p.waitForSelector('#app-share-done');
assert.ok(await p.evaluate(()=>window.__copy),'استخدم الاحتياطي لما المباشر فشل');
await tap(p,'#app-share-done');
await p.evaluate(() => { window.__directResult = 'direct:nofile'; window.__copyResult = 'copy:save-empty'; });
await tap(p,'#settings');
await tap(p,'#do-share-app');
await p.waitForSelector('#app-share-done');
const failCopy = await T(p,'#sheet-content');
assert.ok(failCopy.includes('المشاركة ما تمتش'),'الفشل ظاهر للمستخدم');
assert.ok(failCopy.includes('copy:save-empty'),'سبب الفشل مكتوب');
assert.ok((await p.evaluate(() => state.shareErr || '')).includes('copy:save-empty'),'السبب محفوظ');
await tap(p,'#app-share-done');
console.log('9 share chain OK');

/* 10. الاستيراد بيستبدل كل حاجة */
const before = JSON.parse(await rows(p)).length;
await p.evaluate(() => { localStorage.setItem('ore', JSON.stringify({...state, rows: state.rows.slice(0,1)})); });
await p.reload({waitUntil:'load'});
assert.equal(JSON.parse(await rows(p)).length,1,'البيانات اتقللت قبل الاستيراد');
await p.evaluate((b64) => { importBegin(); importChunk(b64); importChunkEnd(); }, exp.b64);
await new Promise(r=>setTimeout(r,1100));
const importedRows = await p.evaluate((b64)=>{ const wb=XLSX.read(b64,{type:'base64'}); const d=XLSX.utils.sheet_to_json(wb.Sheets['التفاصيل'],{header:1,blankrows:false}); return d.length-2; }, exp.b64);
assert.equal(JSON.parse(await rows(p)).length, importedRows, 'الاستيراد رجّع كل الصفوف: ' + importedRows);
assert.equal(await p.evaluate(()=>window.__restarted),true,'إعادة تشغيل بعد الاستيراد');
assert.equal(await p.evaluate(()=>state.rows.filter(r=>r.qualities.length===2).length),1,'الاستيراد رجّع الصف بقيمتين');
console.log('10 import OK');

/* 11. الثبات */
await p.reload({waitUntil:'load'});
assert.equal(JSON.parse(await rows(p)).length,before,'البيانات باقية بعد إعادة الفتح');
assert.ok((await p.evaluate(()=>state.types.map(t=>t.name))).includes('خام 1 مع خام 2'),'الأنواع باقية');
assert.equal(await p.evaluate(()=>state.unit),'طن','الوحدة طن');
assert.equal(await p.$eval('html',e=>e.getAttribute('dir')),'rtl','اتجاه الصفحة');
console.log('11 persistence OK');

/* 12. النسخة الاحتياطية */
await tap(p,'#settings');
await p.waitForSelector('#do-backups');
assert.ok((await T(p,'#app-version-line')).includes('1.9.4'),'سطر الإصدار ظاهر: ' + await T(p,'#app-version-line'));
assert.ok((await T(p,'#app-version-line')).includes('بناء ' + await p.evaluate(()=>APP_BUILD)),'رقم البناء في سطر الإصدار: ' + await T(p,'#app-version-line'));
await tap(p,'#do-backups');
await p.waitForSelector('#bk-back');
assert.ok((await T(p,'#sheet-content')).includes('احتياطية'),'شاشة النسخة الاحتياطية');
await tap(p,'#bk-back');
console.log('12 backup screen OK');
/* 12ب. ميدان العمل بيتطبق ويتفتح، والجودة الجديدة مطوية */
await tap(p,'#tab-bench');
await p.waitForSelector('#bench-pick');
await p.evaluate(() => { if(document.getElementById('sheet').open) document.getElementById('sheet').close(); });
await new Promise(r=>setTimeout(r,120));
const pick0 = await p.evaluate(() => {
  const pick = document.getElementById('bench-pick');
  const chosen = state.benches.find(b => b.id === state.last.bench);
  return {label: document.getElementById('bench-pick-label').textContent.trim(),
          expected: chosen ? chosen.name : null,
          pickH: Math.round(pick.getBoundingClientRect().height),
          sheetOpen: document.getElementById('sheet').open,
          inForm: document.querySelectorAll('#entry-form .bench-pick').length};
});
assert.equal(pick0.label, pick0.expected, 'المطوي بيقول الميدان المختار: ' + pick0.label);
assert.equal(pick0.inForm, 1, 'صف واحد بس لميدان العمل في الفورم');
assert.equal(pick0.sheetOpen, false, 'القايمة مقفولة في الأول');
const heights = await p.evaluate(() => {
  const all = state.types;
  state = {...state, types: all.slice(0,2)}; renderAll();
  const typeH = Math.round(document.getElementById('type-seg').getBoundingClientRect().height);
  const pickH = Math.round(document.getElementById('bench-pick').getBoundingClientRect().height);
  state = {...state, types: all}; renderAll();
  return {typeH, pickH};
});
assert.equal(Math.abs(heights.pickH - heights.typeH) <= 1, true, 'نفس ارتفاع صف نوع الخام: ' + heights.pickH + ' vs ' + heights.typeH);
await p.evaluate(() => document.getElementById('bench-pick').click());
await new Promise(r=>setTimeout(r,200));
const menu = await p.evaluate(() => ({
  open: document.getElementById('sheet').open,
  title: document.getElementById('sheet-title').textContent.trim(),
  rows: [...document.querySelectorAll('#sheet-content [data-pick]')].map(e => e.textContent.trim()),
  current: [...document.querySelectorAll('#sheet-content .menu-row.is-on')].map(e => e.textContent.trim()),
  formRows: document.querySelectorAll('#entry-form .bench-pick').length
}));
assert.equal(menu.open,true,'الدروب داون فتح في شيت');
assert.equal(menu.title,'ميدان العمل','عنوان القايمة');
const benchesNow = await p.evaluate(()=>state.benches.map(b=>b.name));
assert.deepEqual(menu.rows, benchesNow, 'القايمة فيها كل الميادين بالظبط: ' + JSON.stringify(menu.rows));
assert.equal(menu.formRows, 1, 'مفيش صف تاني اتضاف في الفورم');
assert.equal(menu.current.length, 1, 'الميدان الحالي متعلم');
const otherBench = await p.evaluate(() => { const b = state.benches.find(x => x.id !== state.last.bench); return {id:b.id, name:b.name}; });
await tap(p,`#sheet-content [data-pick="${otherBench.id}"]`);
await new Promise(r=>setTimeout(r,200));
const afterPick = await p.evaluate(() => ({label:document.getElementById('bench-pick-label').textContent.trim(), open:document.getElementById('sheet').open, last:state.last.bench}));
assert.equal(afterPick.open,false,'القايمة اتقفلت بعد الاختيار');
assert.equal(afterPick.label, otherBench.name, 'الصف بيقول الاختيار الجديد: ' + afterPick.label);
assert.equal(afterPick.last, otherBench.id, 'الاختيار اتسجل');
/* فاضي: بيقولها بصراحة ويفتح القايمة */
const emptyState = await p.evaluate(() => { state = {...state, last:{...state.last, bench:''}}; saveState(state); renderAll();
  return {label:document.getElementById('bench-pick-label').textContent.trim(), empty:document.getElementById('bench-pick-label').classList.contains('is-empty')}; });
assert.equal(emptyState.label,'لسه مختارناش ميدان العمل','بيقول مفيش ميدان');
assert.equal(emptyState.empty,true,'لونه باهت زي حالة الفراغ');
await p.evaluate(() => document.getElementById('bench-pick').click());
await new Promise(r=>setTimeout(r,200));
assert.equal(await p.evaluate(()=>document.getElementById('sheet').open),true,'الفراغ بيفتح القايمة برضه');
assert.equal(await p.evaluate(()=>document.querySelectorAll('#sheet-content [data-pick]').length), await p.evaluate(()=>state.benches.length),'القايمة فيها الميادين');
await tap(p,'#bench-menu-close');
assert.equal(await p.evaluate(()=>document.getElementById('sheet').open),false,'«إلغاء» بيقفل القايمة');
await p.evaluate((id) => { state = {...state, last:{...state.last, bench:id}}; saveState(state); renderAll(); }, otherBench.id);
/* الفورم في حالته العادية: نوعين زي حالته، من غير رسالة آخر تسجيل ومن غير اقتراحات */
await p.evaluate(() => { const s=document.getElementById('add-summary'); if(s) s.textContent='';
  const sg=document.getElementById('worker-suggest'); if(sg){ sg.hidden=true; sg.innerHTML=''; }
  window.__allTypes = state.types; state = {...state, types: state.types.slice(0,2)}; renderAll(); });
await new Promise(r=>setTimeout(r,120));
const q0 = await p.evaluate(() => ({
  chips: document.querySelectorAll('#quality-chips .chip').length,
  wrapHidden: document.getElementById('quality-input-wrap').hidden,
  toggle: document.getElementById('quality-add-toggle').textContent.trim(),
  formBottom: Math.round(document.getElementById('add-row').getBoundingClientRect().bottom),
  viewport: window.innerHeight
}));
assert.ok(q0.chips >= 2, 'شيبس الجودة ظاهرة زي الأول: ' + q0.chips);
assert.equal(q0.wrapHidden,true,'إنبت الجودة الجديدة مطوي');
assert.ok(q0.toggle.includes('جودة جديدة'),'زرار + جودة جديدة ظاهر: ' + q0.toggle);
const diag = await p.evaluate(()=>{
  const g=s=>{const e=document.querySelector(s); return e?Math.round(e.getBoundingClientRect().height):null;};
  return {type:g('#type-seg'),pick:g('#bench-pick'),chips:g('#quality-chips'),card:g('.form-card'),head:g('.card-heading'),types:state.types.length,quals:state.qualities.length, chipsN:document.querySelectorAll('#quality-chips .chip').length};
});
console.log('form diag', JSON.stringify(diag), 'errs', JSON.stringify(errs), 'bottom', q0.formBottom, 'vh', q0.viewport);
assert.ok(q0.formBottom <= q0.viewport, 'الفورم كله داخل الشاشة والزرار ظاهر: ' + q0.formBottom + ' <= ' + q0.viewport);
await p.evaluate(() => document.getElementById('quality-add-toggle').click());
await new Promise(r=>setTimeout(r,120));
const q1 = await p.evaluate(() => ({
  wrapHidden: document.getElementById('quality-input-wrap').hidden,
  formBottom: Math.round(document.getElementById('add-row').getBoundingClientRect().bottom),
  chips: document.querySelectorAll('#quality-chips .chip').length
}));
assert.equal(q1.wrapHidden,false,'الإنبت اتفتح');
assert.equal(q1.chips, q0.chips, 'الشيبس ما اتغيرتش');
assert.ok(q1.formBottom > q0.formBottom, 'الارتفاع زاد بس لما الإنبت اتفتح');
await fill(p,'#quality','جودة مطوية');
await p.evaluate(() => { const i=document.getElementById('quality'); i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true})); });
await new Promise(r=>setTimeout(r,150));
const q2 = await p.evaluate(() => {
  const chips = [...document.querySelectorAll('#quality-chips .chip')];
  const hit = chips.find(c => c.textContent.trim() === 'جودة مطوية');
  return {wrapHidden: document.getElementById('quality-input-wrap').hidden,
          added: !!hit, on: hit ? hit.classList.contains('is-on') : false,
          input: document.getElementById('quality').value, count: chips.length};
});
assert.equal(q2.added,true,'الجودة الجديدة اتضافت كشيب');
assert.equal(q2.on,true,'والشيب الجديد متحدد');
assert.equal(q2.wrapHidden,true,'الإنبت اتطبق بعد الإضافة');
assert.equal(q2.input,'','الإنبت اتفضى');
assert.equal(q2.count, q0.chips+1, 'شيب واحد زيادة بس');
await p.evaluate(() => { state = {...state, types: window.__allTypes}; renderAll(); });
console.log('12b collapse rows OK');
/* 12ج. شيبس أسماء العمال: ٤ وبعدين «المزيد»، وال✕ بتحذف بعد تأكيد */
await p.evaluate(() => {
  state = {...state, workers: ['عامل س','فني ج','حارس ه','مساعد و','أمين ح','مخزن ز'].map((name,i)=>({id:'wv'+i,name})), hiddenWorkers: []};
  saveState(state); renderAll();
  const w=document.getElementById('worker'); w.value=''; w.focus(); renderWorkerSuggest();
});
await new Promise(r=>setTimeout(r,150));
const chips4 = await p.evaluate(() => ({
  names: [...document.querySelectorAll('#worker-suggest .wc-name')].map(e=>e.textContent.trim()),
  more: (document.querySelector('#worker-suggest [data-more]')||{}).textContent,
  x: document.querySelectorAll('#worker-suggest .wc-x').length
}));
assert.equal(chips4.names.length,4,'٤ أسماء بس في الأول: ' + JSON.stringify(chips4.names));
assert.equal(chips4.x,4,'✕ على كل اسم');
assert.equal(chips4.more,'المزيد','شيب «المزيد» موجود');
await p.evaluate(() => document.querySelector('#worker-suggest [data-more]').click());
await new Promise(r=>setTimeout(r,150));
const chips6 = await p.evaluate(() => ({
  names: [...document.querySelectorAll('#worker-suggest .wc-name')].map(e=>e.textContent.trim()),
  more: (document.querySelector('#worker-suggest [data-more]')||{}).textContent
}));
assert.equal(chips6.names.length,6,'«المزيد» فتح ال٦ أسماء: ' + JSON.stringify(chips6.names));
assert.equal(chips6.more,'أقل','بيقفل تاني بزرار أقل');
await p.evaluate(() => document.querySelector('#worker-suggest [data-more]').click());
await new Promise(r=>setTimeout(r,150));
assert.equal(await p.evaluate(()=>document.querySelectorAll('#worker-suggest .wc-name').length),4,'رجع ل٤');
/* ✕: إلغاء الأول */
const victim = await p.evaluate(() => { const el=document.querySelector('#worker-suggest .wc-x'); return {id:el.dataset.delw, name:el.previousElementSibling.textContent.trim()}; });
await p.evaluate((id) => document.querySelector(`#worker-suggest .wc-x[data-delw="${id}"]`).click(), victim.id);
await new Promise(r=>setTimeout(r,200));
const nameSheet = await p.evaluate(()=>({open:document.getElementById('sheet').open, text:document.getElementById('sheet-content').textContent.replace(/\s+/g,' ').trim()}));
assert.equal(nameSheet.open,true,'التأكيد فتح');
assert.ok(nameSheet.text.includes('تحذف الاسم ده'),'نص التأكيد: ' + nameSheet.text.slice(0,60));
assert.ok(nameSheet.text.includes(victim.name),'التأكيد فيه الاسم');
await p.evaluate(()=>document.getElementById('delw-no').click());
await new Promise(r=>setTimeout(r,150));
assert.equal(await p.evaluate((id)=>state.workers.some(w=>w.id===id), victim.id),true,'«إلغاء» ما حذفش');
/* ✕: تأكيد */
await p.evaluate(() => { const w=document.getElementById('worker'); w.focus(); renderWorkerSuggest(); });
await p.evaluate((id) => document.querySelector(`#worker-suggest .wc-x[data-delw="${id}"]`).click(), victim.id);
await new Promise(r=>setTimeout(r,250));
const open2 = await p.evaluate(()=>({open:document.getElementById('sheet').open, hasYes:!!document.getElementById('delw-yes'), title:document.getElementById('sheet-title').textContent, boxHidden:document.getElementById('worker-suggest').hidden, chips:document.querySelectorAll('#worker-suggest .wc-x').length}));
assert.equal(open2.hasYes,true,'تأكيد الحذف فتح تاني: ' + JSON.stringify(open2));
await p.evaluate(()=>document.getElementById('delw-yes').click());
await new Promise(r=>setTimeout(r,200));
const afterDelW = await p.evaluate((id) => {
  const w = state.workers.find(x => x.id === id);
  return {
    stillListed: !!w && !(state.hiddenWorkers||[]).includes(id),
    inChips: !!w && [...document.querySelectorAll('#worker-suggest .wc-name')].some(e => e.textContent.trim() === w.name)
  };
}, victim.id);
assert.equal(afterDelW.stillListed,false,'الاسم اتشال من القايمة المحفوظة');
assert.equal(afterDelW.inChips,false,'الاسم مش في الشيبس');
console.log('12c worker chips + delete name OK');

/* 12d الإعدادات والعمال: نفس المخزن، حذف/تعديل من أي مكان يظهر في التاني */
await p.evaluate(() => {
  state = {...state, workers: ['عامل س','فني ج','حارس ه','مساعد و','أمين ح','مخزن ز'].map((name,i)=>({id:'wv'+i,name})), hiddenWorkers: []};
  saveState(state); renderAll();
  show('bench');
});
await new Promise(r=>setTimeout(r,150));
await addRow(p,{worker:'عامل س',tons:'12'});
await p.evaluate(() => { const w=document.getElementById('worker'); w.value=''; w.focus(); renderWorkerSuggest(); });
await new Promise(r=>setTimeout(r,150));
/* (أ) حذف اسم مستخدم من الشيبس: يختفي من قايمة الإعدادات فوراً */
const usedName = await p.evaluate(() => {
  const r = state.rows[state.rows.length-1];
  return state.workers.find(w => w.id === r.worker) || null;
});
assert.ok(usedName,'فيه اسم مستخدم في التسجيلات');
await p.evaluate((id) => {
  const w = document.getElementById('worker'); w.focus();
  if(!document.querySelector(`#worker-suggest .wc-x[data-delw="${id}"]`)){ workersExpanded = true; renderWorkerSuggest(); }
  document.querySelector(`#worker-suggest .wc-x[data-delw="${id}"]`).click();
}, usedName.id);
await new Promise(r=>setTimeout(r,200));
assert.equal(await p.evaluate(()=>!!document.getElementById('delw-yes')),true,'تأكيد حذف الاسم من الشيبس فتح');
await p.evaluate(()=>document.getElementById('delw-yes').click());
await new Promise(r=>setTimeout(r,250));
const afterChipDel = await p.evaluate((id) => ({
  hidden: (state.hiddenWorkers||[]).includes(id),
  inChips: [...document.querySelectorAll('#worker-suggest .wc-name')].some(e => e.dataset.w === state.workers.find(w=>w.id===id).name),
  inSettings: (() => { settings(); return [...document.querySelectorAll('.mng-row[data-id]')].some(r => r.dataset.id === id && !r.querySelector('[data-act="restore"]')); })(),
  inRestore: (() => { return [...document.querySelectorAll('[data-act="restore"]')].some(b => b.dataset.id === id); })()
}), usedName.id);
assert.equal(afterChipDel.hidden,true,'الاسم المستخدم اتشال بالخفي');
assert.equal(afterChipDel.inChips,false,'الاسم مش في الشيبس');
assert.equal(afterChipDel.inSettings,false,'الاسم مش في قايمة العمال في الإعدادات');
assert.equal(afterChipDel.inRestore,true,'الاسم ظاهر تحت «أسماء متشالة»');
/* (ب) «رجّع» يرجّعه للاتنين */
await p.evaluate((id) => document.querySelector(`[data-act="restore"][data-id="${id}"]`).click(), usedName.id);
await new Promise(r=>setTimeout(r,200));
const afterRestore = await p.evaluate((id) => ({
  hidden: (state.hiddenWorkers||[]).includes(id),
  inSettings: [...document.querySelectorAll('.mng-row[data-id]')].some(r => r.dataset.id === id && !r.querySelector('[data-act="restore"]')),
  inChips: (() => { closeSheet(); const w=document.getElementById('worker'); w.focus(); renderWorkerSuggest(); return [...document.querySelectorAll('#worker-suggest .wc-name')].some(e => e.dataset.w === state.workers.find(x=>x.id===id).name); })()
}), usedName.id);
assert.equal(afterRestore.hidden,false,'«رجّع» شال الخفي');
assert.equal(afterRestore.inSettings,true,'الاسم رجع لقايمة الإعدادات');
assert.equal(afterRestore.inChips,true,'الاسم رجع للشيبس');
/* (ج) حذف اسم غير مستخدم من الإعدادات: يختفي من الشيبس */
const spare = await p.evaluate(() => {
  const used = new Set(state.rows.map(r => r.worker));
  const w = state.workers.find(x => !used.has(x.id));
  settings();
  const row = document.querySelector(`.mng-row[data-id="${w.id}"] [data-act="del"]`);
  row.click();
  return {id:w.id, name:w.name};
});
await new Promise(r=>setTimeout(r,200));
assert.equal(await p.evaluate(()=>!!document.getElementById('delw-yes')),true,'حذف من الإعدادات بيستخدم نفس التأكيد');
assert.ok((await p.evaluate(()=>document.getElementById('sheet-content').textContent)).includes('تحذف الاسم ده'),'نفس نص التأكيد');
await p.evaluate(()=>document.getElementById('delw-yes').click());
await new Promise(r=>setTimeout(r,250));
const afterSetDel = await p.evaluate((id) => ({
  gone: !state.workers.some(w => w.id === id),
  inSettings: [...document.querySelectorAll('.mng-row[data-id]')].some(r => r.dataset.id === id),
  inChips: (() => { closeSheet(); const w=document.getElementById('worker'); w.focus(); renderWorkerSuggest(); return [...document.querySelectorAll('#worker-suggest .wc-name')].some(e => e.dataset.w === state.workers.find(x=>x.id===id)?.name); })()
}), spare.id);
assert.equal(afterSetDel.gone,true,'الاسم غير المستخدم اتشال خالص');
assert.equal(afterSetDel.inSettings,false,'مش في الإعدادات');
assert.equal(afterSetDel.inChips,false,'مش في الشيبس');
/* (د) تعديل الاسم في الإعدادات يظهر في الشيبس */
const renamed = await p.evaluate(() => {
  const w = state.workers[0];
  settings();
  document.querySelector(`.mng-row[data-id="${w.id}"] [data-act="rename"]`).click();
  const inp = document.getElementById('ren-input'); inp.value = 'اسم معدل ' + w.name;
  document.getElementById('ren-save').click();
  return {id:w.id, name:'اسم معدل ' + w.name};
});
await new Promise(r=>setTimeout(r,250));
const afterRename = await p.evaluate((r) => {
  closeSheet();
  const w = document.getElementById('worker'); w.focus(); renderWorkerSuggest();
  const names = [...document.querySelectorAll('#worker-suggest .wc-name')].map(e => e.dataset.w);
  return {stored: state.workers.find(x=>x.id===r.id).name, inChips: names.includes(r.name), settingsName: (()=>{ settings(); const el=document.querySelector(`.mng-row[data-id="${r.id}"] .mng-name`); const t=el?el.textContent:''; closeSheet(); return t; })()};
}, renamed);
assert.equal(afterRename.stored,renamed.name,'الاسم اتعدل في المخزن');
assert.equal(afterRename.inChips,true,'الشيبس بيقرأ الاسم الجديد');
assert.ok(afterRename.settingsName.includes(renamed.name),'الإعدادات بتقرأ الاسم الجديد: ' + afterRename.settingsName);
/* (هـ) نفس المخزن: قايمة العمال في الإعدادات = state.workers */
const sameStore = await p.evaluate(() => {
  settings();
  const wb = [...document.querySelectorAll('.set-block')].find(b => (b.querySelector('h2')||{}).textContent?.trim() === 'العمال');
  const ids = wb ? [...wb.querySelectorAll('.mng-row[data-id]')].map(r => r.dataset.id) : [];
  closeSheet();
  const hidden = state.hiddenWorkers || [];
  const expected = state.workers.filter(w => !hidden.includes(w.id)).map(w => w.id);
  return {ids, expected};
});
assert.deepEqual(sameStore.ids, sameStore.expected, 'قايمة العمال = state.workers (بدون المتشال)');
console.log('12d workers: chips + settings share one store OK');

/* 12e التابات: «تسجيل جديد» + ترتيب صفوف العمال في كارت الميدان */
const tabInfo = await p.evaluate(() => {
  const b = document.getElementById('tab-bench');
  const h2 = document.querySelector('#bench .card-heading h2');
  const hint = document.querySelector('#bench .card-heading p');
  const style = getComputedStyle(b);
  return {label: b.textContent.trim(), heading: h2.textContent.trim(), hint: hint.textContent.trim(),
    scroll: b.scrollWidth, client: b.clientWidth, font: style.fontSize,
    tabs: [...document.querySelectorAll('.tabs button')].map(x => ({t:x.textContent.trim(), w: Math.round(x.getBoundingClientRect().width), clip: x.scrollWidth > x.clientWidth + 1, icon: !!x.querySelector('svg')})),
    h2Lines: Math.round(h2.getBoundingClientRect().height / parseFloat(getComputedStyle(h2).lineHeight)),
    h2H: Math.round(h2.getBoundingClientRect().height),
    h2Clip: h2.scrollWidth > h2.clientWidth + 1,
    h2W: Math.round(h2.getBoundingClientRect().width),
    cardW: Math.round(document.querySelector('#bench .card').getBoundingClientRect().width)};
});
assert.equal(tabInfo.label,'تسجيل الخام','تاب «تسجيل الخام»: ' + tabInfo.label);
assert.equal(tabInfo.heading,'تسجيل الخام من ميدان العمل','عنوان الكارت');
assert.ok(tabInfo.h2Lines === 1, 'العنوان في سطر واحد: ' + tabInfo.h2Lines + ' (' + tabInfo.h2H + 'px)');
assert.ok(tabInfo.hint.includes('نوع الخام') && tabInfo.hint.indexOf('العامل') < tabInfo.hint.indexOf('الميدان'),'السطر التوضيحي بيمشي على ترتيب الحقول: ' + tabInfo.hint);
assert.ok(tabInfo.scroll <= tabInfo.client + 1, 'التاب مش مقصوص: scroll=' + tabInfo.scroll + ' client=' + tabInfo.client);
const widths = tabInfo.tabs.map(t => t.w);
assert.ok(Math.max(...widths) - Math.min(...widths) <= 2, 'التلات تابات بنفس العرض: ' + JSON.stringify(tabInfo.tabs));
assert.ok(tabInfo.tabs.every(t => !t.clip && t.icon), 'مفيش تابات مقصوصة والأيقونات زي ما هي: ' + JSON.stringify(tabInfo.tabs));
assert.ok(!tabInfo.h2Clip, 'العنوان مش مقصوص');
console.log('12e tab label', JSON.stringify(tabInfo.tabs));

/* ثلاث صفوف زي اللي في الصورة، والأقدم مش الأكبر كمية */
await p.evaluate(() => {
  const t = state.types[0].id, b = state.benches[0].id;
  const mk = (name, tons, at, i) => ({id:'ws'+i, type:t, bench:b, worker:'wr'+i, tons, qualities:[], at});
  const ws = ['مشرف ب','فني ج','عامل أ'].map((name,i)=>({id:'wr'+i, name}));
  state = {...state, workers: ws, hiddenWorkers: [], rows: [mk('مشرف ب',220,1000,0), mk('فني ج',180,3000,1), mk('عامل أ',150,2000,2)], workerSort:'oldest'};
  saveState(state);
  state.last.type = t; state.last.bench = b;
  expandedAreas.clear(); expandedAreas.add(t+'|'+b);
  renderAll();
});
await new Promise(r=>setTimeout(r,200));
const order = () => p.evaluate(() => [...document.querySelectorAll('#benches-view .area-rows .bench-row .row-worker')].map(e=>e.textContent.trim()));
const chipNow = () => p.evaluate(() => {
  const c = document.querySelector('#benches-view .sort-chip');
  const r = c.getBoundingClientRect();
  return {text:c.textContent.trim(), sort:c.dataset.sort, w:Math.round(r.width), h:Math.round(r.height), scroll:c.scrollWidth, client:c.clientWidth,
    count: document.querySelector('#benches-view .bl-count').textContent.trim(), tons: document.querySelector('#benches-view .bl-tons').textContent.trim(),
    cardTons: document.querySelector('#benches-view .type-top strong').textContent.trim(),
    chips: document.querySelectorAll('#benches-view .sort-chip').length};
});
const oldestOrder = await order();
assert.deepEqual(oldestOrder, ['مشرف ب','عامل أ','فني ج'], 'الافتراضي الأقدم: ' + oldestOrder.join(' | '));
const c0 = await chipNow();
assert.equal(c0.text,'الأقدم','الشيب بيقول الحالة الافتراضية');
assert.equal(c0.sort,'oldest','الحالة الافتراضية oldest');
assert.ok(c0.scroll <= c0.client + 1,'الشيب مش مقصوص: ' + JSON.stringify(c0));
assert.equal(c0.count,'٣ عامل','عدد العمال زي ما هو');
assert.equal(c0.tons,'٥٥٠ طن','إجمالي الميدان زي ما هو');
await p.evaluate(() => document.querySelector('#benches-view .sort-chip').click());
await new Promise(r=>setTimeout(r,200));
const o1 = await order();
assert.deepEqual(o1, ['مشرف ب','فني ج','عامل أ'], 'اللفة التانية = الأكبر كمية: ' + o1.join(' | '));
const c1 = await chipNow();
assert.equal(c1.text,'الأكبر كمية','الحالة التانية');
assert.ok(c1.scroll <= c1.client + 1,'«الأكبر كمية» مش مقصوص: ' + JSON.stringify(c1));
assert.equal(c1.count,'٣ عامل','العدد ما اتأثرش بالترتيب');
assert.equal(c1.tons,'٥٥٠ طن','إجمالي الميدان ما اتأثرش بالترتيب');
assert.equal(c1.cardTons,c0.cardTons,'إجمالي نوع الخام ما اتأثرش');
await p.evaluate(() => document.querySelector('#benches-view .sort-chip').click());
await new Promise(r=>setTimeout(r,200));
const o2 = await order();
assert.deepEqual(o2, ['فني ج','عامل أ','مشرف ب'], 'اللفة التالتة = الأحدث: ' + o2.join(' | '));
assert.equal((await chipNow()).text,'الأحدث','الحالة التالتة');
await p.evaluate(() => document.querySelector('#benches-view .sort-chip').click());
await new Promise(r=>setTimeout(r,200));
const o3 = await order();
assert.deepEqual(o3, ['مشرف ب','عامل أ','فني ج'], 'اللفة رجعت للأقدم: ' + o3.join(' | '));
assert.equal((await chipNow()).sort,'oldest','اللفة قفلت على oldest');
/* بيتحفظ بعد ما التطبيق يقفل ويفتح */
await p.evaluate(() => { state = {...state, workerSort:'newest'}; saveState(state); renderBenches(); });
assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('ore')).workerSort),'newest','الترتيب اتحفظ في التخزين');
assert.equal(await p.evaluate(() => normalizeState(JSON.parse(localStorage.getItem('ore'))).workerSort),'newest','الترتيب بيرجع بعد إعادة التحميل');
assert.equal(await p.evaluate(() => normalizeState({}).workerSort),'oldest','التثبيت الجديد بيبدأ بالأقدم');
/* 12ز الإكسل بيطلع بنفس ترتيب الكارت في الحالات التلاتة */
const sheetOrderFn = `(benchName, typeName) => {
  const wb = buildWorkbook();
  const aoa = XLSX.utils.sheet_to_json(wb.Sheets[typeName], {header:1, blankrows:false});
  for(let r=0;r<aoa.length;r++){
    const row = aoa[r]||[];
    for(let c=0;c<row.length;c++){
      if(String(row[c]||'').trim() === benchName){
        const names = [];
        for(let rr=r+1; rr<aoa.length; rr++){
          const v = String((aoa[rr]||[])[c]||'').trim();
          if(!v || v === 'اجمالي') break;
          if(v === 'اسم العامل') continue;
          names.push(v);
        }
        return names;
      }
    }
  }
  return null;
}`;
const exportBoth = async (mode) => p.evaluate(`(() => {
  state = {...state, workerSort:'${mode}'}; saveState(state); renderAll();
  const sheetOrder = ${sheetOrderFn};
  const typeName = state.types[0].name, benchName = state.benches[0].name;
  const wb = buildWorkbook();
  const det = XLSX.utils.sheet_to_json(wb.Sheets['التفاصيل'], {header:1, blankrows:false});
  const detNames = det.slice(1).filter(r => String(r[0]||'').trim() === benchName).map(r => String(r[2]).trim());
  const tot = XLSX.utils.sheet_to_json(wb.Sheets['الإجماليات'], {header:1, blankrows:false}).find(r => r && String(r[0]).trim() === typeName);
  const block = XLSX.utils.sheet_to_json(wb.Sheets[typeName], {header:1, blankrows:false});
  const totalRow = block.find(r => r && String(r[0]||'').trim() === 'اجمالي ' + typeName);
  return {block: sheetOrder(benchName, typeName), detail: detNames,
    typeTotal: tot ? Number(tot[1]) : null, sheetTotal: totalRow ? Number(totalRow[1]) : null,
    columns: det[0]};
})()`);
const exOldest = await exportBoth('oldest');
assert.deepEqual(exOldest.block, ['مشرف ب','عامل أ','فني ج'], 'الإكسل بالأقدم زي الكارت: ' + JSON.stringify(exOldest.block));
assert.deepEqual(exOldest.detail, ['مشرف ب','عامل أ','فني ج'], 'شيت التفاصيل بالأقدم: ' + JSON.stringify(exOldest.detail));
assert.equal(exOldest.typeTotal, 550, 'إجمالي النوع في شيت الإجماليات: ' + exOldest.typeTotal);
assert.equal(exOldest.sheetTotal, 550, 'إجمالي آخر شيت النوع: ' + exOldest.sheetTotal);
assert.deepEqual(exOldest.columns, ['الميدان','نوع الخام','العامل','الكمية (طن)','الجودة','آخر تعديل'], 'الأعمدة زي ما هي');
const exTons = await exportBoth('tons');
assert.deepEqual(exTons.block, ['مشرف ب','فني ج','عامل أ'], 'الإكسل بالأكبر كمية زي الكارت: ' + JSON.stringify(exTons.block));
assert.deepEqual(exTons.detail, ['مشرف ب','فني ج','عامل أ'], 'شيت التفاصيل بالأكبر كمية: ' + JSON.stringify(exTons.detail));
assert.equal(exTons.typeTotal, 550, 'إجمالي النوع ما اتغيرش بالترتيب: ' + exTons.typeTotal);
const exNewest = await exportBoth('newest');
assert.deepEqual(exNewest.block, ['فني ج','عامل أ','مشرف ب'], 'الإكسل بالأحدث زي الكارت: ' + JSON.stringify(exNewest.block));
assert.deepEqual(exNewest.detail, ['فني ج','عامل أ','مشرف ب'], 'شيت التفاصيل بالأحدث: ' + JSON.stringify(exNewest.detail));
assert.equal(exNewest.sheetTotal, 550, 'الإجمالي ما اتغيرش في الحالات التلاتة');
console.log('12f worker sort in area cards OK');

/* 12س الضغط على الفراغ برة الشيت بيقفله، من غير ما يختار حاجة بالغلط */
const tapXY = async (x,y) => { await p.touchscreen.tap(x,y); await new Promise(r=>setTimeout(r,220)); };
const sheetState = () => p.evaluate(() => ({open: document.getElementById('sheet').open, title: document.getElementById('sheet-title').textContent.trim(),
  pick: (document.getElementById('bench-pick-label')||{}).textContent}));
/* (أ) قايمة ميدان العمل: الضغط برة يقفل وما يغيّرش الميدان */
await p.evaluate(() => { show('bench'); closeSheet(); });
await new Promise(r=>setTimeout(r,150));
const beforePick = await p.evaluate(() => ({bench: state.last.bench, label: document.getElementById('bench-pick-label').textContent.trim()}));
await tap(p,'#bench-pick');
await new Promise(r=>setTimeout(r,80));
assert.equal((await sheetState()).open, true, 'القايمة فتحت بالضغط على الصف (وما قفلتش لوحدها)');
await tapXY(200, 40);
const afterBackdrop = await sheetState();
assert.equal(afterBackdrop.open, false, 'الضغط برة الشيت قفله');
const afterPickState = await p.evaluate(() => ({bench: state.last.bench, label: document.getElementById('bench-pick-label').textContent.trim()}));
assert.equal(afterPickState.bench, beforePick.bench, 'الميدان ما اتغيرش بالضغط برة');
assert.equal(afterPickState.label, beforePick.label, 'اللي مكتوب على الصف ما اتغيرش');
/* (ب) الاختيار من القايمة لسه شغال بعد كده */
await tap(p,'#bench-pick');
await new Promise(r=>setTimeout(r,150));
await tap(p,'#sheet-content .menu-row:not(.is-on)');
const picked = await sheetState();
assert.equal(picked.open, false, 'الشيت قفل بعد اختيار ميدان');
assert.ok(picked.pick && picked.pick !== beforePick.label, 'الميدان اتغير من القايمة: ' + picked.pick);
/* (ج) شيت التعديل: الضغط برة يقفل وما يعدلش الصف */
await p.evaluate(() => { show('benches'); const k = state.types[0].id + '|' + state.benches[0].id; expandedAreas.add(k); renderBenches(); });
await new Promise(r=>setTimeout(r,200));
const rowBefore = await p.evaluate(() => JSON.stringify(state.rows.map(r => [r.id, r.tons])));
await tap(p,'#benches-view [data-edit]');
await p.waitForSelector('#edit-tons');
await fill(p,'#edit-tons','777');
await tapXY(200, 40);
assert.equal((await sheetState()).open, false, 'شيت التعديل اتقفل بالضغط برة');
assert.equal(await p.evaluate(() => JSON.stringify(state.rows.map(r => [r.id, r.tons]))), rowBefore, 'الضغط برة ما حفظش التعديل');
/* (د) تأكيد حذف الاسم من الإعدادات: الضغط برة = إلغاء، ويرجع للإعدادات */
await p.evaluate(() => { settings(); });
await new Promise(r=>setTimeout(r,200));
const workersBeforeBackdrop = await p.evaluate(() => state.workers.length);
await p.evaluate(() => {
  const wb = [...document.querySelectorAll('.set-block')].find(b => (b.querySelector('h2')||{}).textContent?.trim() === 'العمال');
  const b = wb && wb.querySelector('.mng-row [data-act="del"]');
  if(b) b.click();
});
await new Promise(r=>setTimeout(r,200));
assert.equal(await p.evaluate(()=>!!document.getElementById('delw-yes') || !!document.getElementById('del2-yes')), true, 'تأكيد الحذف فتح');
await tapXY(200, 40);
const backToSettings = await p.evaluate(() => ({open: document.getElementById('sheet').open, title: document.getElementById('sheet-title').textContent.trim(),
  rows: state.rows.length, workers: state.workers.length}));
assert.equal(backToSettings.open, true, 'رجعت للإعدادات مش اتقفلت خالص');
assert.equal(backToSettings.title, 'الإعدادات', 'العنوان رجع الإعدادات: ' + backToSettings.title);
assert.equal(backToSettings.workers, workersBeforeBackdrop, 'ما اتحذفش اسم بالضغط برة');
/* (هـ) X لسه شغال */
await tap(p,'#sheet-close');
assert.equal((await sheetState()).open, false, 'زرار X لسه بيقفل');
console.log('12s backdrop tap closes sheets OK');

/* 12ص مفيش طي خلاص: كل الكروت مفتوحة على طول، بنوع واحد أو بأكتر */
const noFold = await p.evaluate(() => {
  const t = state.types[0].id;
  const keep = state.rows.filter(r => r.type === t);
  state = {...state, rows: keep, workerSort:'oldest'};
  saveState(state); expandedAreas.clear(); show('benches');
  const card = document.querySelector('#benches-view .type-card');
  return {cards: document.querySelectorAll('#benches-view .type-card').length,
    carets: document.querySelectorAll('#benches-view .bl-caret').length,
    toggles: document.querySelectorAll('#benches-view [data-toggle]').length,
    statics: document.querySelectorAll('#benches-view .bench-line.is-static').length,
    rowsShown: card.querySelectorAll('.area-rows .bench-row').length,
    rowsSaved: keep.length,
    chip: (card.querySelector('.sort-chip')||{}).textContent,
    chipInTop: !!card.querySelector('.type-top .sort-chip')};
});
assert.equal(noFold.cards,1,'كارت واحد');
assert.equal(noFold.carets,0,'مفيش سهم طي');
assert.equal(noFold.toggles,0,'مفيش زرار طي');
assert.ok(noFold.statics >= 1,'صفوف الميدان ثابتة');
assert.equal(noFold.rowsShown, noFold.rowsSaved,'كل الصفوف ظاهرة من غير ما يفتح حاجة: ' + noFold.rowsShown + '/' + noFold.rowsSaved);
assert.equal(noFold.chip,'الأقدم','شيب الترتيب في الهيدر');
assert.equal(noFold.chipInTop,true,'الشيب في هيدر الكارت مع اسم النوع والإجمالي');
const tapStatic = await p.evaluate(() => {
  const line = document.querySelector('#benches-view .bench-line.is-static');
  const before = document.querySelectorAll('#benches-view .area-rows .bench-row').length;
  line.click();
  return {before, after: document.querySelectorAll('#benches-view .area-rows .bench-row').length};
});
assert.equal(tapStatic.after, tapStatic.before,'الضغط على صف الميدان ما بيطويش حاجة');
/* نوعين: برضه مفيش طي وكل الصفوف ظاهرة */
const multiNoFold = await p.evaluate(() => {
  const t2 = state.types[1].id, b = state.benches[0].id;
  state = {...state, rows: state.rows.concat([{id:'wsx', type:t2, bench:b, worker:state.workers[0].id, tons:70, qualities:[], at:5000}])};
  saveState(state); expandedAreas.clear(); renderBenches();
  return {cards: document.querySelectorAll('#benches-view .type-card').length,
    carets: document.querySelectorAll('#benches-view .bl-caret').length,
    toggles: document.querySelectorAll('#benches-view [data-toggle]').length,
    chips: document.querySelectorAll('#benches-view .type-top .sort-chip').length,
    rowsShown: document.querySelectorAll('#benches-view .area-rows .bench-row').length,
    rowsSaved: state.rows.length};
});
assert.equal(multiNoFold.cards,2,'كارتين لما فيه نوعين');
assert.equal(multiNoFold.carets,0,'مفيش طي في حالة النوعين');
assert.equal(multiNoFold.toggles,0,'مفيش زرار طي في حالة النوعين');
assert.equal(multiNoFold.chips,2,'شيب الترتيب في هيدر كل كارت');
assert.equal(multiNoFold.rowsShown, multiNoFold.rowsSaved,'كل الصفوف ظاهرة في الكارتين: ' + multiNoFold.rowsShown + '/' + multiNoFold.rowsSaved);
console.log('12ص no fold anywhere OK');

/* 12ط تنبيه الاسم المكرر أو القريب */
await p.evaluate(() => {
  const names = ['مشرف ب','فني ج','عامل أ'];
  state = {...state, workers: names.map((name,i)=>({id:'wn'+i,name})), hiddenWorkers:[], rows:[]};
  saveState(state); show('bench');
  const w = document.getElementById('worker'); w.value=''; w.dispatchEvent(new Event('input',{bubbles:true}));
});
await new Promise(r=>setTimeout(r,200));
const warnNow = () => p.evaluate(() => {
  const b = document.getElementById('worker-warn');
  return {shown: !b.hidden, text: b.textContent.trim(), chip: (b.querySelector('.nw-name')||{}).textContent};
});
/* (أ) مكرر بالظبط */
await fill(p,'#worker','عامل أ');
await new Promise(r=>setTimeout(r,150));
const wExact = await warnNow();
assert.equal(wExact.shown,true,'تحذير المكرر ظهر');
assert.ok(wExact.text.includes('الاسم ده متسجل قبل كده'),'نص المكرر: ' + wExact.text);
assert.equal(wExact.chip,'عامل أ','شيب الاسم الموجود');
await tap(p,'#worker-warn [data-nw="use"]');
await new Promise(r=>setTimeout(r,150));
const used = await p.evaluate(() => ({val: document.getElementById('worker').value, hidden: document.getElementById('worker-warn').hidden}));
assert.equal(used.val,'عامل أ','الشيب حط الاسم');
assert.equal(used.hidden,true,'التحذير اتقفل بعد اختيار الاسم الموجود');
/* (ب) قريب: همزات ومسافة زيادة وتاء مربوطة */
await fill(p,'#worker','فني ج');
await new Promise(r=>setTimeout(r,150));
const wHamza = await warnNow();
assert.equal(wHamza.shown,true,'الهمزات بتتحسب نفس الاسم');
assert.ok(wHamza.text.includes('الاسم ده متسجل قبل كده'),'نص الهمزة: ' + wHamza.text);
await fill(p,'#worker','عامل أه');
await new Promise(r=>setTimeout(r,150));
const wNear = await warnNow();
assert.equal(wNear.shown,true,'الاسم القريب ظهر');
assert.ok(wNear.text.includes('في اسم قريب منه'),'نص القريب: ' + wNear.text);
assert.equal(wNear.chip,'عامل أ','أقرب اسم هو عامل أ: ' + wNear.chip);
/* (ج) اسم بعيد: مفيش تحذير */
await fill(p,'#worker','زائر');
await new Promise(r=>setTimeout(r,150));
assert.equal((await warnNow()).shown,false,'الاسم البعيد ما بيديش تحذير');
/* (د) تحذير مش منع: الحفظ بيمشي والاسم بيبقى مدخل لوحده */
await fill(p,'#worker','عامل أه');
await fill(p,'#tons','10');
await new Promise(r=>setTimeout(r,150));
assert.equal((await warnNow()).shown,true,'التحذير لسه ظاهر قبل الحفظ');
await tap(p,'#add-row');
await new Promise(r=>setTimeout(r,250));
const afterNearSave = await p.evaluate(() => ({
  rows: state.rows.length,
  names: state.workers.map(w => w.name),
  warnHidden: document.getElementById('worker-warn').hidden
}));
assert.equal(afterNearSave.rows,1,'الصف اتحفظ رغم التحذير');
assert.ok(afterNearSave.names.includes('عامل أ') && afterNearSave.names.includes('عامل أه'),'الاسمين موجودين كمدخلين: ' + afterNearSave.names.join(' | '));
assert.equal(afterNearSave.warnHidden,true,'التحذير اختفى بعد الحفظ');
/* (هـ) شيت التعديل: ما بيحذرش على اسم الصف نفسه */
await p.evaluate(() => { show('benches'); const k = state.types[0].id+'|'+state.benches[0].id; expandedAreas.add(k); renderBenches(); });
await new Promise(r=>setTimeout(r,200));
await tap(p,'#benches-view [data-edit]');
await p.waitForSelector('#edit-worker');
const editWarnOwn = await p.evaluate(() => ({hidden: document.getElementById('edit-worker-warn').hidden, text: document.getElementById('edit-worker-warn').textContent.trim()}));
assert.equal(editWarnOwn.hidden,true,'اسم الصف نفسه ما بيديش تحذير: ' + editWarnOwn.text);
await fill(p,'#edit-worker','عامل أ');
await new Promise(r=>setTimeout(r,150));
const editWarnDup = await p.evaluate(() => ({hidden: document.getElementById('edit-worker-warn').hidden, text: document.getElementById('edit-worker-warn').textContent.trim(), chip:(document.querySelector('#edit-worker-warn .nw-name')||{}).textContent}));
assert.equal(editWarnDup.hidden,false,'اسم تاني في شيت التعديل بيدّي تحذير');
assert.equal(editWarnDup.chip,'عامل أ','شيب الاسم في شيت التعديل');
assert.equal(await p.evaluate(()=>[...document.querySelectorAll('#edit-worker-warn button')].map(e=>e.textContent.trim()).join('|')),'استبدال|تعديل الاسم','الزرارين في شيت التعديل');
/* قريب من اسم التسجيل نفسه: بيحذر برضه */
await fill(p,'#edit-worker','عامل أج');
await new Promise(r=>setTimeout(r,180));
const editWarnNearOwn = await p.evaluate(() => ({hidden: document.getElementById('edit-worker-warn').hidden, chip:(document.querySelector('#edit-worker-warn .nw-name')||{}).textContent}));
assert.equal(editWarnNearOwn.hidden,false,'قريب من اسم الصف نفسه بيحذر');
assert.ok(['عامل أ','عامل أه'].includes(editWarnNearOwn.chip),'بينبه على أقرب اسم: ' + editWarnNearOwn.chip);
/* الاسم نفسه بالظبط: مفيش تحذير */
await fill(p,'#edit-worker','عامل أه');
await new Promise(r=>setTimeout(r,180));
assert.equal(await p.evaluate(()=>document.getElementById('edit-worker-warn').hidden),true,'الاسم نفسه ما بيديش تحذير');
await tap(p,'#edit-cancel');
await new Promise(r=>setTimeout(r,150));
/* (و) نفس التحذير عند إضافة نوع خام وميدان */
await p.evaluate(() => { settings(); });
await new Promise(r=>setTimeout(r,250));
await fill(p,'#new-type','خام 11');
await new Promise(r=>setTimeout(r,150));
const typeWarn = await p.evaluate(() => ({hidden: document.getElementById('warn-type').hidden, text: document.getElementById('warn-type').textContent.trim(), chip:(document.querySelector('#warn-type .nw-name')||{}).textContent, first: state.types[0].name}));
assert.equal(typeWarn.hidden,false,'تحذير النوع القريب');
assert.equal(typeWarn.chip, typeWarn.first, 'شيب النوع القريب: ' + typeWarn.chip);
await fill(p,'#new-bench','ميدان أه');
await new Promise(r=>setTimeout(r,150));
const benchWarn = await p.evaluate(() => ({hidden: document.getElementById('warn-bench').hidden, text: document.getElementById('warn-bench').textContent.trim(), chip:(document.querySelector('#warn-bench .nw-name')||{}).textContent}));
assert.equal(benchWarn.hidden,false,'تحذير الميدان القريب: ' + benchWarn.text);
assert.ok(!!benchWarn.chip,'شيب الميدان القريب');
await fill(p,'#new-bench','ميدان جديد تماما');
await new Promise(r=>setTimeout(r,150));
assert.equal(await p.evaluate(()=>document.getElementById('warn-bench').hidden),true,'اسم ميدان بعيد ما بيديش تحذير');
await p.evaluate(() => { closeSheet(); });

/* 12ظ «تعديل الاسم»: بيغير الاسم في القايمة وفي كل التسجيلات، وما بيعملش اسمين */
await p.evaluate(() => {
  const names = ['عامل أ','مشرف ب'];
  const t = state.types[0].id, b = state.benches[0].id;
  state = {...state, workers: names.map((name,i)=>({id:'wr'+i,name})), hiddenWorkers:[], rows:[{id:'rr1', type:t, bench:b, worker:'wr0', tons:25, qualities:[], at:1000}]};
  saveState(state); show('bench');
  const w = document.getElementById('worker'); w.value=''; w.dispatchEvent(new Event('input',{bubbles:true}));
});
await new Promise(r=>setTimeout(r,200));
await fill(p,'#worker','عامل أه');
await new Promise(r=>setTimeout(r,180));
const twoBtns = await p.evaluate(() => {
  const b = document.getElementById('worker-warn');
  return {use: (b.querySelector('[data-nw="use"]')||{}).textContent, ren: (b.querySelector('[data-nw="rename"]')||{}).textContent, name: (b.querySelector('.nw-name')||{}).textContent};
});
assert.equal(twoBtns.use,'استبدال','زرار استبدال: ' + twoBtns.use);
assert.equal(twoBtns.ren,'تعديل الاسم','زرار تعديل الاسم: ' + twoBtns.ren);
assert.equal(twoBtns.name,'عامل أ','الاسم الموجود ظاهر');
await tap(p,'#worker-warn [data-nw="rename"]');
await new Promise(r=>setTimeout(r,250));
const conf = await p.evaluate(() => ({open:document.getElementById('sheet').open, text:document.getElementById('sheet-content').textContent.replace(/\s+/g,' ').trim(), title:document.getElementById('sheet-title').textContent.trim()}));
assert.equal(conf.open,true,'تأكيد تعديل الاسم فتح');
assert.equal(conf.title,'تعديل الاسم','عنوان التأكيد');
assert.ok(conf.text.includes('عامل أ') && conf.text.includes('عامل أه'),'التأكيد فيه الاسمين: ' + conf.text.slice(0,90));
await tap(p,'#rn-no');
await new Promise(r=>setTimeout(r,200));
const afterCancel = await p.evaluate(() => ({names: state.workers.map(w=>w.name), rowWorker: workerName(state.rows[0].worker)}));
assert.deepEqual(afterCancel.names, ['عامل أ','مشرف ب'],'«إلغاء» ما غيّرش حاجة');
assert.equal(afterCancel.rowWorker,'عامل أ','الصف زي ما هو');
/* التأكيد للمرة التانية */
await fill(p,'#worker','عامل أه');
await new Promise(r=>setTimeout(r,180));
await tap(p,'#worker-warn [data-nw="rename"]');
await new Promise(r=>setTimeout(r,250));
await tap(p,'#rn-yes');
await new Promise(r=>setTimeout(r,300));
const afterRenameWarn = await p.evaluate(() => ({
  names: state.workers.map(w => w.name),
  count: state.workers.length,
  rowWorker: workerName(state.rows[0].worker),
  warnHidden: document.getElementById('worker-warn').hidden,
  field: document.getElementById('worker').value,
  chips: (() => { const w=document.getElementById('worker'); w.value=''; w.focus(); renderWorkerSuggest(); return [...document.querySelectorAll('#worker-suggest .wc-name')].map(e=>e.dataset.w); })(),
  settingsNames: (() => { settings(); const wb=[...document.querySelectorAll('.set-block')].find(b=>(b.querySelector('h2')||{}).textContent?.trim()==='العمال'); const out=[...wb.querySelectorAll('.mng-name')].map(e=>e.textContent.trim()); closeSheet(); return out; })()
}));
assert.deepEqual(afterRenameWarn.names, ['عامل أه','مشرف ب'],'الاسم اتعدل في القايمة: ' + afterRenameWarn.names.join(' | '));
assert.equal(afterRenameWarn.count,2,'ما بقاش فيه اسمين متفرقين');
assert.equal(afterRenameWarn.rowWorker,'عامل أه','الصف القديم خد الاسم الجديد');
assert.ok(afterRenameWarn.chips.includes('عامل أه'),'الشيبس فيها الاسم الجديد: ' + afterRenameWarn.chips.join(' | '));
assert.ok(afterRenameWarn.settingsNames.some(t => t.startsWith('عامل أه')),'الإعدادات فيها الاسم الجديد: ' + afterRenameWarn.settingsNames.join(' | '));
/* تعديل الاسم لنفس الاسم: مرفوض وبيقول زي ما هو */
await fill(p,'#worker','عامل أه');
await new Promise(r=>setTimeout(r,180));
await tap(p,'#worker-warn [data-nw="rename"]');
await new Promise(r=>setTimeout(r,250));
const afterSame = await p.evaluate(() => ({names: state.workers.map(w=>w.name), toast: document.getElementById('toast').textContent.trim(), sheetOpen: document.getElementById('sheet').open}));
assert.deepEqual(afterSame.names, ['عامل أه','مشرف ب'],'ما حصلش تغيير');
assert.ok(afterSame.toast.includes('زي ما هو'),'رسالة واضحة: ' + afterSame.toast);
assert.equal(afterSame.sheetOpen,false,'ما فتحش تأكيد لتغيير ملهوش لازمة');
await p.evaluate(() => { closeSheet(); });
/* نفس الزرارين على نوع خام */
await p.evaluate(() => { settings(); });
await new Promise(r=>setTimeout(r,250));
await fill(p,'#new-type','خام 11');
await new Promise(r=>setTimeout(r,180));
await tap(p,'#warn-type [data-nw="rename"]');
await new Promise(r=>setTimeout(r,250));
const typeConf = await p.evaluate(() => ({open:document.getElementById('sheet').open, title:document.getElementById('sheet-title').textContent.trim(), text:document.getElementById('sheet-content').textContent.replace(/\s+/g,' ').trim()}));
assert.equal(typeConf.open,true,'تأكيد تعديل النوع فتح');
assert.ok(typeConf.text.includes('خام 1'),'التأكيد فيه اسم النوع');
await tap(p,'#rn-yes');
await new Promise(r=>setTimeout(r,300));
const typeRenamed = await p.evaluate(() => ({types: state.types.map(t=>t.name), sheetTitle: document.getElementById('sheet-title').textContent.trim(), cards: (()=>{ show('benches'); return [...document.querySelectorAll('#benches-view .type-top h2')].map(e=>e.textContent.trim()); })()}));
assert.ok(typeRenamed.types.includes('خام 11'),'النوع اتعدل: ' + typeRenamed.types.join(' | '));
assert.equal(typeRenamed.sheetTitle,'الإعدادات','رجعت للإعدادات بعد التعديل');
assert.ok(typeRenamed.cards.includes('خام 11'),'كارت النوع في ميادين العمل اتحدث: ' + typeRenamed.cards.join(' | '));
await p.evaluate(() => { closeSheet(); });
console.log('12ظ rename from warning OK');
console.log('12ط duplicate name warning OK');

/* 12ع تأكيد «تم الحفظ» بعد كل تسجيل */
await p.evaluate(() => {
  const names = ['عامل أ','مشرف ب'];
  state = {...state, workers: names.map((n,i)=>({id:'wf'+i,name:n})), hiddenWorkers:[], rows:[]};
  saveState(state); show('bench');
});
await new Promise(r=>setTimeout(r,200));
const flashState = () => p.evaluate(() => {
  const f = document.getElementById('saved-flash');
  const s = document.getElementById('add-summary');
  const r = f.getBoundingClientRect(), sr = s.getBoundingClientRect();
  return {hidden: f.hidden, text: f.textContent.trim(), inView: r.top >= 0 && r.bottom <= innerHeight,
    belowButton: r.top >= document.getElementById('add-row').getBoundingClientRect().bottom - 1,
    summaryBelow: sr.top >= r.bottom - 1, summary: s.textContent.trim(),
    focus: document.activeElement ? document.activeElement.id : ''};
});
await fill(p,'#worker','عامل أ');
await fill(p,'#tons','12');
await tap(p,'#add-row');
await new Promise(r=>setTimeout(r,250));
const f1 = await flashState();
assert.equal(f1.hidden,false,'«تم الحفظ» ظهر بعد التسجيل');
assert.equal(f1.text,'تم الحفظ','نص التأكيد');
assert.equal(f1.inView,true,'التأكيد في الشاشة');
assert.equal(f1.belowButton,true,'التأكيد تحت زرار الحفظ');
assert.equal(f1.summaryBelow,true,'سطر الملخص تحت التأكيد');
assert.ok(f1.summary.includes('اتسجل'),'سطر الملخص لسه موجود: ' + f1.summary);
assert.equal(f1.focus,'','الكيبورد اتقفل بعد الحفظ');
await fill(p,'#worker','مشرف ب');
await fill(p,'#tons','20');
await tap(p,'#add-row');
await new Promise(r=>setTimeout(r,250));
assert.equal((await flashState()).hidden,false,'ظهر تاني مع التسجيل التاني');
await fill(p,'#worker','سيد');
await new Promise(r=>setTimeout(r,200));
assert.equal((await flashState()).hidden,true,'اختفى أول ما بدأ تسجيل جديد');
await p.evaluate(() => { window.scrollTo(0, document.body.scrollHeight); });
await new Promise(r=>setTimeout(r,250));
await fill(p,'#tons','30');
await tap(p,'#add-row');
await new Promise(r=>setTimeout(r,350));
const f2 = await flashState();
assert.equal(f2.hidden,false,'ظهر والشاشة متزحزحة');
assert.equal(f2.inView,true,'اتظبط في الشاشة بعد الحفظ: ' + JSON.stringify(f2));
console.log('12ع saved confirmation OK');

/* 12غ «استبدال» بياخد الكمية الجديدة بدل ما يضيف تسجيل تاني */
await p.evaluate(()=>{
  const t = state.types[0].id, b = state.benches[0].id;
  state = {...state, workers:[{id:'wq1',name:'عامل أ'},{id:'wq2',name:'مشرف ب'},{id:'wq3',name:'سائق د'}], hiddenWorkers:[],
    rows:[{id:'q1', type:t, bench:b, worker:'wq1', tons:90, qualities:[], at:1000}]};
  state.last.type = t; state.last.bench = b;
  saveState(state); renderAll();
  const w = document.getElementById('worker'); w.value=''; w.dispatchEvent(new Event('input',{bubbles:true}));
  document.getElementById('tons').value='';
});
await fill(p,'#worker','عامل أ');
await fill(p,'#tons','120');
await new Promise(r=>setTimeout(r,200));
assert.equal(await p.evaluate(()=>document.getElementById('worker-warn').hidden),false,'تحذير الاسم ظاهر مع كمية مختلفة');
await tap(p,'#worker-warn [data-nw="use"]');
await new Promise(r=>setTimeout(r,300));
const repSheet = await p.evaluate(() => ({
  open: document.getElementById('sheet').open,
  title: document.getElementById('sheet-title').textContent.trim(),
  text: document.getElementById('sheet-content').textContent.replace(/\s+/g,' ').trim(),
  yes: (document.getElementById('rep-one')||{}).textContent
}));
assert.equal(repSheet.open,true,'شيت استبدال الكمية فتح');
assert.equal(repSheet.title,'استبدال الكمية','عنوان الشيت');
assert.ok(repSheet.text.includes('٩٠') && repSheet.text.includes('١٢٠'),'الشيت فيه القديم والجديد: ' + repSheet.text.slice(0,120));
assert.equal(repSheet.yes,'استبدال الكمية','زرار التأكيد');
/* إلغاء: ما بيتغيرش حاجة */
await tap(p,'#rep-no');
await new Promise(r=>setTimeout(r,250));
const afterCancelRep = await p.evaluate(() => ({rows: state.rows.length, tons: state.rows[0].tons, bar: document.getElementById('replace-bar').hidden}));
assert.equal(afterCancelRep.rows,1,'ما اتضافش صف');
assert.equal(afterCancelRep.tons,90,'«إلغاء» ما غيّرش الكمية');
assert.equal(afterCancelRep.bar,true,'«إلغاء» شال شريط الاستبدال');
/* تأكيد: الكمية بتتغير والصف بيفضل واحد */
await fill(p,'#worker','عامل أ');
await fill(p,'#tons','120');
await new Promise(r=>setTimeout(r,200));
await tap(p,'#worker-warn [data-nw="use"]');
await new Promise(r=>setTimeout(r,300));
await tap(p,'#rep-one');
await new Promise(r=>setTimeout(r,350));
const afterRep = await p.evaluate(() => ({
  rows: state.rows.length, tons: state.rows[0].tons, id: state.rows[0].id,
  flash: !document.getElementById('saved-flash').hidden,
  flashText: document.getElementById('saved-flash').textContent.trim(),
  summary: document.getElementById('add-summary').textContent.trim(),
  benchTotal: benchTotal(state.types[0].id, state.benches[0].id),
  cardTons: (()=>{ show('benches'); return (document.querySelector('#benches-view .bl-tons')||{}).textContent; })(),
  workerField: document.getElementById('worker').value,
  tonsField: document.getElementById('tons').value,
  bar: document.getElementById('replace-bar').hidden
}));
assert.equal(afterRep.rows,1,'لسه صف واحد بس (مفيش تسجيل جديد)');
assert.equal(afterRep.tons,120,'الكمية اتغيرت لـ ١٢٠');
assert.equal(afterRep.id,'q1','نفس التسجيل اتعدل');
assert.equal(afterRep.flash,true,'«تم الحفظ» ظهر بعد الاستبدال');
assert.ok(afterRep.summary.includes('اتعدلت'),'الملخص بيقول اتعدلت: ' + afterRep.summary);
assert.equal(afterRep.benchTotal,120,'إجمالي الميدان ١٢٠');
assert.ok(String(afterRep.cardTons).includes('١٢٠'),'كارت الميدان اتحدث: ' + afterRep.cardTons);
assert.equal(afterRep.workerField,'','الخانة اتنضفت');
assert.equal(afterRep.tonsField,'','خانة الكمية اتنضفت');
assert.equal(afterRep.bar,true,'الشريط اختفى بعد الاستبدال');
console.log('12غ replace quantity OK');

/* 12ح الاستبدال بيفضل شغّال من غير كمية: دوست استبدال قبل ما تكتب الكمية */
await p.evaluate(()=>{
  const t = state.types[0].id, b = state.benches[0].id;
  state = {...state, workers:[{id:'wq1',name:'عامل أ'},{id:'wq2',name:'مشرف ب'},{id:'wq3',name:'سائق د'}], hiddenWorkers:[],
    rows:[{id:'q2', type:t, bench:b, worker:'wq1', tons:90, qualities:[], at:1000}]};
  state.last.type = t; state.last.bench = b; saveState(state); show('bench');
  const w = document.getElementById('worker'); w.value=''; w.dispatchEvent(new Event('input',{bubbles:true}));
  document.getElementById('tons').value=''; document.getElementById('sheet').open && document.getElementById('sheet').close();
});
await new Promise(r=>setTimeout(r,200));
await fill(p,'#worker','عامل أ');
await new Promise(r=>setTimeout(r,200));
await tap(p,'#worker-warn [data-nw="use"]');
await new Promise(r=>setTimeout(r,250));
const barOnly = await p.evaluate(()=>({
  sheet: document.getElementById('sheet').open,
  barHidden: document.getElementById('replace-bar').hidden,
  barText: document.getElementById('replace-bar').textContent.replace(/\s+/g,' ').trim(),
  rows: state.rows.length
}));
assert.equal(barOnly.sheet,false,'من غير كمية: مفيش شيت، الشريط بس');
assert.equal(barOnly.barHidden,false,'شريط الاستبدال ظاهر');
assert.ok(barOnly.barText.includes('هيتم استبدال') && barOnly.barText.includes('٩٠'),'الشريط بيقول الكمية القديمة: ' + barOnly.barText);
assert.equal(barOnly.rows,1,'لسه مفيش تسجيل جديد');
/* يكتب الكمية بعد كده ويحفظ: بيستبدل مش بيضيف */
await fill(p,'#tons','120');
await tap(p,'#add-row');
await new Promise(r=>setTimeout(r,350));
const afterBar = await p.evaluate(()=>({
  rows: state.rows.length, tons: state.rows[0].tons, id: state.rows[0].id,
  summary: document.getElementById('add-summary').textContent.trim(),
  sheet: document.getElementById('sheet').open
}));
assert.equal(afterBar.rows,1,'الحفظ بعد الاستبدال ما ضافش تسجيل تاني');
assert.equal(afterBar.tons,120,'الكمية اتغيرت لـ ١٢٠');
assert.equal(afterBar.id,'q2','نفس التسجيل اتعدل');
assert.ok(afterBar.summary.includes('اتعدلت'),'الملخص بيقول اتعدلت: ' + afterBar.summary);
assert.equal(afterBar.sheet,false,'مفيش شيت اتفتح في المسار ده');
console.log('12ح replace stays armed without a quantity OK');

/* 12ط الحفظ من غير «استبدال» على اسم متسجل: بيسأل، ما بيضيفش من غير ما يقول */
await p.evaluate(()=>{
  const t = state.types[0].id, b = state.benches[0].id;
  state = {...state, workers:[{id:'wq1',name:'عامل أ'},{id:'wq2',name:'مشرف ب'},{id:'wq3',name:'سائق د'}], hiddenWorkers:[],
    rows:[{id:'q3', type:t, bench:b, worker:'wq1', tons:90, qualities:[], at:1000}]};
  state.last.type = t; state.last.bench = b; saveState(state); show('bench');
  const w = document.getElementById('worker'); w.value=''; w.dispatchEvent(new Event('input',{bubbles:true}));
  document.getElementById('tons').value='';
});
await new Promise(r=>setTimeout(r,200));
await fill(p,'#worker','عامل أ');
await fill(p,'#tons','130');
await tap(p,'#add-row');
await new Promise(r=>setTimeout(r,300));
const guard = await p.evaluate(()=>({
  sheet: document.getElementById('sheet').open,
  title: document.getElementById('sheet-title').textContent.trim(),
  text: document.getElementById('sheet-content').textContent.replace(/\s+/g,' ').trim(),
  rows: state.rows.length,
  hasAdd: !!document.getElementById('rep-add')
}));
assert.equal(guard.sheet,true,'الحفظ بيسأل الأول');
assert.equal(guard.title,'استبدال الكمية','عنوان شيت السؤال');
assert.ok(guard.text.includes('٩٠') && guard.text.includes('١٣٠'),'الشيت فيه القديم والجديد: ' + guard.text.slice(0,140));
assert.equal(guard.hasAdd,true,'فيه اختيار إضافة تسجيل جديد لو هو عايز');
assert.equal(guard.rows,1,'ما اتضافش صف قبل ما يقرر');
await tap(p,'#rep-one');
await new Promise(r=>setTimeout(r,300));
const guardDone = await p.evaluate(()=>({rows: state.rows.length, tons: state.rows[0].tons}));
assert.equal(guardDone.rows,1,'لسه صف واحد');
assert.equal(guardDone.tons,130,'الكمية اتغيرت لـ ١٣٠');
console.log('12ك save guard on existing name OK');

/* 12ي اسم متسجل مرتين: استبدال بيدمجهم في تسجيل واحد بالكمية الجديدة + زر دمج في الكارت */
await p.evaluate(()=>{
  const t = state.types[0].id, b = state.benches[0].id;
  state = {...state, workers:[{id:'wq1',name:'عامل أ'},{id:'wq2',name:'مشرف ب'},{id:'wq3',name:'سائق د'}], hiddenWorkers:[], rows:[
    {id:'d1', type:t, bench:b, worker:'wq3', tons:90, qualities:[], at:1000},
    {id:'d2', type:t, bench:b, worker:'wq3', tons:80, qualities:[], at:2000}]};
  state.last.type = t; state.last.bench = b; saveState(state); show('benches');
});
await new Promise(r=>setTimeout(r,250));
const dupCard = await p.evaluate(()=>({
  lines: document.querySelectorAll('#benches-view .dup-line').length,
  text: (document.querySelector('#benches-view .dup-line')||{}).textContent,
  merge: (document.querySelector('#benches-view .dl-merge')||{}).textContent
}));
assert.equal(dupCard.lines,1,'سطر التكرار ظاهر في الكارت');
assert.ok(String(dupCard.text).includes('٩٠') && String(dupCard.text).includes('٨٠'),'السطر فيه التسجيلين: ' + dupCard.text);
assert.equal(String(dupCard.merge).trim(),'دمج','زر الدمج في الكارت');
await p.evaluate(()=>show('bench'));
await new Promise(r=>setTimeout(r,200));
await fill(p,'#worker','سائق د');
await fill(p,'#tons','120');
await new Promise(r=>setTimeout(r,200));
await tap(p,'#worker-warn [data-nw="use"]');
await new Promise(r=>setTimeout(r,300));
const multiSheet = await p.evaluate(()=>({
  open: document.getElementById('sheet').open,
  text: document.getElementById('sheet-content').textContent.replace(/\s+/g,' ').trim(),
  merge: (document.getElementById('rep-merge')||{}).textContent,
  newest: (document.getElementById('rep-newest')||{}).textContent
}));
assert.equal(multiSheet.open,true,'شيت الاستبدال فتح للاسم المتكرر');
assert.ok(multiSheet.text.includes('٩٠') && multiSheet.text.includes('٨٠'),'الشيت بيعرض التسجيلين: ' + multiSheet.text.slice(0,160));
assert.ok(String(multiSheet.merge).includes('دمج'),'زرار الدمج: ' + multiSheet.merge);
await tap(p,'#rep-merge');
await new Promise(r=>setTimeout(r,350));
const merged = await p.evaluate(()=>({
  rows: state.rows.length, tons: state.rows.map(r=>r.tons), total: benchTotal(state.types[0].id, state.benches[0].id),
  summary: document.getElementById('add-summary').textContent.trim(),
  dupLines: (()=>{ show('benches'); return document.querySelectorAll('#benches-view .dup-line').length; })()
}));
assert.equal(merged.rows,1,'بعد الاستبدال والدمج: تسجيل واحد');
assert.deepEqual(merged.tons,[120],'الكمية الجديدة ١٢٠');
assert.equal(merged.total,120,'إجمالي الميدان ١٢٠');
assert.equal(merged.dupLines,0,'سطر التكرار اختفى');
/* زر الدمج في الكارت لوحده: بيجمع الكميات */
await p.evaluate(()=>{
  const t = state.types[0].id, b = state.benches[0].id;
  state = {...state, rows:[
    {id:'e1', type:t, bench:b, worker:'wq3', tons:90, qualities:[], at:1000},
    {id:'e2', type:t, bench:b, worker:'wq3', tons:80, qualities:[], at:2000}]};
  saveState(state); show('benches'); renderAll();
});
await new Promise(r=>setTimeout(r,250));
await tap(p,'#benches-view .dl-merge');
await new Promise(r=>setTimeout(r,250));
await tap(p,'#mg-yes');
await new Promise(r=>setTimeout(r,300));
const cardMerge = await p.evaluate(()=>({rows: state.rows.length, tons: state.rows[0].tons, total: benchTotal(state.types[0].id, state.benches[0].id)}));
assert.equal(cardMerge.rows,1,'الدمج من الكارت خلّى تسجيل واحد');
assert.equal(cardMerge.tons,170,'الكمية اتجمعت ١٧٠');
assert.equal(cardMerge.total,170,'إجمالي الميدان ١٧٠');
console.log('12ي duplicate merge OK');

/* 13. مفيش أخطاء صفحات */
assert.deepEqual(errs,[],'أخطاء الصفحة: ' + errs.join(' | '));
console.log('13 no page errors OK');

await browser.close();
server.close();
console.log('\nALL CHECKS PASSED');
