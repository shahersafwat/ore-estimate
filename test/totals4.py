import io
p = '/downloads/ore-app/test/verify.mjs'
s = io.open(p, encoding='utf-8').read()

old = """const totals = await T(p,'#totals-view');
assert.ok(totals.includes('بنوع الخام'),'قسم نوع الخام');
assert.ok(totals.includes('خام 1'),'نوع الخام ظاهر');
assert.ok(!totals.includes('بالتركيبات'),'مفيش قسم تركيبات');
assert.ok(!totals.includes('بالعامل'),'مفيش قسم عامل');
assert.ok(!totals.includes('كل قيمة لوحدها'),'مفيش قسم جودة');
assert.ok(!totals.includes('ميدان أ'),'مفيش قسم ميادين');
assert.ok(totals.includes('عدد التسجيلات'),'عدد التسجيلات فوق');"""
new = """const totals = await T(p,'#totals-view');
assert.ok(!totals.includes('بنوع الخام'),'مفيش بلوك بنوع الخام');
assert.ok(!totals.includes('بالتركيبات'),'مفيش قسم تركيبات');
assert.ok(!totals.includes('بالعامل'),'مفيش قسم عامل');
assert.ok(!totals.includes('كل قيمة لوحدها'),'مفيش قسم جودة');
assert.ok(!totals.includes('ميدان أ'),'مفيش قسم ميادين');
assert.ok(!totals.includes('عدد التسجيلات'),'عدد التسجيلات اتشال');
assert.ok(totals.includes('إجمالي التقدير'),'خانة إجمالي التقدير');
assert.ok(totals.includes('خام 1'),'اسم نوع الخام في الكارت');
assert.equal((await p.$$('#totals-view .totals-card')).length,1,'كارت واحد لما النوع واحد');
const totalsTons = await p.evaluate(()=>grandTotal());
assert.ok(totals.includes(fmtTons(totalsTons)),'الرقم في الكارت: ' + fmtTons(totalsTons));"""
assert old in s
s = s.replace(old, new, 1)

# كارت لكل نوع لما يبقى فيه أكتر من نوع
anchor = """/* 7. إدارة الأنواع + مشاركة آخر ملف (فاضي) */"""
extra = """/* 6ب. نوع تاني فيه تسجيلات: كارت لكل نوع + الإجمالي فوق */
await tap(p,'#tab-bench');
await tap(p,'#type-seg input[value="t2"]');
await fill(p,'#worker','أمين ح');
await fill(p,'#tons','20');
await tap(p,'#add-row');
await tap(p,'#tab-totals');
const multiCards = await p.evaluate(()=>document.querySelectorAll('#totals-view .totals-card').length);
assert.equal(multiCards,3,'٣ كروت: الإجمالي + كارت لكل نوع');
const multiText = await T(p,'#totals-view');
assert.ok(multiText.includes('الإجمالي') && multiText.includes('خام 1') && multiText.includes('خام 2'),'الأسماء في الكروت');
assert.ok(multiText.includes(fmtTons(await p.evaluate(()=>grandTotal()))),'الإجمالي الكلي فوق');
assert.ok(!multiText.includes('بنوع الخام'),'لسه مفيش بلوك بنوع الخام');
await tap(p,'#tab-bench');
await tap(p,'#type-seg input[value="t1"]');

/* 7. إدارة الأنواع + مشاركة آخر ملف (فاضي) */"""
assert anchor in s
s = s.replace(anchor, extra, 1)

s = s.replace("appVersion: () => '1.4'", "appVersion: () => '1.5'", 1)
s = s.replace("/^ore-estimate-1\\.4-5\\.apk$/", "/^ore-estimate-1\\.5-6\\.apk$/", 1)
s = s.replace("(await T(p,'#app-version-line')).includes('1.4')", "(await T(p,'#app-version-line')).includes('1.5')", 1)

io.open(p, 'w', encoding='utf-8').write(s)
print('harness updated')
