'use strict';
/* تقدير الخام — ملف الإكسل: التصدير، المشاركة، الاستيراد، وتشغيل التطبيق. */

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const stampLine = () => state.updatedAt ? ('آخر تحديث: ' + stampFmt.format(new Date(state.updatedAt))) : 'آخر تحديث: لسه ما اتسجلش';
function safeSheetName(raw,used){
  let name = String(raw||'').replace(/[\[\]:*?\/\\]/g,' ').replace(/\s+/g,' ').trim().slice(0,31) || 'ورقة';
  let out = name, i = 2;
  while(used.has(out)){ const suffix = ' ' + i++; out = name.slice(0,31-suffix.length) + suffix; }
  used.add(out);
  return out;
}

function buildTypeSheet(t,unit,used){
  const aoa=[], merges=[];
  const push = row => { aoa.push(row); return aoa.length-1; };
  push([`تقدير الخام — ${t.name} — ${unit}`]); merges.push({s:{r:0,c:0},e:{r:0,c:10}});
  push([stampLine()]); merges.push({s:{r:1,c:0},e:{r:1,c:10}});
  push([]);
  const benches = state.benches.filter(b => rowsOf(t.id,b.id).length);
  for(let i=0;i<benches.length;i+=3){
    const group = benches.slice(i,i+3);
    const blocks = group.map(b => {
      const list = sortRowsFor(rowsOf(t.id,b.id), state.workerSort);
      const rows = [['اسم العامل','الكمية ('+unit+')','الجودة']];
      for(const r of list) rows.push([workerName(r.worker), r.tons, qualityText(r)]);
      rows.push(['اجمالي', sumTons(list), '']);
      return {name:b.name, rows};
    });
    const headRow = push(['','','','','','','','','','','']);
    group.forEach((b,idx) => {
      const off = idx*4;
      aoa[headRow][off] = b.name;
      merges.push({s:{r:headRow,c:off},e:{r:headRow,c:off+2}});
    });
    const tallest = Math.max(...blocks.map(x => x.rows.length));
    for(let r=0;r<tallest;r++){
      const row = new Array(11).fill('');
      blocks.forEach((block,idx) => {
        const src = block.rows[r];
        if(!src) return;
        const off = idx*4;
        row[off] = src[0]; row[off+1] = src[1]; row[off+2] = src[2];
      });
      push(row);
    }
    push([]);
  }
  const totalRow = push(['اجمالي ' + t.name, typeTotal(t.id), '', '', '', '', '', '', '', '', '']);
  merges.push({s:{r:totalRow,c:0},e:{r:totalRow,c:0}});
  return {name: safeSheetName(t.name,used), aoa, merges,
    cols:[{wch:24},{wch:14},{wch:26},{wch:3},{wch:24},{wch:14},{wch:26},{wch:3},{wch:24},{wch:14},{wch:26}]};
}

function rowStamp(r){
  const at = Number(r.at) || Number(state.touched[r.type+'|'+r.bench]) || Number(state.updatedAt) || 0;
  return at ? stampFmt.format(new Date(at)) : '';
}
function buildDetailSheet(used){
  const aoa = [[ 'الميدان','نوع الخام','العامل','الكمية ('+state.unit+')','الجودة','آخر تعديل' ]];
  /* نفس ترتيب الشاشة جوه كل ميدان، ومجموعة النوع والميدان زي ما هي */
  const rows = [];
  for(const t of state.types) for(const b of state.benches) rows.push(...sortRowsFor(rowsOf(t.id,b.id), state.workerSort));
  rows.push(...state.rows.filter(r => !state.types.some(x => x.id === r.type)));
  for(const r of rows) aoa.push([benchName(r.bench), typeName(r.type), workerName(r.worker), r.tons, qualityText(r), rowStamp(r)]);
  aoa.push([]);
  aoa.push(['اجمالي', '', '', grandTotal(), '', '']);
  return {name: safeSheetName('التفاصيل',used), aoa, merges:[], cols:[{wch:24},{wch:16},{wch:24},{wch:14},{wch:28},{wch:18}]};
}
function buildTotalsSheet(used){
  const aoa=[], merges=[];
  const push = row => { aoa.push(row); return aoa.length-1; };
  push(['الإجماليات — ' + stampLine()]); merges.push({s:{r:0,c:0},e:{r:0,c:2}});
  push([]);
  push(['نوع الخام','الكمية','الوحدة']);
  for(const t of state.types){
    const list = rowsForType(t.id);
    if(list.length) push([t.name, sumTons(list), state.unit]);
  }
  const orphans = state.rows.filter(r => !state.types.some(x => x.id === r.type));
  if(orphans.length) push(['بدون نوع', sumTons(orphans), state.unit]);
  return {name: safeSheetName('الإجماليات',used), aoa, merges, cols:[{wch:26},{wch:18},{wch:14},{wch:16},{wch:18}]};
}

/* شيت الجودة: مش على الشاشة، بس البيانات موجودة في كل تسجيل وبتنفع في الإكسل */
function buildQualitySheet(used){
  const aoa=[], merges=[];
  const push = row => { aoa.push(row); return aoa.length-1; };
  const withQ = state.rows.filter(r => rowQualities(r).length);
  if(!withQ.length) return null;
  push(['الجودة — ' + stampLine()]); merges.push({s:{r:0,c:0},e:{r:0,c:3}});
  push([]);
  push(['كل قيمة لوحدها (التسجيل اللي فيه قيمتين بيتحسب في الاتنين)']);
  push(['الجودة','الكمية','الوحدة','عدد التسجيلات']);
  const perValue = state.qualities.map(q => {
    const list = withQ.filter(r => rowQualities(r).includes(q.id));
    return {name:q.name, tons:sumTons(list), count:list.length};
  }).filter(x => x.count).sort((a,b) => b.tons - a.tons);
  for(const q of perValue) push([q.name, q.tons, state.unit, q.count]);
  push([]);
  push(['بالتركيبات (مجموعها = إجمالي التسجيلات اللي عليها جودة)']);
  push(['الجودة','الكمية','الوحدة','عدد التسجيلات']);
  for(const [k,v] of sortByTons(groupTons(withQ, r => qualityKey(r)))) push([k ? qualityLabel(k) : 'بدون جودة', v.tons, state.unit, v.count]);
  push([]);
  push(['إجمالي التسجيلات اللي عليها جودة', sumTons(withQ), state.unit, withQ.length]);
  return {name: safeSheetName('الجودة',used), aoa, merges, cols:[{wch:34},{wch:16},{wch:12},{wch:18}]};
}

function buildSetupSheet(used){
  const aoa = [['الوحدة', state.unit], ['آخر تحديث', stampLine()], []];
  aoa.push(['أنواع الخام (بالترتيب)']);
  for(const t of state.types) aoa.push([t.name]);
  aoa.push([]); aoa.push(['ميادين العمل (بالترتيب)']);
  for(const b of state.benches) aoa.push([b.name]);
  aoa.push([]); aoa.push(['قيم الجودة (بالترتيب)']);
  for(const q of state.qualities) aoa.push([q.name]);
  return {name: safeSheetName('الإعدادات',used), aoa, merges:[], cols:[{wch:34},{wch:22},{wch:18},{wch:18},{wch:18},{wch:14}]};
}

function buildWorkbook(){
  const wb = XLSX.utils.book_new();
  wb.Workbook = {Views:[{RTL:true}]};
  const used = new Set();
  const add = sheet => {
    const ws = XLSX.utils.aoa_to_sheet(sheet.aoa);
    if(sheet.merges && sheet.merges.length) ws['!merges'] = sheet.merges;
    if(sheet.cols) ws['!cols'] = sheet.cols;
    XLSX.utils.book_append_sheet(wb, ws, sheet.name);
  };
  for(const t of state.types){
    if(!rowsForType(t.id).length) continue;
    add(buildTypeSheet(t,state.unit,used));
  }
  if(!wb.SheetNames.length) add({name:'فاضي', aoa:[['لسه مفيش أي كمية مسجلة']], merges:[], cols:[{wch:30}]});
  add(buildDetailSheet(used));
  add(buildTotalsSheet(used));
  const qualitySheet = buildQualitySheet(used);
  if(qualitySheet) add(qualitySheet);
  add(buildSetupSheet(used));
  return wb;
}

/* اسم واحد ثابت لكل يوم: 2026-12-15 */
function exportFileName(){
  return 'تقدير الخام - ' + dateKey() + '.xlsx';
}
/* بيكتب الملف في التنزيلات بنفس الاسم كل مرة: النسخة القديمة بتتشال بدل ملف تاني اسمه «(2)» */
function saveFilePublic(b64,name){
  const canReplace = !!(bridge && typeof bridge.saveExportReplace === 'function');
  const canPlain = !!(bridge && typeof bridge.saveExport === 'function');
  if(!canReplace && !canPlain) return null;
  let raw = null;
  try { raw = canReplace ? bridge.saveExportReplace(b64,name,XLSX_MIME) : bridge.saveExport(b64,name,XLSX_MIME); }
  catch(_) { return null; }
  if(!raw) return null;
  try { const o = JSON.parse(raw); return {name:o.name||name,folder:o.folder||'التنزيلات',uri:o.uri||''}; }
  catch(_) { return {name,folder:'التنزيلات',uri:''}; }
}
function exportFailed(){ toast('مقدرتش أحفظ الملف في التنزيلات. جرّب تاني.'); }

function askExportName(){
  const def = exportFileName();
  openSheet('حفظ ملف إكسل',`
    <p class="sheet-copy">الملف بيطلع صورة من التقدير الحالي: شيت لكل نوع خام بنفس شكل شيتك (بلوك لكل ميدان)، وشيت «التفاصيل»، وشيت «الإجماليات».</p>
    <label class="field-label" for="export-name">اسم الملف</label>
    <div class="field"><input id="export-name" type="text" dir="auto" value="${escHtml(def.replace(/\.xlsx$/,''))}" maxlength="60" autocomplete="off"></div>
    <button type="button" class="primary" id="export-go">${icon('check')} حفظ</button>
    <button type="button" class="secondary" id="export-cancel">رجوع</button>`);
  $('export-cancel').onclick = closeSheet;
  const go = () => { const name = cleanExportName($('export-name').value); closeSheet(); runExport(name); };
  $('export-go').onclick = go;
  const inp = $('export-name');
  if(inp){ inp.onkeydown = e => { if(e.key === 'Enter'){ e.preventDefault(); go(); } }; inp.focus(); inp.select && inp.select(); }
}
function cleanExportName(raw){
  let v = String(raw||'').replace(/[^\p{L}\p{N} ._()\-]/gu,' ').replace(/\s+/g,' ').trim();
  if(!v) v = exportFileName().replace(/\.xlsx$/,'');
  if(!/\.xlsx$/i.test(v)) v = v.replace(/\.+$/,'') + '.xlsx';
  if(v.length > 72) v = v.slice(0,68).replace(/[ .]+$/,'') + '.xlsx';
  return v;
}
function runExport(name){
  let b64 = '';
  try { b64 = XLSX.write(buildWorkbook(),{bookType:'xlsx',type:'base64',compression:true}); }
  catch(err){ exportFailed(); return; }
  const saved = saveFilePublic(b64,name);
  if(!saved){ exportFailed(); return; }
  saveState({...state, lastExport:{name:saved.name, at:Date.now()}});
  openSheet('اتحفظ الملف',`<p class="sheet-copy">اتحفظ في ${escHtml(saved.folder)}: <bdi class="file-name">${escHtml(saved.name)}</bdi></p>
    <button type="button" class="primary" id="export-share">${icon('share')} مشاركة الملف</button>
    <button type="button" class="secondary" id="export-done">تمام</button>`);
  $('export-done').onclick = closeSheet;
  $('export-share').onclick = () => { if(shareSavedFile(saved.name, saved.uri)) closeSheet(); };
}
/* بنشارك الـ URI اللي التنزيلات حفظته فعلاً، مش بندور على الملف بالاسم */
function shareSavedFile(name, uri){
  let ok = false;
  if(uri){
    try { ok = Boolean(bridge && typeof bridge.shareUri === 'function' && bridge.shareUri(uri, name || '', 'ملف إكسل')); } catch(_){ ok = false; }
  }
  if(!ok){
    try { ok = Boolean(bridge && typeof bridge.shareSaved === 'function' && bridge.shareSaved(name)); } catch(_){ ok = false; }
  }
  if(ok){ toast('اتفتح شيت المشاركة.'); }
  else { toast('مقدرتش أفتح المشاركة. الملف موجود في التنزيلات.'); }
  return ok;
}
/* تصدير الشيت: يبني الملف من البيانات الحالية، يكتبه في التنزيلات بنفس اسم اليوم، ويشاركه */
function exportSheetNow(){
  const name = exportFileName();
  let b64 = '';
  try { b64 = XLSX.write(buildWorkbook(),{bookType:'xlsx',type:'base64',compression:true}); }
  catch(_){ return {ok:false, reason:'مقدرتش أجهز ملف الإكسل. جرّب تاني.'}; }
  const saved = saveFilePublic(b64, name);
  if(!saved) return {ok:false, reason:'مقدرتش أحفظ الملف في التنزيلات. جرّب تاني.'};
  saveState({...state, lastExport:{name:saved.name, at:Date.now()}});
  const shared = shareSavedFile(saved.name, saved.uri);
  return {ok:true, name:saved.name, folder:saved.folder, shared};
}
/* مشاركة: يقرا المحفوظ دلوقتي، يبني الملف، ويشاركه على طول */
function readSavedFresh(){
  if(!(bridge && typeof bridge.read === 'function')) return {ok:false, reason:'الجسر مش متاح'};
  let raw = '';
  try { raw = bridge.read() || ''; } catch(_) { return {ok:false, reason:'القراءة فشلت'}; }
  if(!raw) return {ok:true, state:null};
  try { return {ok:true, state:normalizeState(JSON.parse(raw))}; }
  catch(_) { return {ok:false, reason:'البيانات المحفوظة مش مقروءة'}; }
}
function shareCurrent(){
  const fresh = readSavedFresh();
  if(!fresh.ok){ toast('مقدرتش أقرا البيانات المحفوظة: ' + fresh.reason); return; }
  const saved = fresh.state;
  if(!saved || !saved.rows.length){ toast('لسه مفيش تسجيلات تتصدّر.'); return; }
  const name = exportFileName();
  let b64 = '';
  const prev = state;
  try {
    state = saved;
    b64 = XLSX.write(buildWorkbook(),{bookType:'xlsx',type:'base64',compression:true});
  } catch(err){
    state = prev;
    toast('مقدرتش أجهز ملف الإكسل. جرّب تاني.');
    return;
  } finally { state = prev; }
  const file = saveFilePublic(b64,name);
  if(!file){ toast('مقدرتش أحفظ ملف الإكسل. جرّب تاني.'); return; }
  saveState({...state, lastExport:{name:file.name, at:Date.now()}});
  shareSavedFile(file.name, file.uri);
}

/* ---------- الاستيراد: بيستبدل كل حاجة ---------- */
let IMP_BUFFER = null;
function importBegin(){ IMP_BUFFER = ''; }
function importChunk(s){ if(IMP_BUFFER === null) IMP_BUFFER = ''; IMP_BUFFER += s; }
function importChunkEnd(){ const b = IMP_BUFFER || ''; IMP_BUFFER = null; filePicked(b); }
function importCancelled(){ toast('اتلغى الاستيراد.'); }
function importFailed(why){ toast(why === 'size' ? 'الملف كبير أوي.' : 'مقدرتش أقرا الملف. جرّب تاني.'); }
function pickFile(){ try { if(bridge && typeof bridge.pickFile === 'function'){ bridge.pickFile(); return; } } catch(_){}
  toast('الاستيراد مش متاح في النسخة دي.'); }

function filePicked(b64){
  let wb = null;
  try { wb = XLSX.read(b64,{type:'base64'}); } catch(_) { wb = null; }
  if(!wb){ importFailed('read'); return; }
  const sheet = wb.Sheets['التفاصيل'];
  if(!sheet){ toast('الملف مش ملف التطبيق: شيت «التفاصيل» مش موجود.'); return; }
  const aoa = XLSX.utils.sheet_to_json(sheet,{header:1,blankrows:false});
  const rowsIn = aoa.filter(r => Array.isArray(r) && r.length >= 4 && typeof r[0] === 'string' && typeof r[1] === 'string' && typeof r[2] === 'string' && (typeof r[3] === 'number' || (typeof r[3] === 'string' && r[3].trim())));
  if(!rowsIn.length){ toast('ملقيتش تسجيلات في الشيت.'); return; }
  const setupNames = {types:[],benches:[],qualities:[]};
  const setupSheet = wb.Sheets['الإعدادات'];
  if(setupSheet){
    const sa = XLSX.utils.sheet_to_json(setupSheet,{header:1,blankrows:false});
    let cur = null;
    for(const row of sa){
      const cell = Array.isArray(row) ? row[0] : '';
      const label = typeof cell === 'string' ? cell.trim() : '';
      if(label.indexOf('أنواع الخام') === 0){ cur = 'types'; continue; }
      if(label.indexOf('ميادين') === 0 || label.indexOf('الطبايل') === 0){ cur = 'benches'; continue; }
      if(label.indexOf('قيم الجودة') === 0){ cur = 'qualities'; continue; }
      if(!cur) continue;
      if(!label){ cur = null; continue; }
      setupNames[cur].push(label);
    }
  }
  const mkList = (prefix,names) => names.map((name,i)=>({id:prefix+'-s'+(i+1),name}));
  const types = mkList('t',setupNames.types), benches = mkList('b',setupNames.benches), qualities = mkList('q',setupNames.qualities), workers = [];
  const pick = (list,name) => {
    const clean = cleanText(name,60); if(!clean) return null;
    let it = list.find(x => x.name === clean);
    if(!it){ it = {id:'i-'+list.length+'-'+clean.length, name:clean}; list.push(it); }
    return it.id;
  };
  const rows = [];
  for(const r of rowsIn){
    const tons = typeof r[3] === 'number' ? round2(r[3]) : parseTons(r[3]);
    if(!tons || tons <= 0) continue;
    const type = pick(types, r[0]), bench = pick(benches, r[1]), worker = pick(workers, r[2]);
    const qnames = qualityNamesFrom(r[4]);
    const qualitiesForRow = [];
    for(const qname of qnames){ const qid = pick(qualities, qname); if(qid && !qualitiesForRow.includes(qid)) qualitiesForRow.push(qid); }
    if(!type || !bench || !worker) continue;
    rows.push({id:'r-i'+rows.length, type, bench, worker, tons, qualities:qualitiesForRow});
  }
  if(!rows.length){ toast('التسجيلات في الملف مش مقروءة.'); return; }
  const setup = wb.Sheets['الإعدادات'];
  let unit = state.unit;
  if(setup){
    const sa = XLSX.utils.sheet_to_json(setup,{header:1,blankrows:false});
    for(const r of sa) if(Array.isArray(r) && String(r[0]||'').indexOf('الوحدة') === 0 && typeof r[1] === 'string' && r[1].trim()) unit = cleanText(r[1],8);
  }
  const next = normalizeState({
    types, benches, qualities: qualities.length ? qualities : SEED_QUALITIES.map((name,i)=>({id:'q'+(i+1),name})),
    workers, rows, unit, theme: state.theme, accent: state.accent,
    updatedAt: Date.now(), lastExport: state.lastExport,
    last: {type: types[0].id, bench: benches[0].id}
  });
  if(!saveState(next)){ toast('الاستيراد ما تمش. جرّب تاني.'); return; }
  closeSheet();
  toast('اتستورد: ' + num(rows.length) + ' تسجيل. البيانات القديمة اتستبدلت.');
  setTimeout(()=>restartApp(true), 700);
}

/* ---------- التشغيل ---------- */
function boot(){
  try { applyTheme(); applyAccent(); backupTick(); } catch(e){ console.error('boot',e); }
  const tabs = {bench:'tab-bench',benches:'tab-benches',totals:'tab-totals'};
  for(const [id,btnId] of Object.entries(tabs)){ const b = $(btnId); if(b) b.onclick = () => show(id); }
  const themeBtn = $('theme-btn');
  if(themeBtn) themeBtn.onclick = () => {
    const i = THEMES.indexOf(state.theme);
    const next = THEMES[(i+1) % THEMES.length];
    if(saveState({...state,theme:next})){ applyTheme(); applyAccent(); toast('المظهر: '+THEME_LABEL[next]); }
  };
  const shareBtn = $('save-share'); if(shareBtn) shareBtn.onclick = shareCurrent;
  const setBtn = $('settings'); if(setBtn) setBtn.onclick = settings;
  const addBtn = $('add-row'); if(addBtn) addBtn.onclick = null;
  const form = $('entry-form');
  if(form) form.onsubmit = e => { e.preventDefault(); addRow(); };
  const worker = $('worker');
  if(worker){
    worker.addEventListener('input', () => { workerPicked = null; refreshWorkerWarn(); });
    worker.addEventListener('input', renderWorkerSuggest);
    worker.addEventListener('keyup', () => { workerPicked = null; refreshWorkerWarn(); });
    worker.addEventListener('change', () => { refreshWorkerWarn(); });
    worker.addEventListener('focus', () => { refreshWorkerWarn(); renderWorkerSuggest(); });
    worker.addEventListener('blur', () => setTimeout(()=>{ const box = $('worker-suggest'); if(box) box.hidden = true; }, 160));
    worker.addEventListener('keydown', e => { if(e.key === 'Enter'){ e.preventDefault(); $('tons').focus(); } });
  }
  const tons = $('tons');
  if(tons){
    tons.addEventListener('keydown', e => { if(e.key === 'Enter'){ e.preventDefault(); addRow(); } });
  }
  /* أول ما يبدأ يسجل جديد، تأكيد الحفظ القديم يمشي */
  ['worker','tons'].forEach(id => { const el = $(id); if(el) el.addEventListener('input', hideSavedFlash); });
  const close = $('sheet-close'); if(close) close.onclick = closeSheet;
  const sheet = $('sheet');
  if(sheet) sheet.addEventListener('close', runAfterSheetClose);
  const scheme = () => { applyTheme(); applyAccent(); };
  try { dark.addEventListener('change', scheme); } catch(_){}
  show('bench');
}
if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
