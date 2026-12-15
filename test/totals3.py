import io
ui = '/downloads/ore-app/src/assets/app-ui.js'
s = io.open(ui, encoding='utf-8').read()

old_totals = s[s.index('function totalsCard(){'):s.index('function renderAll(){')]
new_totals = '''function totalCard(label, tons, withStamp){
  return `<div class="card summary-card totals-card">
    <div class="totals">
      <div><span class="kicker">إجمالي التقدير</span><strong>${fmtTons(tons)} ${escHtml(state.unit)}</strong></div>
      <div class="type-box"><strong>${escHtml(label)}</strong></div>
    </div>
    ${withStamp?`<p class="bench-stamp">${escHtml(stampText(state.updatedAt))}</p>`:''}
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
  const typesWithRows = state.types.filter(t => rowsForType(t.id).length);
  if(!typesWithRows.length){
    box.innerHTML = totalCard('—', 0, true) + `<div class="card"><p class="empty">لسه مفيش أرقام. الإجماليات بتتحسب من التسجيلات نفسها.</p></div>`;
    return;
  }
  let html = '';
  if(typesWithRows.length > 1){
    html += totalCard('الإجمالي', grandTotal(), true);
    for(const t of typesWithRows) html += totalCard(t.name, typeTotal(t.id), false);
  } else {
    const t = typesWithRows[0];
    html += totalCard(t.name, typeTotal(t.id), true);
  }
  box.innerHTML = html;
}

'''
s = s.replace(old_totals, new_totals, 1)
io.open(ui, 'w', encoding='utf-8').write(s)
print('renderTotals rebuilt')

ex = '/downloads/ore-app/src/assets/app-export.js'
t = io.open(ex, encoding='utf-8').read()
t = t.replace("""  push(['إجمالي التقدير', grandTotal(), state.unit, 'عدد التسجيلات', state.rows.length]);
  push([]);
  push(['بنوع الخام']); push(['نوع الخام','الكمية','الوحدة','عدد التسجيلات']);
  for(const [k,v] of sortByTons(groupTons(state.rows, r => r.type))) push([typeName(k), v.tons, state.unit, v.count]);""",
"""  push(['إجمالي التقدير', grandTotal(), state.unit]);
  push([]);
  push(['بنوع الخام']); push(['نوع الخام','الكمية','الوحدة']);
  for(const [k,v] of sortByTons(groupTons(state.rows, r => r.type))) push([typeName(k), v.tons, state.unit]);""", 1)
io.open(ex, 'w', encoding='utf-8').write(t)
print('totals sheet trimmed')

css = '/downloads/ore-app/src/assets/styles.css'
c = io.open(css, encoding='utf-8').read()
c += """
/* كارت الإجمالي: خانة رمادية بالرقم وخانة ملونة باسم نوع الخام */
.totals-card .totals>div{background:var(--field);color:var(--ink)}
.totals-card .totals>div .kicker{color:var(--muted)}
.totals-card .totals>div+div{background:var(--accent-soft);color:var(--accent)}
.totals-card .type-box{display:flex;align-items:center;justify-content:flex-end;text-align:start}
.totals-card .type-box strong{font-size:17px;line-height:1.45;overflow-wrap:anywhere}
"""
io.open(css, 'w', encoding='utf-8').write(c)
print('css added')
