import io
p = '/downloads/ore-app/test/verify.mjs'
s = io.open(p, encoding='utf-8').read()

old6 = """const totals = await T(p,'#totals-view');
assert.ok(totals.includes('بالجودة'),'قسم الجودة');
assert.ok(totals.includes('جودة 1'),'قيمة جودة ظاهرة');
assert.ok(totals.includes('تداخلات'),'القيمة التانية ظاهرة');
assert.ok(totals.includes('بالتركيبات'),'قسم التركيبات');
assert.ok(totals.includes('جودة 1، تداخلات'),'تركيبة القيمتين');
assert.ok(totals.includes('بالعامل'),'قسم العامل');
assert.ok(totals.includes('ميدان العمل') || totals.includes('ميدان أ'),'قسم الميادين');
/* الإجمالي العام = مجموع الصفوف بالظبط، مش متضاعف */"""
new6 = """const totals = await T(p,'#totals-view');
assert.ok(totals.includes('بنوع الخام'),'قسم نوع الخام');
assert.ok(totals.includes('خام 1'),'نوع الخام ظاهر');
assert.ok(!totals.includes('بالتركيبات'),'مفيش قسم تركيبات');
assert.ok(!totals.includes('بالعامل'),'مفيش قسم عامل');
assert.ok(!totals.includes('كل قيمة لوحدها'),'مفيش قسم جودة');
assert.ok(!totals.includes('ميدان أ'),'مفيش قسم ميادين');
assert.ok(totals.includes('عدد التسجيلات'),'عدد التسجيلات فوق');
/* الإجمالي العام = مجموع الصفوف بالظبط، مش متضاعف */"""
assert old6 in s
s = s.replace(old6, new6, 1)

old8 = """assert.deepEqual(wbInfo.names.slice(0,1),['خام 1'],'شيت النوع الأول');
assert.ok(wbInfo.names.includes('التفاصيل') && wbInfo.names.includes('الإجماليات') && wbInfo.names.includes('الإعدادات'),'شيتات مساعدة');"""
new8 = """assert.deepEqual(wbInfo.names.slice(0,1),['خام 1'],'شيت النوع الأول');
assert.ok(wbInfo.names.includes('التفاصيل') && wbInfo.names.includes('الإجماليات') && wbInfo.names.includes('الإعدادات'),'شيتات مساعدة');
assert.ok(wbInfo.names.includes('الجودة'),'شيت الجودة موجود');
assert.ok(!wbInfo.totalsText.includes('بالعامل'),'شيت الإجماليات مافيهوش بالعامل');
assert.ok(!wbInfo.totalsText.includes('بالميادين'),'شيت الإجماليات مافيهوش بالميادين');
assert.ok(wbInfo.totalsText.includes('بنوع الخام'),'شيت الإجماليات فيه بنوع الخام');"""
assert old8 in s
s = s.replace(old8, new8, 1)

s = s.replace("""  const d = XLSX.utils.sheet_to_json(wb.Sheets['التفاصيل'],{header:1,blankrows:false});""",
"""  const d = XLSX.utils.sheet_to_json(wb.Sheets['التفاصيل'],{header:1,blankrows:false});
  const totalsText = XLSX.utils.sheet_to_json(wb.Sheets['الإجماليات'],{header:1,blankrows:false}).map(r=>r.join(' ')).join(' | ');""", 1)
s = s.replace("""  return {names:wb.SheetNames, aoa: aoa.slice(0,10), details:d, detailRows:d.length, detail0:d[0], detail1:d[1], merges:(q['!merges']||[]).length};""",
"""  return {names:wb.SheetNames, aoa: aoa.slice(0,10), details:d, detailRows:d.length, detail0:d[0], detail1:d[1], totalsText, merges:(q['!merges']||[]).length};""", 1)

s = s.replace("appVersion: () => '1.3'", "appVersion: () => '1.4'", 1)
s = s.replace("/^ore-estimate-1\\.3-4\\.apk$/", "/^ore-estimate-1\\.4-5\\.apk$/", 1)
s = s.replace("(await T(p,'#app-version-line')).includes('1.3')", "(await T(p,'#app-version-line')).includes('1.4')", 1)

io.open(p, 'w', encoding='utf-8').write(s)
print('harness updated for totals-only view')
