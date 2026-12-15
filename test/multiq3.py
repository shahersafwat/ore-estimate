import io
p = '/downloads/ore-app/test/verify.mjs'
s = io.open(p, encoding='utf-8').read()

old2 = """await addRow(p,{worker:'حارس ه',tons:'٦٠'});
assert.equal(await benchTotal(p),190,'إجمالي ١٩٠');
console.log('2 add rows OK');"""
new2 = """await addRow(p,{worker:'حارس ه',tons:'٦٠'});
assert.equal(await benchTotal(p),190,'إجمالي ١٩٠');
/* صف بقيمتين جودة مع بعض: شيب متحدد + قيمة جديدة مكتوبة */
await fill(p,'#worker','مخزن ز');
await fill(p,'#tons','40');
const qOx = await p.evaluate(() => state.qualities[0].id);
await tap(p,`#quality-chips .chip[data-quality="${qOx}"]`);
await fill(p,'#quality','تداخلات');
await tap(p,'#add-row');
assert.equal(await benchTotal(p),230,'إجمالي ٢٣٠');
const multi = await p.evaluate(() => { const r = state.rows[state.rows.length-1]; return {n:r.qualities.length, names:r.qualities.map(q=>qualityName(q))}; });
assert.equal(multi.n,2,'الصف فيه قيمتين جودة');
assert.ok(multi.names.includes('تداخلات') && multi.names.includes('جودة 1'),'القيمتين اتحفظوا: ' + multi.names.join(' + '));
assert.equal(await p.evaluate(()=>state.qualities.some(q=>q.name==='تداخلات')),true,'القيمة الجديدة اتضافت للقايمة');
console.log('2 add rows + multi quality OK');"""
assert old2 in s
s = s.replace(old2, new2, 1)

s = s.replace("""assert.equal(await p.evaluate(()=>document.querySelectorAll('#benches-view .area-rows .bench-row').length),3,'٣ عمال جوه الميدان');""",
"""assert.equal(await p.evaluate(()=>document.querySelectorAll('#benches-view .area-rows .bench-row').length),4,'٤ عمال جوه الميدان');""", 1)
s = s.replace("""assert.ok(areaText.includes('١٩٠'),'إجمالي الميدان في الصف');
assert.ok(areaText.includes('٣ عامل'),'عدد العمال في الصف');""",
"""assert.ok(areaText.includes('٢٣٠'),'إجمالي الميدان في الصف');
assert.ok(areaText.includes('٤ عامل'),'عدد العمال في الصف');
assert.ok(areaText.includes('جودة 1 + تداخلات'),'القيمتين ظاهرين على الصف');""", 1)

s = s.replace("""assert.equal(await benchTotal(p),250,'الإجمالي بعد التعديل');
assert.equal(await p.evaluate(()=>document.querySelectorAll('#benches-view .area-rows .bench-row').length),3,'القايمة لسه مفتوحة');""",
"""assert.equal(await benchTotal(p),290,'الإجمالي بعد التعديل');
assert.equal(await p.evaluate(()=>document.querySelectorAll('#benches-view .area-rows .bench-row').length),4,'القايمة لسه مفتوحة');""", 1)

s = s.replace("""assert.equal(JSON.parse(await rows(p)).length,2,'صفين بعد الحذف');
assert.equal(await benchTotal(p),90,'الإجمالي بعد الحذف');""",
"""assert.equal(JSON.parse(await rows(p)).length,3,'٣ صفوف بعد الحذف');
assert.equal(await benchTotal(p),130,'الإجمالي بعد الحذف');""", 1)

old6 = """await tap(p,'#tab-bench');
await addRow(p,{worker:'مساعد و',tons:'80',quality:'جودة 1'});
await tap(p,'#tab-totals');
const totals = await T(p,'#totals-view');
assert.ok(totals.includes('بالجودة'),'قسم الجودة');
assert.ok(totals.includes('جودة 1'),'قيمة جودة ظاهرة');
assert.ok(totals.includes('بالعامل'),'قسم العامل');
assert.ok(totals.includes('ميدان العمل') || totals.includes('ميدان أ'),'قسم الميادين');"""
new6 = """await tap(p,'#tab-bench');
await addRow(p,{worker:'مساعد و',tons:'80',quality:'جودة 1'});
await tap(p,'#tab-totals');
const totals = await T(p,'#totals-view');
assert.ok(totals.includes('بالجودة'),'قسم الجودة');
assert.ok(totals.includes('جودة 1'),'قيمة جودة ظاهرة');
assert.ok(totals.includes('تداخلات'),'القيمة التانية ظاهرة');
assert.ok(totals.includes('بالتركيبات'),'قسم التركيبات');
assert.ok(totals.includes('جودة 1 + تداخلات'),'تركيبة القيمتين');
assert.ok(totals.includes('بالعامل'),'قسم العامل');
assert.ok(totals.includes('ميدان العمل') || totals.includes('ميدان أ'),'قسم الميادين');
/* الإجمالي العام = مجموع الصفوف بالظبط، مش متضاعف */
const grand = await p.evaluate(()=>grandTotal());
const plain = await p.evaluate(()=>state.rows.reduce((t,r)=>t+r.tons,0));
assert.equal(grand, plain, 'الإجمالي العام مجموع عادي');"""
assert old6 in s
s = s.replace(old6, new6, 1)

s = s.replace("""assert.equal(wbInfo.detail0[1],'ميدان العمل','عنوان عمود الميدان في شيت التفاصيل');""",
"""assert.equal(wbInfo.detail0[1],'ميدان العمل','عنوان عمود الميدان في شيت التفاصيل');
const twoQ = wbInfo.details.filter(r => typeof r[4] === 'string' && r[4].includes(' + '));
assert.equal(twoQ.length,1,'صف واحد بقيمتين في شيت التفاصيل: ' + JSON.stringify(twoQ[0]||null));""", 1)

s = s.replace("""  return {names:wb.SheetNames, aoa: aoa.slice(0,10), detailRows:d.length, detail0:d[0], detail1:d[1], merges:(q['!merges']||[]).length};""",
"""  return {names:wb.SheetNames, aoa: aoa.slice(0,10), details:d, detailRows:d.length, detail0:d[0], detail1:d[1], merges:(q['!merges']||[]).length};""", 1)

s = s.replace("""assert.equal(await p.evaluate(()=>window.__restarted),true,'إعادة تشغيل بعد الاستيراد');""",
"""assert.equal(await p.evaluate(()=>window.__restarted),true,'إعادة تشغيل بعد الاستيراد');
assert.equal(await p.evaluate(()=>state.rows.filter(r=>r.qualities.length===2).length),1,'الاستيراد رجّع الصف بقيمتين');""", 1)

io.open(p, 'w', encoding='utf-8').write(s)
print('harness updated')
