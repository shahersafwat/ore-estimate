import io
p = '/downloads/ore-app/src/assets/app-core.js'
s = io.open(p, encoding='utf-8').read()
s = s.replace("const qualityText = r => rowQualities(r).map(qualityName).filter(Boolean).join(' + ');",
              "const QSEP = '، ';\nconst qualityText = r => rowQualities(r).map(qualityName).filter(Boolean).join(QSEP);")
s = s.replace("const qualityLabel = key => key ? key.split('|').map(qualityName).join(' + ') : '';",
              "const qualityLabel = key => key ? key.split('|').map(qualityName).join(QSEP) : '';")
s = s.replace("  return cell.split(/[+،,\\/]|\\sو\\s/).map(s => s.trim()).filter(Boolean);",
              "  return cell.split(/[،,]/).map(s => s.trim()).filter(Boolean);")
io.open(p, 'w', encoding='utf-8').write(s)
print('separator = ،')

h = '/downloads/ore-app/test/verify.mjs'
t = io.open(h, encoding='utf-8').read()
t = t.replace("areaText.includes('جودة 1 + تداخلات')", "areaText.includes('جودة 1، تداخلات')")
t = t.replace("totals.includes('جودة 1 + تداخلات')", "totals.includes('جودة 1، تداخلات')")
t = t.replace("r[4].includes(' + ')", "r[4].includes('، ')")
io.open(h, 'w', encoding='utf-8').write(t)
print('harness separator updated')
