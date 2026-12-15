import io
p = '/downloads/ore-app/test/verify.mjs'
s = io.open(p, encoding='utf-8').read()
anchor = """assert.ok(!multiText.includes('بنوع الخام'),'لسه مفيش بلوك بنوع الخام');"""
extra = """assert.ok(!multiText.includes('بنوع الخام'),'لسه مفيش بلوك بنوع الخام');
/* القاعدة: الإجمالي = مجموع كروت الأنواع، ومفيش طن بلا نوع */
const inv = await p.evaluate(() => {
  const byType = state.types.reduce((a,t) => a + typeTotal(t.id), 0);
  const orphan = state.rows.filter(r => !state.types.some(t => t.id === r.type)).reduce((a,r) => a + r.tons, 0);
  const cards = [...document.querySelectorAll('#totals-view .totals-card')].map(c => c.textContent.replace(/\\s+/g,' ').trim());
  return {grand: grandTotal(), byType: Math.round(byType*100)/100, orphan: Math.round(orphan*100)/100, cards};
});
assert.equal(Math.round((inv.byType + inv.orphan)*100)/100, Math.round(inv.grand*100)/100, 'الإجمالي = مجموع كروت الأنواع');
assert.equal(inv.orphan, 0, 'مفيش طن بلا نوع');
assert.equal(inv.cards.length, 3, '٣ كروت: الإجمالي + نوعين');"""
assert anchor in s
s = s.replace(anchor, extra, 1)
io.open(p, 'w', encoding='utf-8').write(s)
print('invariant assertion added')
