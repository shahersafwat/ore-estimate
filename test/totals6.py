import io
ui = '/downloads/ore-app/src/assets/app-ui.js'
s = io.open(ui, encoding='utf-8').read()
start = s.index('function totalCard(label, tons, withStamp){')
end = s.index('function renderAll(){')
new = '''function typeCard(label, tons){
  return `<div class="card summary-card totals-card">
    <div class="totals">
      <div class="type-box"><strong>${escHtml(label)}</strong></div>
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

'''
s = s[:start] + new + s[end:]
io.open(ui, 'w', encoding='utf-8').write(s)
print('totals: no grand total card')

ex = '/downloads/ore-app/src/assets/app-export.js'
t = io.open(ex, encoding='utf-8').read()
t = t.replace("""  push(['الإجماليات — ' + stampLine()]); merges.push({s:{r:0,c:0},e:{r:0,c:3}});
  push([]);
  push(['إجمالي التقدير', grandTotal(), state.unit]);
  push([]);
  push(['بنوع الخام']); push(['نوع الخام','الكمية','الوحدة']);
  for(const [k,v] of sortByTons(groupTons(state.rows, r => r.type))) push([typeName(k), v.tons, state.unit]);""",
"""  push(['الإجماليات — ' + stampLine()]); merges.push({s:{r:0,c:0},e:{r:0,c:2}});
  push([]);
  push(['نوع الخام','الكمية','الوحدة']);
  for(const t of state.types){
    const list = rowsForType(t.id);
    if(list.length) push([t.name, sumTons(list), state.unit]);
  }
  const orphans = state.rows.filter(r => !state.types.some(x => x.id === r.type));
  if(orphans.length) push(['بدون نوع', sumTons(orphans), state.unit]);""", 1)
io.open(ex, 'w', encoding='utf-8').write(t)
print('totals sheet: per-type only')

css = '/downloads/ore-app/src/assets/styles.css'
c = io.open(css, encoding='utf-8').read()
c += """
/* كارت نوع الخام: خانتين واضحتين، النص في نصهم */
.stamp-card{padding:10px 13px}
.stamp-card .bench-stamp{margin:0}
.totals-card .totals{gap:9px}
.totals-card .totals>div{min-height:76px;border:1px solid var(--line);border-radius:13px;padding:10px 8px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:3px}
.totals-card .totals>div .kicker{color:var(--muted);margin:0}
.totals-card .totals>div strong{font-size:17px;line-height:1.4;overflow-wrap:anywhere}
.totals-card .totals>div.type-box{background:var(--accent-soft);border-color:var(--accent-soft);color:var(--accent)}
.totals-card .totals>div.num-box{background:var(--card);color:var(--ink)}
[data-theme=dark] .totals-card .totals>div.num-box{background:var(--field)}
"""
io.open(css, 'w', encoding='utf-8').write(c)
print('css for cards')
