import io
p = '/downloads/ore-app/test/verify.mjs'
s = io.open(p, encoding='utf-8').read()

old = """const totals = await T(p,'#totals-view');
assert.ok(!totals.includes('بنوع الخام'),'مفيش بلوك بنوع الخام');
assert.ok(!totals.includes('بالتركيبات'),'مفيش قسم تركيبات');
assert.ok(!totals.includes('بالعامل'),'مفيش قسم عامل');
assert.ok(!totals.includes('كل قيمة لوحدها'),'مفيش قسم جودة');
assert.ok(!totals.includes('ميدان أ'),'مفيش قسم ميادين');
assert.ok(!totals.includes('عدد التسجيلات'),'عدد التسجيلات اتشال');
assert.ok(totals.includes('إجمالي التقدير'),'خانة إجمالي التقدير');
assert.ok(totals.includes('خام 1'),'اسم نوع الخام في الكارت');
assert.equal((await p.$$('#totals-view .totals-card')).length,1,'كارت واحد لما النوع واحد');
const totalsTons = await p.evaluate(()=>fmtTons(grandTotal()));
assert.ok(totals.includes(totalsTons),'الرقم في الكارت: ' + totalsTons);"""
new = """const totals = await T(p,'#totals-view');
assert.ok(!totals.includes('بنوع الخام'),'مفيش بلوك بنوع الخام');
assert.ok(!totals.includes('بالتركيبات'),'مفيش قسم تركيبات');
assert.ok(!totals.includes('بالعامل'),'مفيش قسم عامل');
assert.ok(!totals.includes('كل قيمة لوحدها'),'مفيش قسم جودة');
assert.ok(!totals.includes('ميدان أ'),'مفيش قسم ميادين');
assert.ok(!totals.includes('عدد التسجيلات'),'عدد التسجيلات اتشال');
assert.ok(totals.includes('إجمالي التقدير'),'خانة إجمالي التقدير');
assert.ok(totals.includes('خام 1'),'اسم نوع الخام في الكارت');
assert.ok(totals.includes('آخر تحديث'),'سطر آخر تحديث فوق');
const boxesOne = await p.$$eval('#totals-view .type-box',els=>els.map(e=>e.textContent.trim()));
assert.deepEqual(boxesOne,['خام 1'],'كارت واحد بالنوع الوحيد، ومفيش كارت إجمالي');
assert.equal((await p.$$('#totals-view .totals-card')).length,1,'كارت واحد بس');
const totalsTons = await p.evaluate(()=>fmtTons(typeTotal(state.types[0].id)));
assert.ok(totals.includes(totalsTons),'رقم النوع في الكارت: ' + totalsTons);"""
assert old in s
s = s.replace(old, new, 1)

old2 = """const multiCards = await p.evaluate(()=>document.querySelectorAll('#totals-view .totals-card').length);
assert.equal(multiCards,3,'٣ كروت: الإجمالي + كارت لكل نوع');
const multiText = await T(p,'#totals-view');
assert.ok(multiText.includes('الإجمالي') && multiText.includes('خام 1') && multiText.includes('خام 2'),'الأسماء في الكروت');
assert.ok(multiText.includes(await p.evaluate(()=>fmtTons(grandTotal()))),'الإجمالي الكلي فوق');
assert.ok(!multiText.includes('بنوع الخام'),'لسه مفيش بلوك بنوع الخام');"""
new2 = """const multiCards = await p.evaluate(()=>document.querySelectorAll('#totals-view .totals-card').length);
assert.equal(multiCards,2,'كارت لكل نوع، ومفيش كارت إجمالي');
const multiBoxes = await p.$$eval('#totals-view .type-box',els=>els.map(e=>e.textContent.trim()));
assert.deepEqual(multiBoxes,['خام 1','خام 2'],'كارت لكل نوع بترتيب قايمة الأنواع');
const multiText = await T(p,'#totals-view');
assert.ok(multiText.includes('آخر تحديث'),'سطر آخر تحديث فوق');
assert.ok(!multiText.includes('بنوع الخام'),'لسه مفيش بلوك بنوع الخام');
assert.ok(!/\\bالإجمالي\\b/.test(multiText.replace('إجمالي التقدير','')),'مفيش كارت إجمالي');"""
assert old2 in s
s = s.replace(old2, new2, 1)

s = s.replace("""assert.ok(!wbInfo.totalsText.includes('بالعامل'),'شيت الإجماليات مافيهوش بالعامل');
assert.ok(!wbInfo.totalsText.includes('بالميادين'),'شيت الإجماليات مافيهوش بالميادين');
assert.ok(wbInfo.totalsText.includes('بنوع الخام'),'شيت الإجماليات فيه بنوع الخام');""",
"""assert.ok(!wbInfo.totalsText.includes('بالعامل'),'شيت الإجماليات مافيهوش بالعامل');
assert.ok(!wbInfo.totalsText.includes('بالميادين'),'شيت الإجماليات مافيهوش بالميادين');
assert.ok(!wbInfo.totalsText.includes('إجمالي التقدير'),'شيت الإجماليات مافيهوش إجمالي كلي');
assert.ok(wbInfo.totalsText.includes('خام 1'),'شيت الإجماليات فيه نوع خام');""", 1)

s = s.replace("appVersion: () => '1.6'", "appVersion: () => '1.7'", 1)
s = s.replace("ore-estimate-1\\.6-7\\.apk", "ore-estimate-1\\.7-8\\.apk", 1)
s = s.replace("(await T(p,'#app-version-line')).includes('1.6')", "(await T(p,'#app-version-line')).includes('1.7')", 1)

io.open(p, 'w', encoding='utf-8').write(s)
print('harness updated')
