import io
base = '/downloads/ore-app/src/assets/'

def edit(name, pairs):
    p = base + name
    s = io.open(p, encoding='utf-8').read()
    for old, new in pairs:
        if old not in s:
            print('MISSING in', name, ':', old[:70])
            continue
        s = s.replace(old, new, 1)
    io.open(p, 'w', encoding='utf-8').write(s)
    print('done', name)

edit('app-ui.js', [
    # شرائح الجودة: تعدد اختيار
    ("""function renderQualityChips(selected){
  const box = $('quality-chips'); if(!box) return;
  box.innerHTML = state.qualities.map(q =>
    `<button type="button" class="chip${q.id===selected?' is-on':''}" data-quality="${escHtml(q.id)}">${escHtml(q.name)}</button>`).join('');
  box.querySelectorAll('[data-quality]').forEach(el => el.onclick = () => {
    const on = el.classList.contains('is-on');
    box.querySelectorAll('[data-quality]').forEach(b => b.classList.remove('is-on'));
    if(!on){ el.classList.add('is-on'); $('quality').value = ''; }
  });
}
function selectedQualityId(){
  const on = document.querySelector('#quality-chips .chip.is-on');
  return on ? on.dataset.quality : null;
}""",
     """function renderQualityChips(selected){
  const box = $('quality-chips'); if(!box) return;
  const on = Array.isArray(selected) ? selected : (selected ? [selected] : []);
  box.innerHTML = state.qualities.map(q =>
    `<button type="button" class="chip${on.includes(q.id)?' is-on':''}" data-quality="${escHtml(q.id)}" aria-pressed="${on.includes(q.id)}">${escHtml(q.name)}</button>`).join('');
  box.querySelectorAll('[data-quality]').forEach(el => el.onclick = () => {
    el.classList.toggle('is-on');
    el.setAttribute('aria-pressed', String(el.classList.contains('is-on')));
    if(el.classList.contains('is-on') && $('quality')) $('quality').value = '';
  });
}
function selectedQualityIds(){
  return [...document.querySelectorAll('#quality-chips .chip.is-on')].map(b => b.dataset.quality);
}"""),
    # عرض الجودة في صفوف العمال
    ("          ${r.quality?`<span class=\"row-q\">${escHtml(qualityName(r.quality))}</span>`:''}</div>",
     "          ${qualityText(r)?`<span class=\"row-q\">${escHtml(qualityText(r))}</span>`:''}</div>"),
    # إضافة صف
    ("""  const typedQuality = cleanText($('quality').value,60);
  const quality = typedQuality ? qualityIdFor(typedQuality) : selectedQualityId();
  const worker = workerIdFor(name);
  const row = {id:'r-'+Date.now().toString(36)+Math.random().toString(36).slice(2,5), type:state.last.type, bench:state.last.bench, worker, tons, quality};""",
     """  const typedQuality = cleanText($('quality').value,60);
  const qs = selectedQualityIds();
  if(typedQuality){ const qid = qualityIdFor(typedQuality); if(qid && !qs.includes(qid)) qs.push(qid); }
  const worker = workerIdFor(name);
  const row = {id:'r-'+Date.now().toString(36)+Math.random().toString(36).slice(2,5), type:state.last.type, bench:state.last.bench, worker, tons, qualities:qs};"""),
    # شيت التعديل: شرائح متعددة
    ("""  const chips = state.qualities.map(q => `<button type="button" class="chip${q.id===row.quality?' is-on':''}" data-q="${escHtml(q.id)}">${escHtml(q.name)}</button>`).join('');""",
     """  const chips = state.qualities.map(q => `<button type="button" class="chip${rowQualities(row).includes(q.id)?' is-on':''}" data-q="${escHtml(q.id)}" aria-pressed="${rowQualities(row).includes(q.id)}">${escHtml(q.name)}</button>`).join('');"""),
    ("""  box.querySelectorAll('[data-q]').forEach(el => el.onclick = () => {
    const on = el.classList.contains('is-on');
    box.querySelectorAll('[data-q]').forEach(b => b.classList.remove('is-on'));
    if(!on){ el.classList.add('is-on'); $('edit-quality').value=''; }
  });""",
     """  box.querySelectorAll('[data-q]').forEach(el => el.onclick = () => {
    el.classList.toggle('is-on');
    el.setAttribute('aria-pressed', String(el.classList.contains('is-on')));
    if(el.classList.contains('is-on')) $('edit-quality').value='';
  });"""),
    ("""    const typed = cleanText($('edit-quality').value,60);
    const on = box.querySelector('.chip.is-on');
    const quality = typed ? qualityIdFor(typed) : (on ? on.dataset.q : null);
    const worker = workerIdFor(name);
    const rows = state.rows.map(r => r.id === row.id ? {...r, worker, tons, quality} : r);""",
     """    const typed = cleanText($('edit-quality').value,60);
    const qs = [...box.querySelectorAll('.chip.is-on')].map(b => b.dataset.q);
    if(typed){ const qid = qualityIdFor(typed); if(qid && !qs.includes(qid)) qs.push(qid); }
    const worker = workerIdFor(name);
    const rows = state.rows.map(r => r.id === row.id ? {...r, worker, tons, qualities:qs} : r);"""),
    # رسالة الحذف
    ("""<p class="sheet-copy">هيتحذف: ${escHtml(workerName(row.worker))} · ${fmtTons(row.tons)} ${escHtml(state.unit)} من ${escHtml(benchName(row.bench))}.</p>""",
     """<p class="sheet-copy">هيتحذف: ${escHtml(workerName(row.worker))} · ${fmtTons(row.tons)} ${escHtml(state.unit)} من ${escHtml(benchName(row.bench))}${qualityText(row)?(' · '+escHtml(qualityText(row))):''}.</p>"""),
])

# ---------- الإجماليات ----------
p = base + 'app-ui.js'
s = io.open(p, encoding='utf-8').read()
start = s.index('function renderTotals(){')
end = s.index('function renderAll(){')
new_totals = '''function renderTotals(){
  const box = $('totals-view'); if(!box) return;
  if(!state.rows.length){ box.innerHTML = totalsCard() + `<div class="card"><p class="empty">لسه مفيش أرقام. الإجماليات بتتحسب من التسجيلات نفسها.</p></div>`; return; }
  const byType = sortByTons(groupTons(state.rows, r => r.type));
  const byWorker = sortByTons(groupTons(state.rows, r => r.worker));
  const byCombo = sortByTons(groupTons(state.rows, r => qualityKey(r)));
  const perValue = state.qualities.map(q => {
    const list = state.rows.filter(r => rowQualities(r).includes(q.id));
    return [q.id, {tons:sumTons(list), count:list.length}];
  }).filter(pair => pair[1].count > 0).sort((a,b) => b[1].tons - a[1].tons);
  let benchHtml = '';
  for(const t of state.types){
    const benches = state.benches.filter(b => rowsOf(t.id,b.id).length);
    if(!benches.length) continue;
    const rows = benches.map(b => {
      const list = rowsOf(t.id,b.id);
      const split = sortByTons(groupTons(list, r => qualityKey(r))).map(([k,v]) =>
        `<div class="tbl-sub"><span>${escHtml(k?qualityLabel(k):'بدون جودة')}</span><span>${fmtTons(v.tons)}</span></div>`).join('');
      return `<div class="tbl-row tbl-row-split"><span class="tl">${escHtml(b.name)}</span><span class="te">${num(list.length)} تسجيل</span><strong class="tv">${fmtTons(sumTons(list))}</strong></div>${split}`;
    });
    benchHtml += section(t.name, rows, 'إجمالي كل ميدان، وتحته التقسيم بالجودة');
  }
  box.innerHTML = totalsCard()
    + section('بالجودة — كل قيمة لوحدها', perValue.map(([id,v]) => line(qualityName(id), v.tons, num(v.count)+' تسجيل')),
        'التسجيل اللي فيه قيمتين بيتحسب في الاتنين، فمجموع القيم هنا أكبر من الإجمالي')
    + section('بالتركيبات', byCombo.map(([k,v]) => line(k?qualityLabel(k):'بدون جودة', v.tons, num(v.count)+' تسجيل')),
        'مجموع التركيبات = إجمالي التقدير')
    + section('بنوع الخام', byType.map(([k,v]) => line(typeName(k), v.tons, num(v.count)+' تسجيل')))
    + benchHtml
    + section('بالعامل', byWorker.map(([k,v]) => line(workerName(k), v.tons, num(v.count)+' تسجيل')));
}

'''
s = s[:start] + new_totals + s[end:]
io.open(p, 'w', encoding='utf-8').write(s)
print('renderTotals replaced')
