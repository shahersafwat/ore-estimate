'use strict';
/* تقدير الخام — نواة البيانات: التخزين، التنظيف، النسخة الاحتياطية، الحسابات. */
const $ = id => document.getElementById(id);
const loc = 'ar-EG-u-ca-gregory';
const nf = new Intl.NumberFormat(loc,{useGrouping:false,maximumFractionDigits:2});
const num = n => nf.format(n);
const round2 = n => Math.round(n*100)/100;
const fmtTons = n => num(round2(n));
const pad = n => String(n).padStart(2,'0');
const dateKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const validDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const toAsciiDigits = v => String(v==null?'':v).replace(/[\u0660-\u0669\u06F0-\u06F9]/g, d => String('\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669\u06F0\u06F1\u06F2\u06F3\u06F4\u06F5\u06F6\u06F7\u06F8\u06F9'.indexOf(d)%10));
const validContact = v => /^[0-9]{8,15}$/.test(String(v||'').trim()) ? String(v).trim() : '';
const dayFmt = new Intl.DateTimeFormat(loc,{weekday:'long',day:'numeric',month:'long',year:'numeric'});
const stampFmt = new Intl.DateTimeFormat(loc,{day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const APP_BUILD = 15;
const bridge = window.WorkHours;
const storeKey = 'ore-ledger-v1';

const ACCENTS = {
  amber:['برتقالي','#a85a10','#fdf0e2','#e0a85a','#2e2214'],
  indigo:['نيلي','#4a5578','#eceef5','#8f9ce0','#242942'],
  green:['أخضر','#0f7a5f','#e8f3ef','#5fae92','#20302b'],
  blue:['أزرق','#1d5fa8','#e6eefa','#5aa0ec','#152a42'],
  teal:['فيروزي','#0d6f76','#e3f2f3','#4fc2c9','#0f2b2d'],
  purple:['بنفسجي','#5a3fa0','#ece7f8','#a08ce8','#221c38'],
  red:['أحمر','#9b2c2c','#fbe9e9','#e57373','#33191a']
};
const THEMES = ['auto','light','dark'];
const THEME_LABEL = {auto:'تلقائي',light:'نهاري',dark:'ليلي'};
const THEME_ICON = {auto:'#icon-theme-auto',light:'#icon-sun',dark:'#icon-moon'};

const SEED_BENCHES = ['ميدان أ','ميدان ب','ميدان ج','ميدان د'];
const SEED_TYPES = ['خام 1','خام 2'];
const SEED_QUALITIES = ['جودة 1','جودة 2','جودة 3'];
const SEED_WORKERS = [];

const mkId = (prefix,n) => prefix + n;
function freshState(){
  const types = SEED_TYPES.map((name,i)=>({id:'t'+(i+1),name}));
  const benches = SEED_BENCHES.map((name,i)=>({id:'b'+(i+1),name}));
  const qualities = SEED_QUALITIES.map((name,i)=>({id:'q'+(i+1),name}));
  const workers = SEED_WORKERS.map((name,i)=>({id:'w'+(i+1),name}));
  return {types,benches,qualities,workers,hiddenWorkers:[],rows:[],workerSort:'oldest',theme:'auto',accent:'teal',unit:'طن',contact:'',
    seq:workers.length, updatedAt:0, touched:{}, lastExport:null, shareErr:null,
    last:{type:types[0].id,bench:benches[0].id}};
}

/* ---------- تنظيف البيانات ---------- */
const cleanText = (v,max) => typeof v === 'string' ? v.replace(/\s+/g,' ').trim().slice(0,max||60) : '';
function cleanList(raw,prefix,seed){
  const out=[], seen=new Set(), ids=new Set();
  const src = Array.isArray(raw) ? raw : [];
  for(const item of src){
    if(!item || typeof item !== 'object') continue;
    const name = cleanText(item.name);
    if(!name || seen.has(name)) continue;
    let id = typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0,40) : '';
    if(!id || ids.has(id)) id = mkId(prefix,out.length+1);
    ids.add(id); seen.add(name); out.push({id,name});
  }
  if(!out.length) return seed.map((name,i)=>({id:mkId(prefix,i+1),name}));
  return out;
}
function normalizeState(value){
  const raw = (value && typeof value === 'object' && !Array.isArray(value)) ? value : {};
  const types = cleanList(raw.types,'t',SEED_TYPES);
  const benches = cleanList(raw.benches,'b',SEED_BENCHES);
  const qualities = cleanList(raw.qualities,'q',SEED_QUALITIES);
  const workers = cleanList(raw.workers,'w',SEED_WORKERS);
  const has = (list,id) => list.some(x => x.id === id);
  const rows=[], seen=new Set();
  for(const r of (Array.isArray(raw.rows) ? raw.rows : [])){
    if(!r || typeof r !== 'object') continue;
    if(!has(types,r.type) || !has(benches,r.bench) || !has(workers,r.worker)) continue;
    const qIds = [];
    const rawQ = Array.isArray(r.qualities) ? r.qualities : (typeof r.quality === 'string' && r.quality ? [r.quality] : []);
    for(const q of rawQ){ if(has(qualities,q) && !qIds.includes(q)) qIds.push(q); }
    const tons = Number(r.tons);
    if(!isFinite(tons) || tons <= 0 || tons > 10000000) continue;
    let id = typeof r.id === 'string' && r.id.trim() ? r.id.trim().slice(0,40) : '';
    if(!id || seen.has(id)) id = 'r' + (seen.size + 1) + '-' + Math.random().toString(36).slice(2,7);
    seen.add(id);
    rows.push({id,type:r.type,bench:r.bench,worker:r.worker,tons:round2(tons),
      qualities:qIds, at: Number.isFinite(Number(r.at)) && Number(r.at) > 0 ? Number(r.at) : 0});
  }
  const touched={};
  if(raw.touched && typeof raw.touched === 'object'){
    for(const [k,v] of Object.entries(raw.touched)){
      const key = String(k).slice(0,90);
      if(Number.isFinite(Number(v)) && Number(v) > 0) touched[key] = Number(v);
    }
  }
  const lastRaw = (raw.last && typeof raw.last === 'object') ? raw.last : {};
  const last = {
    type: has(types,lastRaw.type) ? lastRaw.type : types[0].id,
    bench: has(benches,lastRaw.bench) ? lastRaw.bench : benches[0].id
  };
  const lastExport = (raw.lastExport && typeof raw.lastExport === 'object' && typeof raw.lastExport.name === 'string')
    ? {name: raw.lastExport.name.slice(0,120), at: Number(raw.lastExport.at)||0} : null;
  const hiddenWorkers = Array.isArray(raw.hiddenWorkers)
    ? raw.hiddenWorkers.filter(id => typeof id === 'string' && workers.some(w => w.id === id)).slice(0,500) : [];
  return {
    types, benches, qualities, workers, hiddenWorkers, rows,
    workerSort: ['newest','oldest','tons'].includes(raw.workerSort) ? raw.workerSort : 'oldest',
    theme: THEMES.includes(raw.theme) ? raw.theme : 'auto',
    accent: ACCENTS[raw.accent] ? raw.accent : 'teal',
    unit: cleanText(raw.unit,8) || 'طن',
    contact: validContact(raw.contact),
    seq: Number.isSafeInteger(raw.seq) && raw.seq >= 0 ? raw.seq : workers.length,
    updatedAt: Number.isFinite(Number(raw.updatedAt)) ? Number(raw.updatedAt) : 0,
    touched, lastExport,
    shareErr: typeof raw.shareErr === 'string' ? raw.shareErr.slice(0,300) : null,
    last
  };
}

/* ---------- التخزين ---------- */
function readState(){
  let raw='';
  try { raw = bridge && typeof bridge.read === 'function' ? String(bridge.read()||'') : ''; } catch(_) { raw=''; }
  if(!raw || raw.length < 4) return freshState();
  try { return normalizeState(JSON.parse(raw)); }
  catch(_) { keepUnreadable(raw); return freshState(); }
}
function keepUnreadable(raw){
  try {
    if(bridge && typeof bridge.storeKey === 'function'){
      bridge.storeKey('bk:corrupt', String(raw).slice(0,400000));
      bridge.storeKey('bk-corrupt-at', stampFmt.format(new Date()));
    }
  } catch(_){}
}
let state = readState();
function saveState(next){
  const text = JSON.stringify(next);
  try {
    if(!bridge || typeof bridge.store !== 'function'){ state = next; return true; }
    if(!bridge.store(text)) return false;
  } catch(_) { return false; }
  state = next;
  return true;
}

/* ---------- النسخة الاحتياطية اليومية ---------- */
const BK_DATA_KEY='bk:last', BK_AT_KEY='bk-at', BK_CORRUPT_AT_KEY='bk-corrupt-at';
const bkBridge = () => Boolean(bridge && typeof bridge.readKey === 'function' && typeof bridge.storeKey === 'function');
function keyRead(name){ try { return bkBridge() ? String(bridge.readKey(name)||'') : ''; } catch(_) { return ''; } }
function keyWrite(name,value){ try { return bkBridge() ? Boolean(bridge.storeKey(name,value)) : false; } catch(_) { return false; } }
function backupDay(){ const v = keyRead(BK_AT_KEY); return validDate(v) ? v : ''; }
function backupTick(){
  if(!bkBridge()) return;
  const today = dateKey();
  if(backupDay() === today) return;
  if(state.rows.length || state.updatedAt){
    if(!keyWrite(BK_DATA_KEY, JSON.stringify(state))) return;
  }
  keyWrite(BK_AT_KEY, today);
}

/* ---------- الحسابات: التسجيل هو المصدر الوحيد ---------- */
const rowsOf = (type,bench) => state.rows.filter(r => r.type === type && r.bench === bench);
const rowsForType = type => state.rows.filter(r => r.type === type);
const rowsForBench = bench => state.rows.filter(r => r.bench === bench);
const sumTons = list => round2(list.reduce((t,r) => t + r.tons, 0));
const benchTotal = (type,bench) => sumTons(rowsOf(type,bench));
const typeTotal = type => sumTons(rowsForType(type));
const grandTotal = () => sumTons(state.rows);
const nameOf = (list,id,fallback) => { const it = list.find(x => x.id === id); return it ? it.name : (fallback || '—'); };
const typeName = id => nameOf(state.types,id,'نوع محذوف');
const benchName = id => nameOf(state.benches,id,'ميدان محذوف');
const workerName = id => nameOf(state.workers,id,'—');
const qualityName = id => (id ? nameOf(state.qualities,id,'—') : '');
const rowQualities = r => Array.isArray(r.qualities) ? r.qualities : [];
const QSEP = '، ';
const qualityText = r => rowQualities(r).map(qualityName).filter(Boolean).join(QSEP);
const qualityKey = r => {
  const idx = rowQualities(r).map(id => state.qualities.findIndex(q => q.id === id)).filter(i => i >= 0);
  idx.sort((a,b) => a-b);
  return idx.map(i => state.qualities[i].id).join('|');
};
const qualityLabel = key => key ? key.split('|').map(qualityName).join(QSEP) : '';
function qualityNamesFrom(cell){
  if(typeof cell === 'number') cell = String(cell);
  if(typeof cell !== 'string') return [];
  return cell.split(/[،,]/).map(s => s.trim()).filter(Boolean);
}
function groupTons(list,keyFn){
  const m = new Map();
  for(const r of list){
    const k = keyFn(r);
    if(!m.has(k)) m.set(k,{tons:0,count:0});
    const g = m.get(k); g.tons = round2(g.tons + r.tons); g.count++;
  }
  return m;
}
function sortedRows(list){
  return list.slice().sort((a,b) => b.tons - a.tons || workerName(a.worker).localeCompare(workerName(b.worker),'ar'));
}
/* ترتيب صفوف العمال جوه كارت الميدان: الأحدث (افتراضي) أو الأكبر كمية */
const WORKER_SORTS = {newest:'الأحدث', oldest:'الأقدم', tons:'الأكبر كمية'};
const WORKER_SORT_NEXT = {newest:'oldest', oldest:'tons', tons:'newest'};
function sortRowsFor(list, mode){
  const indexed = list.map((r,i) => ({r, i}));
  const at = r => Number(r.at) || 0;
  if(mode === 'tons'){
    indexed.sort((a,b) => b.r.tons - a.r.tons || at(b.r) - at(a.r) || a.i - b.i);
  } else if(mode === 'oldest'){
    indexed.sort((a,b) => at(a.r) - at(b.r) || a.i - b.i);
  } else {
    indexed.sort((a,b) => at(b.r) - at(a.r) || a.i - b.i);
  }
  return indexed.map(x => x.r);
}
function sortByTons(map){
  return [...map.entries()].sort((a,b) => b[1].tons - a[1].tons);
}
/* تنبيه الاسم المكرر أو القريب: توحيد الحروف، مسافة التعديل، وأقرب اسم */
function nameKey(raw){
  return String(raw||'')
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g,'')
    .replace(/[أإآٱ]/g,'ا').replace(/ة/g,'ه').replace(/[ىئ]/g,'ي').replace(/ؤ/g,'و')
    .replace(/[^\p{L}\p{N}]+/gu,' ')
    .trim()
    .replace(/\s+/g,' ');
}
function editDistance(a,b){
  if(a === b) return 0;
  const m = a.length, n = b.length;
  if(!m) return n; if(!n) return m;
  if(Math.abs(m-n) > 3) return 99;
  let prev = Array.from({length:n+1},(_,i)=>i), cur = new Array(n+1);
  for(let i=1;i<=m;i++){
    cur[0] = i;
    for(let j=1;j<=n;j++){
      const cost = a[i-1] === b[j-1] ? 0 : 1;
      cur[j] = Math.min(prev[j]+1, cur[j-1]+1, prev[j-1]+cost);
    }
    const swap = prev; prev = cur; cur = swap;
  }
  return prev[n];
}
function matchName(list, typed, excludeId){
  const key = nameKey(typed);
  if(key.length < 2) return null;
  const items = (list||[]).filter(x => x && x.id !== excludeId);
  for(const x of items) if(nameKey(x.name) === key) return {item:x, exact:true};
  const limit = key.length <= 4 ? 1 : key.length <= 7 ? 2 : 3;
  let best = null, bestD = 99;
  for(const x of items){
    const d = editDistance(key, nameKey(x.name));
    if(d <= limit && d < bestD){ bestD = d; best = x; }
  }
  return best ? {item:best, exact:false} : null;
}
/* في شيت التعديل: ما بنحذرش على اسم التسجيل نفسه، بس بنحذر لو الاسم الجديد قريب منه */
function matchNameFor(list, typed, ownId){
  const m = matchName(list, typed);
  if(m && m.exact && m.item.id === ownId) return null;
  return m;
}
const nextId = prefix => { const n = (state.seq||0) + 1; return {id: mkId(prefix,n), seq: n}; };
function stampNow(){ const now = Date.now(); return {updatedAt: now, touched: {...state.touched, [state.last.type]: now}}; }
function stampText(ts){
  if(!ts) return 'لسه ما اتسجلش أي تعديل';
  const d = new Date(ts);
  return 'آخر تحديث: ' + stampFmt.format(d) + (dateKey(d) === dateKey() ? ' (النهارده)' : '');
}
