'use strict';
/* تقدير الخام — الواجهة: الطبلية، ميادين العمل، الإجماليات، تعديل الصفوف. */

const escHtml = s => String(s).replace(/[&<>"]/g,c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const icon = n => `<svg aria-hidden="true"><use href="#icon-${n}"/></svg>`;
const arabicDigits = s => String(s).replace(/[٠-٩۰-۹]/g,d => String('٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹'.indexOf(d)%10)).trim();
function parseTons(raw){
  const t = arabicDigits(raw).replace(/[٫\u066B]/g,'.').replace(/[٬\u066C,،\s]/g,'');
  if(!/^\d+(\.\d{1,3})?$/.test(t)) return null;
  const n = Number(t);
  return isFinite(n) && n > 0 ? round2(n) : null;
}

/* ---------- المظهر ---------- */
const dark = matchMedia('(prefers-color-scheme: dark)');
function isDark(){ const t = state.theme; if(t === 'light') return false; if(t === 'dark') return true; return dark.matches; }
function applyTheme(){
  document.documentElement.dataset.theme = isDark() ? 'dark' : 'light';
  const btn = $('theme-btn');
  if(btn){ btn.innerHTML = `<svg><use href="${THEME_ICON[state.theme]||'#icon-theme-auto'}"/></svg>`;
    btn.setAttribute('aria-label','المظهر: '+(THEME_LABEL[state.theme]||'تلقائي'));
    btn.title = 'المظهر: '+(THEME_LABEL[state.theme]||'تلقائي'); }
}
function applyAccent(){
  const a = ACCENTS[state.accent] || ACCENTS.amber, r = document.documentElement.style;
  r.setProperty('--accent', a[1]); r.setProperty('--accent-soft', a[2]); r.setProperty('--accent-2', a[3]); r.setProperty('--accent-ink', a[4]);
  r.setProperty('--swatch', a[1]);
}
function toast(message){
  const t = $('toast'); if(!t) return;
  t.textContent = message; t.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(()=>{ t.hidden = true; }, 2600);
}

/* ---------- الشيت ---------- */
let afterSheetClose = null;
let sheetOpenedAt = 0, sheetDismiss = null, sheetWired = false;
/* الضغط على الفراغ اللي برة الشيت (الخلفية المعتمة) بيقفل الشيت زي X بالظبط */
function wireSheetDismiss(){
  const dlg = $('sheet');
  if(!dlg || sheetWired) return;
  sheetWired = true;
  let downOnBackdrop = false, downAt = 0;
  const fresh = () => downAt > sheetOpenedAt;   /* الضغطة بدأت بعد ما الشيت فتح، يعني ضغطة مقصودة على الفراغ */
  dlg.addEventListener('pointerdown', e => { downAt = Date.now(); downOnBackdrop = e.target === dlg; });
  dlg.addEventListener('pointerup', e => {
    const ok = downOnBackdrop && e.target === dlg && fresh();
    downOnBackdrop = false;
    if(ok) dismissSheet();
  });
  dlg.addEventListener('click', e => {
    if(e.target === dlg && fresh()) dismissSheet();
  });
  dlg.addEventListener('cancel', e => { e.preventDefault(); dismissSheet(); });
}
function openSheet(title,html,onDismiss){
  $('sheet-title').textContent = title;
  $('sheet-content').innerHTML = html;
  sheetDismiss = typeof onDismiss === 'function' ? onDismiss : null;
  sheetOpenedAt = Date.now();
  if(!$('sheet').open) $('sheet').showModal();
  wireSheetDismiss();
}
function dismissSheet(){
  const fn = sheetDismiss; sheetDismiss = null;
  if(typeof fn === 'function'){ fn(); } else { closeSheet(); }
}
function closeSheet(){ sheetDismiss = null; if($('sheet').open) $('sheet').close();
  const box = $('worker-suggest'); if(box && !box.hidden){ try{ renderWorkerSuggest(); }catch(_){} } }
function runAfterSheetClose(){ const fn = afterSheetClose; afterSheetClose = null; if(fn) fn(); }

/* ---------- التابات ---------- */
let active = 'bench';
function show(tab){
  active = tab;
  for(const id of ['bench','benches','totals']){
    const sec = $(id), btn = $('tab-'+id);
    if(sec) sec.hidden = id !== tab;
    if(btn) btn.setAttribute('aria-selected', String(id === tab));
  }
  renderAll();
  window.scrollTo(0,0);
}
function appBack(){
  if($('sheet').open){ closeSheet(); return true; }
  if(active !== 'bench'){ show('bench'); return true; }
  return false;
}

/* ---------- رسم الطبلية ---------- */
function renderTypeBenchChips(){
  const typeBox = $('type-seg');
  if(typeBox){
    typeBox.innerHTML = state.types.map(t => `<label><input type="radio" name="ore-type" value="${escHtml(t.id)}"${t.id===state.last.type?' checked':''}><span>${escHtml(t.name)}</span></label>`).join('');
    typeBox.querySelectorAll('input').forEach(el => el.onchange = () => {
      state.last.type = el.value; saveState(state); renderAll();
    });
  }
  renderBenchPicker();
}
let qualityInputOpen = false;
function renderQualityInput(){
  const wrap = $('quality-input-wrap'), toggle = $('quality-add-toggle');
  if(!wrap || !toggle) return;
  wrap.hidden = !qualityInputOpen;
  toggle.textContent = qualityInputOpen ? 'إلغاء' : '+ جودة جديدة';
  toggle.setAttribute('aria-expanded', String(qualityInputOpen));
  toggle.onclick = () => { qualityInputOpen = !qualityInputOpen; renderQualityInput(); if(qualityInputOpen){ const i=$('quality'); if(i) i.focus(); } };
  const input = $('quality');
  if(input) input.onkeydown = e => {
    if(e.key !== 'Enter') return;
    e.preventDefault();
    commitTypedQuality();
  };
}
function commitTypedQuality(){
  const input = $('quality'); if(!input) return false;
  const typed = cleanText(input.value, 60);
  if(!typed) return false;
  const qid = qualityIdFor(typed);
  input.value = '';
  const now = selectedQualityIds();
  if(qid && !now.includes(qid)) now.push(qid);
  qualityInputOpen = false;
  renderQualityChips(now);
  return true;
}
function renderBenchPicker(){
  const pick = $('bench-pick'), label = $('bench-pick-label');
  if(!pick || !label) return;
  const chosen = state.benches.find(b => b.id === state.last.bench) || null;
  label.textContent = chosen ? chosen.name : 'لسه مختارناش ميدان العمل';
  label.classList.toggle('is-empty', !chosen);
  pick.setAttribute('aria-expanded','false');
  pick.onclick = openBenchMenu;
}
function openBenchMenu(){
  const rows = state.benches.map(b => {
    const on = b.id === state.last.bench;
    return `<button type="button" class="menu-row${on?' is-on':''}" data-pick="${escHtml(b.id)}"${on?' aria-current="true"':''}>
      <span>${escHtml(b.name)}</span>${on?icon('check'):''}</button>`;
  }).join('');
  openSheet('ميدان العمل', `${rows ? `<div class="menu-list">${rows}</div>` : '<p class="empty">مفيش ميادين لسه. ضيفها من الإعدادات.</p>'}
    <button type="button" class="secondary" id="bench-menu-close">إلغاء</button>`);
  document.querySelectorAll('#sheet-content [data-pick]').forEach(el => el.onclick = () => {
    state.last.bench = el.dataset.pick;
    saveState(state);
    closeSheet();
    renderAll();
  });
  const close = $('bench-menu-close');
  if(close) close.onclick = closeSheet;
}
function renderQualityChips(selected){
  const box = $('quality-chips'); if(!box) return;
  const on = Array.isArray(selected) ? selected : (selected ? [selected] : []);
  box.innerHTML = state.qualities.map(q =>
    `<button type="button" class="chip${on.includes(q.id)?' is-on':''}" data-quality="${escHtml(q.id)}" aria-pressed="${on.includes(q.id)}">${escHtml(q.name)}</button>`).join('');
  box.querySelectorAll('[data-quality]').forEach(el => el.onclick = () => {
    el.classList.toggle('is-on');
    el.setAttribute('aria-pressed', String(el.classList.contains('is-on')));
    if(el.classList.contains('is-on') && $('quality')) $('quality').value = '';
  });
  renderQualityInput();
}
function selectedQualityIds(){
  return [...document.querySelectorAll('#quality-chips .chip.is-on')].map(b => b.dataset.quality);
}
function renderBench(){
  renderTypeBenchChips();
  renderQualityChips(selectedQualityIds());
}

/* ---------- رسم ميادين العمل ---------- */
const expandedAreas = new Set();
function workerRowsHtml(list,key){
  if(!list.length) return '';
  return `<div class="area-rows">${sortRowsFor(list, state.workerSort).map(r => `
      <div class="bench-row" data-row="${escHtml(r.id)}">
        <div class="row-main"><span class="row-worker">${escHtml(workerName(r.worker))}</span>
          ${qualityText(r)?`<span class="row-q">${escHtml(qualityText(r))}</span>`:''}</div>
        <div class="row-side"><strong class="row-tons">${fmtTons(r.tons)} ${escHtml(state.unit)}</strong>
          <div class="row-acts">
            <button type="button" class="row-action" data-edit="${escHtml(r.id)}" aria-label="تعديل ${escHtml(workerName(r.worker))}">${icon('edit')} تعديل</button>
            <button type="button" class="row-action row-del" data-del="${escHtml(r.id)}" aria-label="حذف ${escHtml(workerName(r.worker))} ${fmtTons(r.tons)} ${escHtml(state.unit)}">${icon('trash')} حذف</button>
          </div></div>
      </div>`).join('')}
      <p class="bench-stamp">${escHtml(stampText(state.touched[key]))}</p></div>`;
}
/* أسماء متسجلة أكتر من مرة في نفس الميدان: سطر تحذير + زر دمج */
function dupGroups(list){
  const m = new Map();
  for(const r of list){ if(!m.has(r.worker)) m.set(r.worker, []); m.get(r.worker).push(r); }
  return [...m.values()].filter(g => g.length > 1);
}
function dupLineHtml(g){
  const rows = sortRowsFor(g, 'newest');
  return `<div class="dup-line">
      <span class="dl-text">${escHtml(workerName(rows[0].worker))} متسجل ${num(rows.length)} مرات: ${rows.map(r => fmtTons(r.tons)).join(' · ')}</span>
      <button type="button" class="chip dl-merge" data-merge="${escHtml(rows.map(r => r.id).join(','))}">دمج</button>
    </div>`;
}
function mergeConfirm(ids){
  const rows = state.rows.filter(r => ids.includes(r.id));
  if(rows.length < 2) return;
  const newest = sortRowsFor(rows, 'newest')[0];
  const total = sumTons(rows);
  const qs = [...new Set(rows.reduce((all,r) => all.concat(rowQualities(r)), []))];
  const unit = escHtml(state.unit);
  openSheet('دمج التسجيلات', `
    <p class="sheet-copy"><strong>${escHtml(workerName(newest.worker))}</strong> في ${escHtml(benchName(newest.bench))} متسجل ${num(rows.length)} مرات: ${sortRowsFor(rows,'newest').map(r => `<strong>${fmtTons(r.tons)} ${unit}</strong>`).join(' · ')}.</p>
    <p class="sheet-copy">هيتحولوا لتسجيل واحد بكمية <strong>${fmtTons(total)} ${unit}</strong>${qs.length?(' · '+escHtml(qs.map(qualityName).join(QSEP))):''}.</p>
    <button type="button" class="primary" id="mg-yes">دمج في تسجيل واحد</button>
    <button type="button" class="secondary" id="mg-no">إلغاء</button>`);
  $('mg-no').onclick = closeSheet;
  $('mg-yes').onclick = () => {
    const keep = newest;
    const drop = new Set(rows.filter(r => r.id !== keep.id).map(r => r.id));
    const next = state.rows
      .filter(r => !drop.has(r.id))
      .map(r => r.id === keep.id ? {...r, tons: total, qualities: qs, at: Date.now()} : r);
    if(!saveState({...state, rows: next, ...touchState(keep.type, keep.bench)})){ closeSheet(); toast('الدمج ما تمش. جرّب تاني.'); return; }
    closeSheet(); renderAll(); toast('اتدمجوا في تسجيل واحد.');
  };
}
function renderBenches(){
  const box = $('benches-view'); if(!box) return;
  const head = `<div class="card"><p class="bench-stamp" id="areas-stamp">${escHtml(stampText(state.updatedAt))}</p></div>`;
  if(!state.rows.length){
    box.innerHTML = head + `<div class="card"><p class="empty">لسه مفيش أي كمية مسجلة. افتح تاب «ميدان العمل» وابدأ.</p></div>`;
    return;
  }
  box.innerHTML = head + state.types.filter(t => rowsForType(t.id).length).map(t => {
    const benches = state.benches.filter(b => rowsForBench(b.id).some(r => r.type === t.id));
    return `<div class="card type-card">
      <div class="type-top"><h2>${escHtml(t.name)}</h2><strong>${fmtTons(typeTotal(t.id))} ${escHtml(state.unit)}</strong>
        <button type="button" class="sort-chip" data-sort="${state.workerSort}" aria-label="ترتيب العمال: ${WORKER_SORTS[state.workerSort]}، دوس لتغيير الترتيب">${WORKER_SORTS[state.workerSort]}</button></div>
      ${benches.map(b => {
        const list = rowsOf(t.id,b.id), key = t.id+'|'+b.id;
        return `<div class="bench-head"><div class="bench-line is-static">
          <span class="bl-name">${escHtml(b.name)}</span>
          <span class="bl-count">${num(list.length)} عامل</span>
          <strong class="bl-tons">${fmtTons(sumTons(list))} ${escHtml(state.unit)}</strong>
          </div></div>
          ${dupGroups(list).map(dupLineHtml).join('')}
          ${workerRowsHtml(list,key)}`;
      }).join('')}
    </div>`;
  }).join('');
  box.querySelectorAll('[data-sort]').forEach(el => el.onclick = e => {
    e.stopPropagation();
    const next = WORKER_SORT_NEXT[state.workerSort] || 'newest';
    if(!saveState({...state, workerSort: next})){ toast('الترتيب ما اتحفظش. جرّب تاني.'); return; }
    renderBenches();
  });
  box.querySelectorAll('[data-edit]').forEach(el => el.onclick = e => { e.stopPropagation(); editRow(el.dataset.edit); });
  box.querySelectorAll('[data-del]').forEach(el => el.onclick = e => { e.stopPropagation(); confirmDeleteRow(el.dataset.del); });
  box.querySelectorAll('[data-merge]').forEach(el => el.onclick = e => { e.stopPropagation(); mergeConfirm(el.dataset.merge.split(',')); });
}

/* ---------- رسم الإجماليات ---------- */
function typeCard(label, tons){
  return `<div class="card summary-card totals-card">
    <div class="totals">
      <div class="type-box"><span class="kicker">نوع الخام</span><strong>${escHtml(label)}</strong></div>
      <div class="num-box"><span class="kicker">إجمالي التقدير</span><strong>${fmtTons(tons)} ${escHtml(state.unit)}</strong></div>
    </div>
  </div>`;
}
function section(title,rows,note){
  if(!rows.length) return '';
  return `<div class="card"><div class="sec-head"><h2>${escHtml(title)}</h2>${note?`<p>${escHtml(note)}</p>`:''}</div>
    <div class="tbl">${rows.join('')}</div></div>`;
}
const line = (label,tons,extra) => `<div class="tbl-row"><span class="tl">${escHtml(label)}</span>${extra?`<span class="te">${escHtml(extra)}</span>`:''}<strong class="tv">${fmtTons(tons)}</strong></div>`;
function renderTotals(){
  const box = $('totals-view'); if(!box) return;
  const head = `<div class="card stamp-card"><p class="bench-stamp">${escHtml(stampText(state.updatedAt))}</p></div>`;
  const typesWithRows = state.types.filter(t => rowsForType(t.id).length);
  const orphans = state.rows.filter(r => !state.types.some(t => t.id === r.type));
  if(!typesWithRows.length && !orphans.length){
    box.innerHTML = head + `<div class="card"><p class="empty">لسه مفيش أرقام. الإجماليات بتتحسب من التسجيلات نفسها.</p></div>`;
    return;
  }
  box.innerHTML = head
    + typesWithRows.map(t => typeCard(t.name, typeTotal(t.id))).join('')
    + (orphans.length ? typeCard('بدون نوع', sumTons(orphans)) : '');
}

function renderAll(){
  try { renderBench(); } catch(e) { console.error('bench',e); }
  try { renderBenches(); } catch(e) { console.error('benches',e); }
  try { renderTotals(); } catch(e) { console.error('totals',e); }
  try { renderReplaceBar(); } catch(e) { console.error('replace-bar',e); }
}

/* ---------- إضافة صف ---------- */
function workerIdFor(name){
  const clean = cleanText(name,60);
  if(!clean) return null;
  const found = state.workers.find(w => w.name === clean);
  if(found){
    const hidden = state.hiddenWorkers || [];
    if(hidden.includes(found.id)) state = {...state, hiddenWorkers: hidden.filter(id => id !== found.id)};
    return found.id;
  }
  const id = 'w-new-' + Date.now().toString(36);
  state = {...state, workers: state.workers.concat([{id,name:clean}])};
  return id;
}
function qualityIdFor(name){
  const clean = cleanText(name,60);
  if(!clean) return null;
  const found = state.qualities.find(q => q.name === clean);
  if(found) return found.id;
  const id = 'q-new-' + Date.now().toString(36);
  state = {...state, qualities: state.qualities.concat([{id,name:clean}])};
  return id;
}
function appendEntry(name, tons, qs){
  const err = $('add-error');
  const worker = workerIdFor(name);
  const row = {id:'r-'+Date.now().toString(36)+Math.random().toString(36).slice(2,5), type:state.last.type, bench:state.last.bench, worker, tons, qualities:qs, at:Date.now()};
  const next = {...state, rows: state.rows.concat([row]), ...touchState(state.last.type,state.last.bench)};
  if(!saveState(next)){ if(err){ err.textContent = 'الحفظ ما تمش. جرّب تاني.'; err.hidden = false; } return false; }
  if(err){ err.textContent = ''; err.hidden = true; }
  $('worker').value=''; $('tons').value=''; $('quality').value='';
  workerPicked = null;
  renderQualityChips(null); renderAll();
  try { refreshWorkerWarn(); } catch(_){}
  try { renderWorkerSuggest(); } catch(_){}
  try { const wb = $('worker-suggest'); if(wb) wb.hidden = true; } catch(_){}
  clearPendingReplace();
  const summary = $('add-summary');
  if(summary) summary.textContent = `اتسجل: ${name} · ${fmtTons(tons)} ${state.unit} · إجمالي الميدان ${fmtTons(benchTotal(state.last.type,state.last.bench))} ${state.unit}`;
  showSavedFlash();
  /* نقفل الكيبورد ونتأكد إن «تم الحفظ» ظاهر مهما كانت الشاشة متزحزحة */
  try { if(document.activeElement && document.activeElement.blur) document.activeElement.blur(); } catch(_){}
  const flashEl = $('saved-flash');
  if(flashEl) { try { flashEl.scrollIntoView({block:'nearest'}); } catch(_){ flashEl.scrollIntoView(); } }
  return true;
}
function addRow(){
  const err = $('add-error');
  const showErr = m => { if(err){ err.textContent = m; err.hidden = !m; } };
  const name = cleanText($('worker').value,60);
  const tons = parseTons($('tons').value);
  if(!name){ showErr('اكتب اسم العامل الأول.'); $('worker').focus(); return; }
  if(tons === null){ showErr('الكمية لازم تكون رقم أكبر من صفر، بالطن.'); $('tons').focus(); return; }
  const typedQuality = cleanText($('quality').value,60);
  const qs = selectedQualityIds();
  if(typedQuality){ const qid = qualityIdFor(typedQuality); if(qid && !qs.includes(qid)) qs.push(qid); }
  /* الاسم لو متسجل قبل كده في نفس الميدان: بنسأله يستبدل، مش بنضيف تسجيل تاني من غير ما يقول */
  const found = state.workers.find(w => nameKey(w.name) === nameKey(name));
  const existing = found ? recordsForWorkerInBench(found.id, state.last.type, state.last.bench) : [];
  if(existing.length){
    showErr('');
    const pending = pendingReplace && pendingReplace.workerId === found.id;
    if(pending && existing.length === 1){ applyReplace(found.name, tons, qs, existing); return; }
    openReplaceSheet({name: found.name, tons, qs, rows: existing});
    return;
  }
  appendEntry(name, tons, qs);
}
let savedFlashTimer = null;
function showSavedFlash(){
  const flash = $('saved-flash');
  if(!flash) return;
  flash.hidden = false;
  flash.classList.remove('is-on');
  void flash.offsetWidth;
  flash.classList.add('is-on');
  clearTimeout(savedFlashTimer);
  savedFlashTimer = setTimeout(() => { flash.hidden = true; flash.classList.remove('is-on'); }, 9000);
}
function hideSavedFlash(){
  const flash = $('saved-flash');
  if(flash){ flash.hidden = true; flash.classList.remove('is-on'); }
  clearTimeout(savedFlashTimer);
}

/* ---------- تعديل صف ---------- */
function editRow(id){
  const row = state.rows.find(r => r.id === id);
  if(!row) return;
  const chips = state.qualities.map(q => `<button type="button" class="chip${rowQualities(row).includes(q.id)?' is-on':''}" data-q="${escHtml(q.id)}" aria-pressed="${rowQualities(row).includes(q.id)}">${escHtml(q.name)}</button>`).join('');
  openSheet('تعديل التسجيل',`
    <label class="field-label" for="edit-worker">العامل</label>
    <div class="field"><input id="edit-worker" type="text" value="${escHtml(workerName(row.worker))}" autocomplete="off"></div>
    <div class="name-warn-box" id="edit-worker-warn" hidden></div>
    <label class="field-label" for="edit-tons">الكمية (${escHtml(state.unit)})</label>
    <div class="field tons-field"><input id="edit-tons" type="text" inputmode="decimal" value="${escHtml(String(row.tons))}"></div>
    <fieldset class="chips-field"><legend class="field-label">الجودة</legend><div class="chips" id="edit-quality-chips">${chips}</div>
      <div class="field"><input id="edit-quality" type="text" autocomplete="off" placeholder="أو اكتب جودة جديدة"></div></fieldset>
    <p class="sheet-copy">الميدان: ${escHtml(benchName(row.bench))} · ${escHtml(typeName(row.type))}</p>
    <p class="message error" id="edit-error" role="alert" hidden></p>
    <button type="button" class="primary" id="edit-save">${icon('check')} حفظ التعديل</button>
    <button type="button" class="secondary danger-text" id="edit-delete">${icon('trash')} حذف التسجيل</button>
    <button type="button" class="secondary" id="edit-cancel">إلغاء</button>`);
  const ewInput = $('edit-worker'), ewBox = $('edit-worker-warn');
  if(ewInput && ewBox){
    const refresh = () => {
      const typed = cleanText(ewInput.value, 60);
      nameWarnBox(ewBox, typed ? matchNameFor(state.workers, typed, row.worker) : null, {
        use: item => { ewInput.value = item.name; nameWarnBox(ewBox, null); },
        rename: item => renameEntryConfirm('worker', item, ewInput.value, () => { editRow(row.id); })
      });
    };
    ewInput.addEventListener('input', refresh);
    ewInput.addEventListener('keyup', refresh);
    ewInput.addEventListener('change', refresh);
  }
  const box = $('edit-quality-chips');
  box.querySelectorAll('[data-q]').forEach(el => el.onclick = () => {
    el.classList.toggle('is-on');
    el.setAttribute('aria-pressed', String(el.classList.contains('is-on')));
    if(el.classList.contains('is-on')) $('edit-quality').value='';
  });
  $('edit-cancel').onclick = closeSheet;
  $('edit-save').onclick = () => {
    const err = $('edit-error');
    const name = cleanText($('edit-worker').value,60);
    const tons = parseTons($('edit-tons').value);
    if(!name){ err.textContent='اكتب اسم العامل.'; err.hidden=false; return; }
    if(tons === null){ err.textContent='الكمية لازم رقم أكبر من صفر.'; err.hidden=false; return; }
    const typed = cleanText($('edit-quality').value,60);
    const qs = [...box.querySelectorAll('.chip.is-on')].map(b => b.dataset.q);
    if(typed){ const qid = qualityIdFor(typed); if(qid && !qs.includes(qid)) qs.push(qid); }
    const worker = workerIdFor(name);
    const rows = state.rows.map(r => r.id === row.id ? {...r, worker, tons, qualities:qs, at:Date.now()} : r);
    if(!saveState({...state, rows, ...touchState(row.type,row.bench)})){ err.textContent='الحفظ ما تمش. جرّب تاني.'; err.hidden=false; return; }
    closeSheet(); renderAll(); toast('اتعدل التسجيل.');
  };
  $('edit-delete').onclick = () => {
    openSheet('حذف التسجيل',`<p class="sheet-copy">هيتحذف: ${escHtml(workerName(row.worker))} · ${fmtTons(row.tons)} ${escHtml(state.unit)} من ${escHtml(benchName(row.bench))}${qualityText(row)?(' · '+escHtml(qualityText(row))):''}.</p>
      <button type="button" class="primary danger" id="del-yes">حذف</button><button type="button" class="secondary" id="del-no">رجوع</button>`);
    $('del-no').onclick = () => editRow(row.id);
    $('del-yes').onclick = () => {
      const rows = state.rows.filter(r => r.id !== row.id);
      if(!saveState({...state, rows, ...touchState(row.type,row.bench)})){ toast('الحذف ما تمش. جرّب تاني.'); return; }
      closeSheet(); renderAll(); toast('اتحذف.');
    };
  };
}

/* ---------- حذف صف من ميادين العمل ---------- */
function confirmDeleteRow(id){
  const row = state.rows.find(r => r.id === id);
  if(!row) return;
  const who = `${workerName(row.worker)} · ${fmtTons(row.tons)} ${state.unit}`;
  openSheet('حذف التسجيل',`
    <p class="sheet-copy">هيتحذف نهائي: <strong>${escHtml(workerName(row.worker))}</strong> · ${fmtTons(row.tons)} ${escHtml(state.unit)} من ${escHtml(benchName(row.bench))} (${escHtml(typeName(row.type))})${qualityText(row)?(' · '+escHtml(qualityText(row))):''}.</p>
    <p class="sheet-copy">الكمية دي هتتشال من إجمالي الميدان ومن الإجماليات ومن ملف الإكسل.</p>
    <button type="button" class="primary danger" id="del-yes">${icon('trash')} حذف ${escHtml(who)}</button>
    <button type="button" class="secondary" id="del-no">رجوع</button>`);
  $('del-no').onclick = closeSheet;
  $('del-yes').onclick = () => {
    const rows = state.rows.filter(r => r.id !== row.id);
    if(!saveState({...state, rows, ...touchState(row.type,row.bench)})){ closeSheet(); toast('الحذف ما تمش. جرّب تاني.'); return; }
    closeSheet(); renderAll(); toast('اتحذف.');
  };
}

/* ---------- تنبيه الاسم المكرر أو القريب ---------- */
function nameWarnBox(box, match, handlers){
  if(!box) return;
  if(!match){ box.hidden = true; box.innerHTML = ''; delete box.dataset.match; return; }
  const h = handlers || {};
  const text = match.exact ? 'الاسم ده متسجل قبل كده' : 'في اسم قريب منه:';
  const key = match.item.id + '|' + (match.exact ? '1' : '0');
  /* نفس التنبيه ما بنعيدش بناءه: إعادة البناء وسط الضغط بتلغي الضغطة على «استبدال» */
  if(box.hidden || box.dataset.match !== key){
    box.innerHTML = `<div class="nw-line"><span class="nw-text">${text}</span><span class="chip nw-name">${escHtml(match.item.name)}</span></div>`
      + `<div class="nw-acts">`
      + `<button type="button" class="chip nw-use" data-nw="use">استبدال</button>`
      + `<button type="button" class="chip nw-rename" data-nw="rename">تعديل الاسم</button>`
      + `</div>`;
    box.dataset.match = key;
  }
  box.hidden = false;
  const use = box.querySelector('[data-nw="use"]'), ren = box.querySelector('[data-nw="rename"]');
  if(use) use.onclick = () => { if(typeof h.use === 'function') h.use(match.item); };
  if(ren) ren.onclick = () => { if(typeof h.rename === 'function') h.rename(match.item); };
}
/* تعديل اسم موجود: بيتحول في القايمة وفي كل التسجيلات اللي شايلة الاسم ده (الربط بالمعرّف) */
function renameEntryConfirm(kind, item, typed, back){
  const clean = cleanText(typed, 60);
  if(!clean){ toast('اكتب الاسم الأول.'); return; }
  if(nameKey(clean) === nameKey(item.name)){ toast('الاسم زي ما هو.'); return; }
  const others = kindList(kind).filter(x => x.id !== item.id);
  if(others.some(x => nameKey(x.name) === nameKey(clean))){ toast('فيه اسم تاني بالاسم ده.'); return; }
  openSheet('تعديل الاسم', `
    <p class="sheet-copy">هيتغير «${escHtml(item.name)}» لـ «${escHtml(clean)}» في القايمة وفي كل التسجيلات اللي فيها الاسم ده.</p>
    <button type="button" class="primary" id="rn-yes">تعديل الاسم</button>
    <button type="button" class="secondary" id="rn-no">إلغاء</button>`, back);
  $('rn-no').onclick = () => { if(typeof back === 'function') back(); else closeSheet(); };
  $('rn-yes').onclick = () => {
    const listKey = kindKey(kind);
    const list = kindList(kind).map(x => x.id === item.id ? {...x, name: clean} : x);
    if(!saveState({...state, [listKey]: list})){ toast('الحفظ ما تمش. جرّب تاني.'); return; }
    renderAll();
    try { renderWorkerSuggest(); } catch(_){}
    if(typeof back === 'function') back(); else closeSheet();
    toast('الاسم اتعدل.');
  };
}
/* ---------- استبدال الكمية ---------- */
function recordsForWorkerInBench(workerId, typeId, benchId){
  return state.rows
    .filter(r => r.worker === workerId && r.type === typeId && r.bench === benchId)
    .sort((a,b) => (Number(b.at)||0) - (Number(a.at)||0));
}
/* وضع الاستبدال: بيفضل شغّال بعد ما تدوس «استبدال»، مش لازم تكون كتبت الكمية الأول */
let pendingReplace = null;
function setPendingReplace(workerId, name){ pendingReplace = {workerId, name}; renderReplaceBar(); }
function clearPendingReplace(){ if(!pendingReplace) return; pendingReplace = null; renderReplaceBar(); }
function renderReplaceBar(){
  const bar = $('replace-bar'); if(!bar) return;
  if(!pendingReplace){ bar.hidden = true; bar.innerHTML = ''; return; }
  const rows = recordsForWorkerInBench(pendingReplace.workerId, state.last.type, state.last.bench);
  const bench = escHtml(benchName(state.last.bench));
  const name = escHtml(pendingReplace.name);
  const unit = escHtml(state.unit);
  const text = !rows.length
    ? `مفيش تسجيل لـ <strong>${name}</strong> في ${bench}، لو حفظت هيتضاف تسجيل جديد.`
    : rows.length === 1
      ? `هيتم استبدال كمية <strong>${name}</strong> في ${bench} — متسجل <strong>${fmtTons(rows[0].tons)} ${unit}</strong>`
      : `هيتم استبدال كمية <strong>${name}</strong> في ${bench} — متسجل ${num(rows.length)} تسجيلات (${rows.map(r => fmtTons(r.tons)).join(' · ')})`;
  bar.innerHTML = `<span class="rb-text">${text}</span><button type="button" class="chip rb-x">إلغاء الاستبدال</button>`;
  bar.hidden = false;
  const x = bar.querySelector('.rb-x');
  if(x) x.onclick = () => clearPendingReplace();
}
/* بعد ما الاستبدال يتم: نفضّي الحقول ونوري «تم الحفظ» والملخص */
function finishReplace(name, tons){
  $('worker').value=''; $('tons').value=''; $('quality').value='';
  workerPicked = null; qualityInputOpen = false;
  clearPendingReplace();
  renderQualityChips(null); renderAll();
  try { refreshWorkerWarn(); } catch(_){}
  try { renderWorkerSuggest(); } catch(_){}
  const wb = $('worker-suggest'); if(wb) wb.hidden = true;
  const summary = $('add-summary');
  if(summary) summary.textContent = `اتعدلت كمية ${name} لـ ${fmtTons(tons)} ${state.unit} · إجمالي الميدان ${fmtTons(benchTotal(state.last.type,state.last.bench))} ${state.unit}`;
  showSavedFlash();
  toast('اتعدلت الكمية.');
}
/* بيستبدل كمية الاسم ده: التسجيلات القديمة بتتحول لتسجيل واحد بالكمية والجودة الجديدة */
function applyReplace(name, tons, qs, rows){
  const keep = rows[0];
  const drop = new Set(rows.slice(1).map(r => r.id));
  const qualities = (qs && qs.length) ? qs : [...new Set(rows.reduce((all,r) => all.concat(rowQualities(r)), []))];
  const next = state.rows
    .filter(r => !drop.has(r.id))
    .map(r => r.id === keep.id ? {...r, tons, qualities, at: Date.now()} : r);
  if(!saveState({...state, rows: next, ...touchState(keep.type, keep.bench)})){ toast('الحفظ ما تمش. جرّب تاني.'); return false; }
  finishReplace(name, tons);
  return true;
}
function openReplaceSheet(o){
  const rows = o.rows, name = o.name, tons = o.tons, qs = o.qs;
  const bench = escHtml(benchName(state.last.bench));
  const unit = escHtml(state.unit);
  const one = rows.length === 1;
  const body = one
    ? `<p class="sheet-copy">هتتغير كمية <strong>${escHtml(name)}</strong> في ${bench} من <strong>${fmtTons(rows[0].tons)} ${unit}</strong> لـ <strong>${fmtTons(tons)} ${unit}</strong>.</p>
       <p class="sheet-copy">مفيش تسجيل جديد هيتضاف.</p>
       <button type="button" class="primary" id="rep-one">استبدال الكمية</button>
       <button type="button" class="secondary" id="rep-add">أضف تسجيل جديد بدل كده</button>
       <button type="button" class="secondary" id="rep-no">إلغاء</button>`
    : `<p class="sheet-copy"><strong>${escHtml(name)}</strong> متسجل في ${bench} ${num(rows.length)} مرات: ${rows.map(r => `<strong>${fmtTons(r.tons)} ${unit}</strong>`).join(' · ')}.</p>
       <p class="sheet-copy">الكمية الجديدة <strong>${fmtTons(tons)} ${unit}</strong>. «استبدال ودمج» بيخليهم تسجيل واحد بالكمية دي.</p>
       <button type="button" class="primary" id="rep-merge">استبدال ودمج في تسجيل واحد</button>
       <button type="button" class="secondary" id="rep-newest">استبدل الأحدث بس (${fmtTons(rows[0].tons)} ${unit})</button>
       <button type="button" class="secondary" id="rep-add">أضف تسجيل جديد بدل كده</button>
       <button type="button" class="secondary" id="rep-no">إلغاء</button>`;
  openSheet('استبدال الكمية', body, () => clearPendingReplace());
  const on = (id, fn) => { const el = $(id); if(el) el.onclick = fn; };
  on('rep-one', () => { if(applyReplace(name, tons, qs, rows)) closeSheet(); });
  on('rep-merge', () => { if(applyReplace(name, tons, qs, rows)) closeSheet(); });
  on('rep-newest', () => { if(applyReplace(name, tons, qs, [rows[0]])) closeSheet(); });
  on('rep-add', () => { if(appendEntry(name, tons, qs)) closeSheet(); });
  on('rep-no', () => { clearPendingReplace(); closeSheet(); });
}
let workerPicked = null;
function refreshWorkerWarn(){
  const input = $('worker'), box = $('worker-warn');
  if(!input || !box) return;
  const typed = cleanText(input.value, 60);
  if(!typed || (workerPicked && nameKey(workerPicked) === nameKey(typed))){ nameWarnBox(box, null); return; }
  /* بنطابق مع كل الأسماء، حتى المشالة: التسجيلات القديمة لسه موجودة باسمها */
  nameWarnBox(box, matchName(state.workers, typed), {
    use: item => {
      input.value = item.name; workerPicked = item.name; nameWarnBox(box, null); renderWorkerSuggest();
      /* الاستبدال بيفضل شغّال لحد ما يحفظ، حتى لو الكمية اتكتبت بعد كده */
      setPendingReplace(item.id, item.name);
      const rows = recordsForWorkerInBench(item.id, state.last.type, state.last.bench);
      if(!rows.length){ toast('مفيش تسجيل قديم للاسم ده في الميدان، لو حفظت هيتضاف تسجيل جديد.'); return; }
      const tons = parseTons(($('tons')||{}).value || '');
      if(tons != null){ openReplaceSheet({name: item.name, tons, qs: selectedQualityIds(), rows}); return; }
      const t = $('tons'); if(t) t.focus();
    },
    rename: item => renameEntryConfirm('worker', item, input.value, () => { closeSheet(); refreshWorkerWarn(); })
  });
}

/* ---------- اقتراحات العمال ---------- */
let workersExpanded = false;
function visibleWorkers(){
  const hidden = state.hiddenWorkers || [];
  return state.workers.filter(w => !hidden.includes(w.id));
}
function renderWorkerSuggest(){
  const box = $('worker-suggest'), input = $('worker');
  if(!box || !input) return;
  const q = cleanText(input.value,60);
  const used = new Map();
  for(const r of state.rows){
    if(r.type === state.last.type && r.bench === state.last.bench) used.set(r.worker, (used.get(r.worker)||0) + 1);
  }
  const all = visibleWorkers().filter(w => !q || w.name.includes(q))
    .sort((a,b) => (used.get(b.id)||0) - (used.get(a.id)||0) || a.name.localeCompare(b.name,'ar'));
  if(!all.length || (all.length === 1 && all[0].name === q)){ box.hidden = true; box.innerHTML=''; return; }
  const LIMIT = 4;
  const shown = q ? all.slice(0,8) : (workersExpanded ? all : all.slice(0,LIMIT));
  const chips = shown.map(w => `<span class="worker-chip">
      <button type="button" class="wc-name" data-w="${escHtml(w.name)}" title="${escHtml(w.name)}">${escHtml(w.name)}</button>
      <button type="button" class="wc-x" data-delw="${escHtml(w.id)}" aria-label="حذف الاسم ${escHtml(w.name)}">✕</button>
    </span>`).join('');
  const more = (!q && all.length > LIMIT)
    ? `<button type="button" class="chip more-chip" data-more="1">${workersExpanded ? 'أقل' : 'المزيد'}</button>` : '';
  box.innerHTML = chips + more;
  box.hidden = false;
  box.querySelectorAll('[data-w]').forEach(el => {
    let hold = null;
    const stop = () => { if(hold){ clearTimeout(hold); hold = null; } };
    el.addEventListener('pointerdown', () => { hold = setTimeout(() => { hold = null; toast(el.dataset.w); }, 500); });
    el.addEventListener('pointerup', stop); el.addEventListener('pointerleave', stop); el.addEventListener('pointercancel', stop);
    el.onclick = () => { workerPicked = el.dataset.w; input.value = el.dataset.w; box.hidden = true; nameWarnBox($('worker-warn'), null); $('tons').focus(); };
  });
  box.querySelectorAll('[data-delw]').forEach(el => el.onclick = e => { e.stopPropagation(); confirmDeleteWorker(el.dataset.delw); });
  const moreBtn = box.querySelector('[data-more]');
  if(moreBtn) moreBtn.onclick = () => { workersExpanded = !workersExpanded; renderWorkerSuggest(); };
}

/* ---------- حذف اسم عامل من القايمة ---------- */
function confirmDeleteWorker(id, back){
  const w = state.workers.find(x => x.id === id);
  if(!w) return;
  const leave = () => { if(typeof back === 'function'){ back(); } else { closeSheet(); } };
  const used = state.rows.filter(r => r.worker === id).length;
  openSheet('حذف الاسم', `
    <p class="sheet-copy">تحذف الاسم ده؟ <strong>${escHtml(w.name)}</strong></p>
    ${used ? `<p class="sheet-copy">الاسم متسجل بيه ${num(used)} صف، فهيختفي من القايمة ويفضل مربوط بالصفوف اللي اتسجلت بيه.</p>` : ''}
    <button type="button" class="primary danger" id="delw-yes">${icon('trash')} حذف</button>
    <button type="button" class="secondary" id="delw-no">إلغاء</button>`, leave);
  $('delw-no').onclick = leave;
  $('delw-yes').onclick = () => {
    const next = used
      ? {...state, hiddenWorkers: (state.hiddenWorkers || []).concat([id])}
      : {...state, workers: state.workers.filter(x => x.id !== id)};
    if(!saveState(next)){ leave(); toast('الحذف ما تمش. جرّب تاني.'); return; }
    renderAll();
    leave(); renderWorkerSuggest(); toast('الاسم اتحذف.');
  };
}

function touchState(type,bench){
  const now = Date.now();
  return {updatedAt: now, touched: {...state.touched, [type+'|'+bench]: now}};
}
