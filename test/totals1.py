import io
ui = '/downloads/ore-app/src/assets/app-ui.js'
s = io.open(ui, encoding='utf-8').read()
start = s.index('function renderTotals(){')
end = s.index('function renderAll(){')
new = '''function renderTotals(){
  const box = $('totals-view'); if(!box) return;
  if(!state.rows.length){ box.innerHTML = totalsCard() + `<div class="card"><p class="empty">لسه مفيش أرقام. الإجماليات بتتحسب من التسجيلات نفسها.</p></div>`; return; }
  const byType = sortByTons(groupTons(state.rows, r => r.type));
  box.innerHTML = totalsCard()
    + section('بنوع الخام', byType.map(([k,v]) => line(typeName(k), v.tons, num(v.count)+' تسجيل')));
}

'''
s = s[:start] + new + s[end:]
io.open(ui, 'w', encoding='utf-8').write(s)
print('renderTotals trimmed')

ex = '/downloads/ore-app/src/assets/app-export.js'
t = io.open(ex, encoding='utf-8').read()
start = t.index('function buildTotalsSheet(used){')
end = t.index('function buildSetupSheet(used){')
new_sheets = '''function buildTotalsSheet(used){
  const aoa=[], merges=[];
  const push = row => { aoa.push(row); return aoa.length-1; };
  push(['الإجماليات — ' + stampLine()]); merges.push({s:{r:0,c:0},e:{r:0,c:3}});
  push([]);
  push(['إجمالي التقدير', grandTotal(), state.unit, 'عدد التسجيلات', state.rows.length]);
  push([]);
  push(['بنوع الخام']); push(['نوع الخام','الكمية','الوحدة','عدد التسجيلات']);
  for(const [k,v] of sortByTons(groupTons(state.rows, r => r.type))) push([typeName(k), v.tons, state.unit, v.count]);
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

'''
t = t[:start] + new_sheets + t[end:]
t = t.replace("""  add(buildDetailSheet(used));
  add(buildTotalsSheet(used));
  add(buildSetupSheet(used));""",
"""  add(buildDetailSheet(used));
  add(buildTotalsSheet(used));
  const qualitySheet = buildQualitySheet(used);
  if(qualitySheet) add(qualitySheet);
  add(buildSetupSheet(used));""")
io.open(ex, 'w', encoding='utf-8').write(t)
print('export sheets updated')
