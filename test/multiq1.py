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

# ---------- app-core.js: الصف بقى فيه مجموعة قيم جودة ----------
edit('app-core.js', [
    ("      quality:has(qualities,r.quality) ? r.quality : null});",
     "      qualities:qIds});"),
    ("    rows.push({id,type:r.type,bench:r.bench,worker:r.worker,tons:round2(tons),",
     "    rows.push({id,type:r.type,bench:r.bench,worker:r.worker,tons:round2(tons),"),
])

# ---------- app-settings.js: عدد التسجيلات اللي بتستخدم قيمة جودة ----------
edit('app-settings.js', [
    ("(kind === 'quality' && r.quality === id)",
     "(kind === 'quality' && (r.qualities||[]).includes(id))"),
])

# ---------- app-export.js ----------
edit('app-export.js', [
    ("for(const r of list) rows.push([workerName(r.worker), r.tons, qualityName(r.quality)||'']);",
     "for(const r of list) rows.push([workerName(r.worker), r.tons, qualityText(r)]);"),
    ("for(const r of rows) aoa.push([typeName(r.type), benchName(r.bench), workerName(r.worker), r.tons, qualityName(r.quality)||'']);",
     "for(const r of rows) aoa.push([typeName(r.type), benchName(r.bench), workerName(r.worker), r.tons, qualityText(r)]);"),
    ("      for(const [q,v] of sortByTons(groupTons(list, r => r.quality || ''))){\n        push(['', '', '', '', q ? qualityName(q) : 'بدون جودة', v.tons]);\n      }",
     "      for(const [q,v] of sortByTons(groupTons(list, r => qualityKey(r)))){\n        push(['', '', '', '', q ? qualityLabel(q) : 'بدون جودة', v.tons]);\n      }"),
    ("  push(['بالجودة']); push(['الجودة','الكمية','الوحدة','عدد التسجيلات']);\n  for(const [k,v] of sortByTons(groupTons(state.rows, r => r.quality || ''))) push([k ? qualityName(k) : 'بدون جودة', v.tons, state.unit, v.count]);",
     "  push(['بالجودة — كل قيمة لوحدها (التسجيل اللي فيه قيمتين بيتحسب في الاتنين)']); push(['الجودة','الكمية','الوحدة','عدد التسجيلات']);\n  for(const q of state.qualities){\n    const list = state.rows.filter(r => (r.qualities||[]).includes(q.id));\n    if(list.length) push([q.name, sumTons(list), state.unit, list.length]);\n  }\n  push([]);\n  push(['بالتركيبات (مجموعها = الإجمالي)']); push(['الجودة','الكمية','الوحدة','عدد التسجيلات']);\n  for(const [k,v] of sortByTons(groupTons(state.rows, r => qualityKey(r)))) push([k ? qualityLabel(k) : 'بدون جودة', v.tons, state.unit, v.count]);"),
    ("    const qname = cleanText(r[4],60);\n    const quality = qname ? pick(qualities, qname) : null;\n    if(!type || !bench || !worker) continue;\n    rows.push({id:'r-i'+rows.length, type, bench, worker, tons, quality});",
     "    const qnames = qualityNamesFrom(r[4]);\n    const qualitiesForRow = [];\n    for(const qname of qnames){ const qid = pick(qualities, qname); if(qid && !qualitiesForRow.includes(qid)) qualitiesForRow.push(qid); }\n    if(!type || !bench || !worker) continue;\n    rows.push({id:'r-i'+rows.length, type, bench, worker, tons, qualities:qualitiesForRow});"),
])
