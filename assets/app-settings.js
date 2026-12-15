'use strict';
/* تقدير الخام — الإعدادات: الأنواع والطبايل والجودة والعمال، النسخة الاحتياطية، التطبيق. */

const KIND_LABEL = {type:'أنواع الخام', bench:'ميادين العمل', quality:'قيم الجودة', worker:'العمال'};
const kindList = kind => kind === 'type' ? state.types : kind === 'bench' ? state.benches : kind === 'quality' ? state.qualities : state.workers;
const kindKey = kind => kind === 'type' ? 'types' : kind === 'bench' ? 'benches' : kind === 'quality' ? 'qualities' : 'workers';
const kindPrefix = kind => kind === 'type' ? 't' : kind === 'bench' ? 'b' : kind === 'quality' ? 'q' : 'w';
const usedCount = (kind,id) => state.rows.filter(r =>
  (kind === 'type' && r.type === id) || (kind === 'bench' && r.bench === id) ||
  (kind === 'quality' && (r.qualities||[]).includes(id)) || (kind === 'worker' && r.worker === id)).length;

function appVersionLabel(){
  try { if(bridge && typeof bridge.appVersion === 'function'){ const v = String(bridge.appVersion()||'').trim(); if(v) return v + ' · بناء ' + APP_BUILD; } } catch(_){}
  return '';
}

function manageBlock(kind){
  const hidden = kind === 'worker' ? (state.hiddenWorkers || []) : [];
  const list = kind === 'worker' ? kindList(kind).filter(w => !hidden.includes(w.id)) : kindList(kind);
  const rows = list.map((item,i) => `<div class="mng-row" data-id="${escHtml(item.id)}">
      <span class="mng-name">${escHtml(item.name)}<span class="mng-use">${num(usedCount(kind,item.id))}</span></span>
      <span class="mng-actions">
        ${kind==='worker'?'':`<button type="button" class="mini" data-act="up" data-kind="${kind}" data-id="${escHtml(item.id)}" ${i===0?'disabled':''} aria-label="طلّع">${icon('up')}</button>
        <button type="button" class="mini" data-act="down" data-kind="${kind}" data-id="${escHtml(item.id)}" ${i===list.length-1?'disabled':''} aria-label="نزّل">${icon('down')}</button>`}
        <button type="button" class="mini" data-act="rename" data-kind="${kind}" data-id="${escHtml(item.id)}" aria-label="تعديل الاسم">${icon('edit')}</button>
        <button type="button" class="mini danger-text" data-act="del" data-kind="${kind}" data-id="${escHtml(item.id)}" aria-label="حذف">${icon('trash')}</button>
      </span></div>`).join('');
  return `<div class="set-block"><h2>${KIND_LABEL[kind]}</h2>
    <p class="sheet-copy">${kind==='worker'?'العمال بيزيدوا لوحدهم أول ما تكتب اسم جديد في الميدان. من هنا تعدّل الاسم أو تشيله من القايمة. الاسم اللي متسجل في تسجيلات بيتشال من القايمة ويفضل مربوط بتسجيلاته، وتقدر ترجّعه من تحت.':'الترتيب اللي تحت هو اللي بيظهر في الأزرار وفي ملف الإكسل. الرقم الصغير = عدد التسجيلات اللي بتستخدمه.'}</p>
    <div class="mng-list">${rows || '<p class="empty">لسه فاضي.</p>'}</div>
    ${kind==='worker'?'':`<div class="field"><input id="new-${kind}" type="text" autocomplete="off" placeholder="اسم جديد"></div>
    <div class="name-warn-box" id="warn-${kind}" role="status" hidden></div>
    <button type="button" class="secondary" data-act="add" data-kind="${kind}">${icon('plus')} إضافة</button>`}</div>`;
}

function hiddenWorkerBlock(){
  const hidden = (state.hiddenWorkers || []).filter(id => state.workers.some(w => w.id === id));
  if(!hidden.length) return '';
  const rows = hidden.map(id => {
    const w = state.workers.find(x => x.id === id);
    return `<div class="mng-row" data-id="${escHtml(w.id)}">
      <span class="mng-name">${escHtml(w.name)}<span class="mng-use">${num(usedCount('worker',w.id))}</span></span>
      <span class="mng-actions"><button type="button" class="mini" data-act="restore" data-kind="worker" data-id="${escHtml(w.id)}">رجّع</button></span></div>`;
  }).join('');
  return `<div class="set-block"><h2>أسماء متشالة</h2>
    <p class="sheet-copy">الأسماء دي اتشالت من القايمة، وباقية مربوطة بالتسجيلات اللي اتسجلت بيها. زرار «رجّع» بيرجّعها للقايمة.</p>
    <div class="mng-list">${rows}</div></div>`;
}

function settings(){
  openSheet('الإعدادات',`
    <div class="set-block"><h2>المظهر</h2>
      <div class="segments theme-seg">${THEMES.map(th=>`<label><input type="radio" name="theme-pick" value="${th}"${state.theme===th?' checked':''}><span>${THEME_LABEL[th]}</span></label>`).join('')}</div>
      <p class="sheet-copy">تلقائي بيتبع إعدادات الموبايل.</p></div>
    <div class="set-block"><h2>لون التطبيق</h2>
      <div class="color-options">${Object.entries(ACCENTS).map(([k,v])=>`<button type="button" class="color-option" data-color="${k}" aria-pressed="${state.accent===k}"><span class="color-swatch"></span>${v[0]}</button>`).join('')}</div></div>
    <div class="set-block"><h2>الوحدة</h2>
      <div class="field"><input id="unit-input" type="text" value="${escHtml(state.unit)}" maxlength="8" autocomplete="off"></div>
      <button type="button" class="secondary" id="unit-save">حفظ الوحدة</button>
      <p class="sheet-copy">الافتراضي «طن»، وبتتكتب في الإجماليات وفي ملف الإكسل.</p></div>
    <div class="set-block"><h2>رقم التواصل</h2>
      <p class="sheet-copy">الرقم اللي كارت «تواصل» بيفتح واتساب عليه. لو سيبته فاضي، الكارت مش بيظهر.</p>
      <div class="field"><input id="contact-input" type="text" inputmode="tel" dir="ltr" autocomplete="off" maxlength="15" placeholder="201234567890" value="${escHtml(state.contact||'')}"></div>
      <p class="sheet-copy">أرقام إنجليزي من غير + ولا مسافات، بكود الدولة (٢٠ لمصر).</p>
      <button type="button" class="secondary" id="contact-save">حفظ الرقم</button>
      ${state.contact?'<button type="button" class="secondary danger-text" id="contact-clear">مسح الرقم</button>':''}</div>
    ${manageBlock('type')}${manageBlock('bench')}${manageBlock('quality')}${manageBlock('worker')}${hiddenWorkerBlock()}
    <div class="set-block"><h2>النسخة الاحتياطية</h2>
      <p class="sheet-copy">التطبيق بيحفظ نسخة من بياناته لوحده مرة كل يوم بتفتح فيه، وبيحفظ آخر نسخة بس. النسخة جوه التطبيق، مش ملف في التنزيلات.</p>
      <p class="sheet-copy" id="bk-last-line">${backupLine()}</p>
      <button type="button" class="primary export-btn" id="do-export-sheet">${icon('export')} تصدير الشيت</button>
      <p class="sheet-copy export-result" id="export-result" role="status" hidden></p>
      <p class="sheet-copy" id="last-export-line">${state.lastExport && state.lastExport.name ? 'آخر ملف اتصدّر: <bdi class="file-name">'+escHtml(state.lastExport.name)+'</bdi>' : 'لسه مفيش ملف اتصدّر.'}</p>
      <button type="button" class="secondary" id="do-backups">النسخة الاحتياطية والاسترجاع</button></div>
    <div class="app-footer">
      <p class="app-version" id="app-version-line">${appVersionLabel()?'الإصدار <bdi dir="ltr">'+escHtml(appVersionLabel())+'</bdi>':''}</p>
      <p class="app-credit">تصميم التطبيق: <span class="app-credit-name">المهندس شاهر صفوت</span></p>
      <div class="contact-block${state.contact?'':' one'}">
        ${state.contact?'<button type="button" class="contact-tile" id="contact-wa" aria-label="تواصل على واتساب">\n          <span class="contact-glyph"><svg aria-hidden="true"><use href="#icon-whatsapp"/></svg></span><span class="contact-label">تواصل</span></button>':''}
        <button type="button" class="contact-tile" id="do-share-app" aria-label="مشاركة التطبيق">
          <span class="contact-glyph"><svg aria-hidden="true"><use href="#icon-share"/></svg></span><span class="contact-label">مشاركة التطبيق</span></button>
      </div>
      <p class="contact-note">اللي هيستلم ملف التطبيق لازم يسمح للموبايل بتاعه إنه يثبّت تطبيقات من خارج المتجر قبل ما يفتحه.</p>
      <hr class="app-credit-rule">
      <p class="app-credit-note">بياناتك محفوظة على الموبايل فقط، ومفيش أي بيانات بتطلع منه.</p>
      <p class="app-credit-note">المطور غير مسؤول عن أي استخدام خاطئ للتطبيق.</p>
    </div>`);
  wireSettings();
}

function wireSettings(){
  document.querySelectorAll('[name=theme-pick]').forEach(el => el.addEventListener('change',()=>{
    if(!el.checked) return;
    if(!saveState({...state,theme:el.value})){ toast('الحفظ ما تمش. جرّب تاني.'); return; }
    applyTheme(); applyAccent(); toast('المظهر: '+THEME_LABEL[el.value]);
  }));
  document.querySelectorAll('.color-option').forEach(b => b.onclick = () => {
    if(saveState({...state,accent:b.dataset.color})){ applyAccent(); settings(); } else toast('مقدرتش أحفظ اللون.');
  });
  const unitSave = $('unit-save');
  if(unitSave) unitSave.onclick = () => {
    const v = cleanText($('unit-input').value,8);
    if(!v){ toast('اكتب الوحدة، مثلاً طن.'); return; }
    if(!saveState({...state,unit:v})){ toast('الحفظ ما تمش.'); return; }
    renderAll(); settings(); toast('الوحدة: '+v);
  };
  const bk = $('do-backups'); if(bk) bk.onclick = backupsScreen;
  const expBtn = $('do-export-sheet');
  if(expBtn) expBtn.onclick = () => {
    const r = exportSheetNow();
    const line = $('export-result');
    if(!r.ok){
      if(line){ line.hidden = false; line.textContent = r.reason; }
      toast(r.reason);
      return;
    }
    if(line){
      line.hidden = false;
      line.innerHTML = 'اتصدّر في ' + escHtml(r.folder || 'التنزيلات') + ': <bdi class="file-name">' + escHtml(r.name) + '</bdi>';
    }
    const lastLine = $('last-export-line');
    if(lastLine) lastLine.innerHTML = 'آخر ملف اتصدّر: <bdi class="file-name">' + escHtml(r.name) + '</bdi>';
    toast(r.shared ? 'اتصدّر الشيت واتفتح شاره المشاركة' : 'اتصدّر الشيت في التنزيلات');
  };
  const cSave = $('contact-save');
  if(cSave) cSave.onclick = () => {
    const raw = toAsciiDigits($('contact-input').value).replace(/[^0-9]/g,'');
    if(!validContact(raw)){ toast('اكتب الرقم بأرقام إنجليزي، من ٨ لـ١٥ رقم، من غير + ولا مسافات.'); return; }
    if(!saveState({...state,contact:raw})){ toast('الحفظ ما تمش.'); return; }
    settings(); toast('تم حفظ رقم التواصل.');
  };
  const cClear = $('contact-clear');
  if(cClear) cClear.onclick = () => {
    if(!saveState({...state,contact:''})){ toast('الحفظ ما تمش.'); return; }
    settings(); toast('اتمسح رقم التواصل.');
  };
  const wa = $('contact-wa'); if(wa) wa.onclick = e => { e.preventDefault(); contactWhatsApp(); };
  const sh = $('do-share-app'); if(sh) sh.onclick = () => shareApp();
  for(const kind of ['type','bench','quality']){
    const inp = $('new-'+kind), box = $('warn-'+kind);
    if(!inp || !box) continue;
    const runWarn = () => {
      const typed = cleanText(inp.value, 60);
      nameWarnBox(box, typed ? matchName(kindList(kind), typed) : null, {
        use: item => { inp.value = item.name; nameWarnBox(box, null); },
        rename: item => renameEntryConfirm(kind, item, inp.value, settings)
      });
    };
    inp.addEventListener('input', runWarn);
    inp.addEventListener('keyup', runWarn);
    inp.addEventListener('change', runWarn);
  }
  document.querySelectorAll('[data-act]').forEach(el => el.onclick = () => listAction(el.dataset.act, el.dataset.kind, el.dataset.id));
}

function listAction(act,kind,id){
  const key = kindKey(kind), list = kindList(kind).slice();
  if(act === 'add'){
    const input = $('new-'+kind);
    const name = cleanText(input ? input.value : '',60);
    if(!name){ toast('اكتب اسم الأول.'); return; }
    if(list.some(x => x.name === name)){ toast('الاسم ده موجود بالفعل.'); return; }
    list.push({id: kindPrefix(kind)+'-new-'+Date.now().toString(36), name});
    if(!saveState({...state,[key]:list})){ toast('الحفظ ما تمش.'); return; }
    renderAll(); renderWorkerSuggest(); settings(); toast('اتضاف: '+name); return;
  }
  const i = list.findIndex(x => x.id === id);
  if(i < 0) return;
  if(act === 'up' || act === 'down'){
    const j = act === 'up' ? i-1 : i+1;
    if(j < 0 || j >= list.length) return;
    const tmp = list[i]; list[i] = list[j]; list[j] = tmp;
    if(!saveState({...state,[key]:list})){ toast('الحفظ ما تمش.'); return; }
    renderAll(); renderWorkerSuggest(); settings(); return;
  }
  if(act === 'rename'){
    const item = list[i];
    openSheet('تعديل الاسم',`<label class="field-label" for="ren-input">الاسم</label>
      <div class="field"><input id="ren-input" type="text" value="${escHtml(item.name)}" maxlength="60" autocomplete="off"></div>
      <p class="message error" id="ren-error" role="alert" hidden></p>
      <button type="button" class="primary" id="ren-save">حفظ</button>
      <button type="button" class="secondary" id="ren-cancel">رجوع</button>`, settings);
    $('ren-cancel').onclick = settings;
    $('ren-save').onclick = () => {
      const name = cleanText($('ren-input').value,60);
      const err = $('ren-error');
      if(!name){ err.textContent='اكتب الاسم.'; err.hidden=false; return; }
      if(list.some(x => x.name === name && x.id !== id)){ err.textContent='فيه اسم تاني بالاسم ده.'; err.hidden=false; return; }
      list[i] = {...item, name};
      if(!saveState({...state,[key]:list})){ err.textContent='الحفظ ما تمش.'; err.hidden=false; return; }
      renderAll(); renderWorkerSuggest(); settings(); toast('اتعدل الاسم.');
    };
    return;
  }
  if(act === 'restore'){
    const hidden = state.hiddenWorkers || [];
    if(!hidden.includes(id)) return;
    if(!saveState({...state, hiddenWorkers: hidden.filter(x => x !== id)})){ toast('الحفظ ما تمش.'); return; }
    renderAll(); renderWorkerSuggest(); settings(); toast('الاسم رجع للقايمة.'); return;
  }
  if(act === 'del'){
    if(kind === 'worker'){ confirmDeleteWorker(id, settings); return; }
    const n = usedCount(kind,id);
    const item = list[i];
    openSheet('حذف',`<p class="sheet-copy">هيتحذف «${escHtml(item.name)}» من القايمة.</p>
      <button type="button" class="primary danger" id="del2-yes">حذف</button><button type="button" class="secondary" id="del2-no">رجوع</button>`, settings);
    $('del2-no').onclick = settings;
    $('del2-yes').onclick = () => {
      const next = list.filter(x => x.id !== id);
      if(!saveState({...state,[key]:next})){ toast('الحذف ما تمش.'); return; }
      renderAll(); settings(); toast('اتحذف.');
    };
  }
}

/* ---------- النسخة الاحتياطية ---------- */
function backupLine(){
  if(!bkBridge()) return 'النسخة الاحتياطية مش متاحة في النسخة دي.';
  const day = backupDay(), has = keyRead(BK_DATA_KEY).length > 3;
  const out = [];
  out.push(has && day ? 'آخر نسخة احتياطية: <bdi>'+escHtml(dayFmt.format(new Date(day+'T12:00:00')))+'</bdi>' : 'لسه مفيش نسخة احتياطية محفوظة.');
  const bad = keyRead(BK_CORRUPT_AT_KEY);
  if(bad) out.push('فيه كمان نسخة غير مقروءة محفوظة من <bdi dir="ltr">'+escHtml(bad)+'</bdi>.');
  return out.join('<br>');
}
function backupsScreen(){
  const day = backupDay(), has = keyRead(BK_DATA_KEY).length > 3;
  const body = has
    ? `<div class="bk-row"><div class="bk-when"><strong>${escHtml(dayFmt.format(new Date(day+'T12:00:00')))}</strong></div><button type="button" class="secondary" id="bk-restore">استرجاع</button></div>`
    : '<p class="sheet-copy">لسه مفيش نسخة احتياطية. النسخة بتتعمل أول ما تفتح التطبيق في يوم جديد.</p>';
  const bad = keyRead(BK_CORRUPT_AT_KEY);
  const badLine = bad ? `<p class="sheet-copy">فيه نسخة غير مقروءة محفوظة من <bdi dir="ltr">${escHtml(bad)}</bdi>، محفوظة عشان ما تضيعش.</p>` : '';
  openSheet('النسخة الاحتياطية',`<p class="sheet-copy">التطبيق بيحفظ نسخة من بياناته لوحده مرة كل يوم بتفتح فيه، وبيحفظ آخر نسخة بس. النسخة دي جوه التطبيق، مش ملف في التنزيلات.</p>${body}${badLine}<button type="button" class="secondary" id="bk-back">رجوع</button>`);
  const r = $('bk-restore'); if(r) r.onclick = confirmRestore;
  const back = $('bk-back'); if(back) back.onclick = settings;
}
function confirmRestore(){
  const day = backupDay();
  if(!day || keyRead(BK_DATA_KEY).length < 4){ toast('مفيش نسخة احتياطية تسترجعها.'); return; }
  openSheet('استرجاع النسخة',`<p class="sheet-copy">هيتم استرجاع بيانات <bdi>${escHtml(dayFmt.format(new Date(day+'T12:00:00')))}</bdi>، وكل البيانات الحالية هتتبدل بيها.</p>
    <button type="button" class="primary" id="bk-yes">استرجع النسخة</button><button type="button" class="secondary" id="bk-no">رجوع</button>`);
  $('bk-no').onclick = backupsScreen;
  $('bk-yes').onclick = restoreBackup;
}
function restoreBackup(){
  const day = backupDay(), raw = keyRead(BK_DATA_KEY);
  if(raw.length < 4 || !day){ toast('مفيش نسخة احتياطية تسترجعها.'); return; }
  let next = null;
  try { next = normalizeState(JSON.parse(raw)); } catch(_) { next = null; }
  if(!next){ toast('النسخة دي مش مقروءة، فما اترجعتش.'); return; }
  if(!saveState(next)){ toast('الاسترجاع ما تمش. جرّب تاني.'); return; }
  closeSheet(); restartApp(true);
}
function restartApp(){
  try { if(bridge && typeof bridge.restart === 'function'){ bridge.restart(); return; } } catch(_){}
  location.reload();
}

/* ---------- التواصل ومشاركة التطبيق ---------- */
function contactWhatsApp(){
  const tel = state.contact || '';
  if(!tel) return;
  const url = 'https://wa.me/' + tel;
  try {
    if(bridge && typeof bridge.openUrlPkg === 'function'){
      if(bridge.openUrlPkg(url,'com.whatsapp')) return;
      if(bridge.openUrlPkg(url,'com.whatsapp.w4b')) return;
      if(bridge.openUrlPkg('tel:+'+tel,null)) return;
    }
  } catch(_){}
  toast('مقدرتش أفتح واتساب ولا الاتصال. الرقم: +' + tel);
}
let shareTapAt = 0;
function shareApp(){
  const now = Date.now();
  if(now - shareTapAt < 700) return;
  shareTapAt = now;
  let ver = '';
  try { if(bridge && typeof bridge.appVersion === 'function') ver = String(bridge.appVersion()||'').trim(); } catch(_){}
  const name = 'ore-estimate-' + (ver || '1.9.4') + '-' + APP_BUILD + '.apk';
  const tile = $('do-share-app');
  if(tile) tile.classList.add('is-pressed');
  setTimeout(()=>{
    let direct = '';
    try {
      if(!(bridge && typeof bridge.shareApkDirect === 'function')) direct = 'method-missing';
      else direct = String(bridge.shareApkDirect(name)||'') || 'empty-return';
    } catch(err){ direct = 'js:' + ((err && err.message) || err); }
    let copy = '';
    if(String(direct).indexOf('ok') !== 0){
      try {
        if(!(bridge && typeof bridge.shareApk === 'function')) copy = 'method-missing';
        else copy = String(bridge.shareApk(name)||'') || 'empty-return';
      } catch(err){ copy = 'js:' + ((err && err.message) || err); }
    }
    const ok = String(direct).indexOf('ok') === 0 || (copy && String(copy).indexOf('ok') === 0);
    if(tile) tile.classList.toggle('is-pressed',!ok);
    try { saveState({...state, shareErr: ok ? null : ('بناء '+APP_BUILD+': '+direct+(copy?(' / '+copy):'')).slice(0,300)}); } catch(_){}
    if(ok){
      openSheet('شارك التطبيق',`<p class="sheet-copy">اتفتح شيت المشاركة بملف <bdi class="file-name">${escHtml(name)}</bdi>.</p>
        <p class="sheet-copy">اللي هيستلم الملف لازم يسمح للموبايل بتاعه إنه يثبّت تطبيقات من خارج المتجر قبل ما يفتحه.</p>
        <button type="button" class="secondary" id="app-share-done">تمام</button>`);
      const done = $('app-share-done'); if(done) done.onclick = closeSheet;
    } else {
      openSheet('مشاركة التطبيق',`<p class="sheet-copy">المشاركة ما تمتش.</p>
        <p class="sheet-copy file-name" dir="ltr">${escHtml(direct)}${copy?(' / '+escHtml(copy)):''}</p>
        <button type="button" class="secondary" id="app-share-done">تمام</button>`);
      const done = $('app-share-done'); if(done) done.onclick = closeSheet;
    }
  },80);
}
