package com.loader.ore;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Date;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/** The whole estimate: lists, rows, settings. Pure Java so it can be tested off-device. */
public final class State {

    public static final class Item {
        public String id, name;
        public Item(String id, String name) { this.id = id; this.name = name; }
    }

    public static final class Row {
        public String id, type, bench, worker;
        public double tons;
        public List<String> qualities = new ArrayList<String>();
        public long at;
    }

    /** A new install starts with one bench and no workers; he adds the rest himself. */
    public static final String[] SEED_BENCHES = {"ميدان 1"};
    /** The bench list older builds seeded, kept only so an untouched install can drop it once. */
    public static final String[] OLD_SEED_BENCHES = {"طبلية غربه جديد 3", "ميدان 1", "امام الاستراحه", "طبليه خارجيه"};
    public static final String[] SEED_TYPES = {"كوارتز", "فلسبار"};
    public static final String[] SEED_QUALITIES = {"اكسيد خفيف", "تداخلات"};
    /** The quality values older builds seeded, kept so an untouched list can be brought forward once. */
    public static final String[] OLD_SEED_QUALITIES = {"اكسيد خفيف", "قديم وابيض + المغاره", "يحتاجوا نظافه ومرفوع"};
    public static final String[] THEMES = {"auto", "light", "dark"};
    public static final String[] THEME_LABEL = {"تلقائي", "نهاري", "ليلي"};
    public static final String[] SORTS = {"oldest", "tons", "newest"};
    public static final String[] SORT_LABEL = {"الأقدم", "الأكبر كمية", "الأحدث"};
    public static final String[] ACCENT_KEYS = {"amber", "indigo", "green", "blue", "teal", "purple", "red"};
    public static final String[] ACCENT_NAMES = {"برتقالي", "نيلي", "أخضر", "أزرق", "فيروزي", "بنفسجي", "أحمر"};

    public List<Item> types = new ArrayList<Item>();
    public List<Item> benches = new ArrayList<Item>();
    public List<Item> qualities = new ArrayList<Item>();
    public List<Item> workers = new ArrayList<Item>();
    public List<String> hiddenWorkers = new ArrayList<String>();
    public List<Row> rows = new ArrayList<Row>();
    public String workerSort = "oldest";
    public String theme = "auto";
    public String accent = "teal";
    public String unit = "طن";
    public int seq = 0;
    public long updatedAt = 0;
    public Map<String, Long> touched = new LinkedHashMap<String, Long>();
    public String lastExportName = null;
    public long lastExportAt = 0;
    public String lastType = null, lastBench = null;

    /* ---------- seeds ---------- */
    public static State fresh() {
        State s = new State();
        for (int i = 0; i < SEED_TYPES.length; i++) s.types.add(new Item("t" + (i + 1), SEED_TYPES[i]));
        for (int i = 0; i < SEED_BENCHES.length; i++) s.benches.add(new Item("b" + (i + 1), SEED_BENCHES[i]));
        for (int i = 0; i < SEED_QUALITIES.length; i++) s.qualities.add(new Item("q" + (i + 1), SEED_QUALITIES[i]));
        s.lastType = s.types.get(0).id;
        s.lastBench = s.benches.isEmpty() ? null : s.benches.get(0).id;
        return s;
    }

    /* ---------- text helpers ---------- */
    public static String cleanText(String v, int max) {
        if (v == null) return "";
        String t = v.replaceAll("\\s+", " ").trim();
        return t.length() > max ? t.substring(0, max) : t;
    }
    public static double round2(double n) { return Math.round(n * 100.0) / 100.0; }

    private static final char[] AR = {'٠','١','٢','٣','٤','٥','٦','٧','٨','٩'};
    public static String toAr(String s) {
        StringBuilder b = new StringBuilder(s.length());
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            b.append(c >= '0' && c <= '9' ? AR[c - '0'] : c);
        }
        return b.toString();
    }
    public static String toAsciiDigits(String s) {
        StringBuilder b = new StringBuilder(s.length());
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            int idx = -1;
            for (int k = 0; k < AR.length; k++) if (AR[k] == c) { idx = k; break; }
            if (idx < 0 && c >= '\u06F0' && c <= '\u06F9') idx = c - '\u06F0';
            b.append(idx >= 0 ? (char) ('0' + idx) : c);
        }
        return b.toString();
    }
    /** Arabic-Indic, no grouping, up to two decimals. */
    public static String fmt(double v) {
        double r = round2(v);
        String t;
        if (r == Math.rint(r) && Math.abs(r) < 1e12) t = String.valueOf((long) r);
        else {
            t = String.valueOf(r);
            if (t.indexOf('E') > 0 || t.indexOf('e') > 0) t = String.format(Locale.US, "%.2f", Double.valueOf(r));
            if (t.indexOf('.') >= 0) {
                while (t.endsWith("0")) t = t.substring(0, t.length() - 1);
                if (t.endsWith(".")) t = t.substring(0, t.length() - 1);
            }
        }
        return toAr(t);
    }
    /** The largest tonnage a row may carry; the loader drops anything above it. */
    public static final double MAX_TONS = 10000000d;

    /** Parses a typed tonnage: Arabic-Indic digits, Arabic decimal separator, no grouping, no upper bound. */
    public static Double parseTonsRaw(String raw) {
        if (raw == null) return null;
        String t = toAsciiDigits(raw).replace('\u066B', '.').replace('،', ',').replace("\u066C", "").replaceAll("\\s+", "");
        /* One comma with one or two digits after it is a decimal comma (20,5 means 20.5), not a
           thousands separator; anything else drops the commas as grouping. */
        if (t.indexOf('.') < 0 && t.matches("\\d+,\\d{1,2}")) t = t.replace(',', '.');
        else t = t.replace(",", "");
        if (!t.matches("\\d+(\\.\\d{1,3})?")) return null;
        try {
            double n = Double.parseDouble(t);
            return n > 0 ? Double.valueOf(round2(n)) : null;
        } catch (Exception e) { return null; }
    }
    /** Same, but refuses a value above MAX_TONS so entry and reload agree on what is valid. */
    public static Double parseTons(String raw) {
        Double n = parseTonsRaw(raw);
        return (n == null || n.doubleValue() > MAX_TONS) ? null : n;
    }

    /* ---------- name matching ---------- */
    public static String nameKey(String raw) {
        if (raw == null) return "";
        String s = raw.replaceAll("[\\u0610-\\u061A\\u064B-\\u065F\\u0670\\u06D6-\\u06ED\\u0640]", "");
        s = s.replace('أ', 'ا').replace('إ', 'ا').replace('آ', 'ا').replace('ٱ', 'ا');
        s = s.replace('ة', 'ه').replace('ى', 'ي').replace('ئ', 'ي').replace('ؤ', 'و');
        s = s.replaceAll("[^\\p{L}\\p{N}]+", " ").trim();
        return s.replaceAll("\\s+", " ");
    }
    public static int editDistance(String a, String b) {
        if (a.equals(b)) return 0;
        int m = a.length(), n = b.length();
        if (m == 0) return n;
        if (n == 0) return m;
        if (Math.abs(m - n) > 3) return 99;
        int[] prev = new int[n + 1], cur = new int[n + 1];
        for (int j = 0; j <= n; j++) prev[j] = j;
        for (int i = 1; i <= m; i++) {
            cur[0] = i;
            for (int j = 1; j <= n; j++) {
                int cost = a.charAt(i - 1) == b.charAt(j - 1) ? 0 : 1;
                int v = prev[j] + 1;
                if (cur[j - 1] + 1 < v) v = cur[j - 1] + 1;
                if (prev[j - 1] + cost < v) v = prev[j - 1] + cost;
                cur[j] = v;
            }
            int[] sw = prev; prev = cur; cur = sw;
        }
        return prev[n];
    }
    public static final class Match {
        public Item item; public boolean exact;
        public Match(Item i, boolean e) { item = i; exact = e; }
    }
    public static Match matchName(List<Item> list, String typed) { return matchName(list, typed, null); }
    public static Match matchName(List<Item> list, String typed, String excludeId) {
        String key = nameKey(typed);
        if (key.length() < 2) return null;
        for (Item it : list) {
            if (it.id.equals(excludeId)) continue;
            if (nameKey(it.name).equals(key)) return new Match(it, true);
        }
        int limit = key.length() <= 4 ? 1 : key.length() <= 7 ? 2 : 3;
        Item best = null; int bestD = 99;
        for (Item it : list) {
            if (it.id.equals(excludeId)) continue;
            int d = editDistance(key, nameKey(it.name));
            if (d <= limit && d < bestD) { bestD = d; best = it; }
        }
        return best == null ? null : new Match(best, false);
    }

    /* ---------- lookups ---------- */
    public static Item find(List<Item> list, String id) {
        for (Item it : list) if (it.id.equals(id)) return it;
        return null;
    }
    public static String nameOf(List<Item> list, String id, String fallback) {
        Item it = find(list, id);
        return it != null ? it.name : fallback;
    }
    public String typeName(String id) { return nameOf(types, id, "نوع محذوف"); }
    public String benchName(String id) { return nameOf(benches, id, "ميدان محذوف"); }
    public String workerName(String id) { return nameOf(workers, id, "—"); }
    public String qualityName(String id) { return id == null ? "" : nameOf(qualities, id, "—"); }

    public List<String> rowQualities(Row r) { return r.qualities == null ? new ArrayList<String>() : r.qualities; }
    public String qualityText(Row r) {
        StringBuilder b = new StringBuilder();
        for (String id : rowQualities(r)) {
            String n = qualityName(id);
            if (n == null || n.length() == 0) continue;
            if (b.length() > 0) b.append("، ");
            b.append(n);
        }
        return b.toString();
    }
    public String qualityKey(Row r) {
        List<Integer> idx = new ArrayList<Integer>();
        for (String id : rowQualities(r)) {
            for (int i = 0; i < qualities.size(); i++) if (qualities.get(i).id.equals(id)) { idx.add(Integer.valueOf(i)); break; }
        }
        java.util.Collections.sort(idx);
        StringBuilder b = new StringBuilder();
        for (Integer i : idx) { if (b.length() > 0) b.append('|'); b.append(qualities.get(i.intValue()).id); }
        return b.toString();
    }
    public String qualityLabel(String key) {
        if (key == null || key.length() == 0) return "";
        StringBuilder b = new StringBuilder();
        for (String id : key.split("\\|")) { if (b.length() > 0) b.append("، "); b.append(qualityName(id)); }
        return b.toString();
    }
    public static List<String> qualityNamesFrom(String cell) {
        List<String> out = new ArrayList<String>();
        if (cell == null) return out;
        for (String part : cell.split("[،,]")) { String t = part.trim(); if (t.length() > 0) out.add(t); }
        return out;
    }

    /* ---------- totals ---------- */
    public List<Row> rowsOf(String type, String bench) {
        List<Row> out = new ArrayList<Row>();
        for (Row r : rows) if (eq(r.type, type) && eq(r.bench, bench)) out.add(r);
        return out;
    }
    public List<Row> rowsForType(String type) {
        List<Row> out = new ArrayList<Row>();
        for (Row r : rows) if (eq(r.type, type)) out.add(r);
        return out;
    }
    public List<Row> rowsForBench(String bench) {
        List<Row> out = new ArrayList<Row>();
        for (Row r : rows) if (eq(r.bench, bench)) out.add(r);
        return out;
    }
    public static double sumTons(List<Row> list) {
        double t = 0;
        for (Row r : list) t += r.tons;
        return round2(t);
    }
    public double benchTotal(String type, String bench) { return sumTons(rowsOf(type, bench)); }
    public double typeTotal(String type) { return sumTons(rowsForType(type)); }
    public double grandTotal() { return sumTons(rows); }
    public boolean hasType(String id) { return find(types, id) != null; }
    public boolean hasBench(String id) { return find(benches, id) != null; }
    public boolean hasWorker(String id) { return find(workers, id) != null; }
    public boolean hasQuality(String id) { return find(qualities, id) != null; }

    public List<Row> recordsForWorkerInBench(String workerId, String typeId, String benchId) {
        List<Row> out = new ArrayList<Row>();
        for (Row r : rows) if (eq(r.worker, workerId) && eq(r.type, typeId) && eq(r.bench, benchId)) out.add(r);
        // newest first
        for (int i = 0; i < out.size(); i++) {
            for (int j = i + 1; j < out.size(); j++) {
                if (out.get(j).at > out.get(i).at) { Row t = out.get(i); out.set(i, out.get(j)); out.set(j, t); }
            }
        }
        return out;
    }
    public List<Row> sortRowsFor(List<Row> list, String mode) {
        List<Row> out = new ArrayList<Row>(list);
        final String m = mode;
        // stable insertion sort keeps the original index as tie-break
        for (int i = 1; i < out.size(); i++) {
            Row key = out.get(i);
            int j = i - 1;
            while (j >= 0 && cmp(out.get(j), key, m) > 0) { out.set(j + 1, out.get(j)); j--; }
            out.set(j + 1, key);
        }
        return out;
    }
    private static int cmp(Row a, Row b, String mode) {
        if ("tons".equals(mode)) {
            if (b.tons != a.tons) return b.tons > a.tons ? 1 : -1;
            return b.at > a.at ? 1 : (b.at < a.at ? -1 : 0);
        } else if ("newest".equals(mode)) {
            return b.at > a.at ? 1 : (b.at < a.at ? -1 : 0);
        }
        return a.at < b.at ? -1 : (a.at > b.at ? 1 : 0);
    }
    public List<List<Row>> dupGroups(List<Row> list) {
        Map<String, List<Row>> m = new LinkedHashMap<String, List<Row>>();
        for (Row r : list) {
            List<Row> g = m.get(r.worker);
            if (g == null) { g = new ArrayList<Row>(); m.put(r.worker, g); }
            g.add(r);
        }
        List<List<Row>> out = new ArrayList<List<Row>>();
        for (List<Row> g : m.values()) if (g.size() > 1) out.add(g);
        return out;
    }
    public int usedCount(String kind, String id) {
        int n = 0;
        for (Row r : rows) {
            if ("type".equals(kind) && eq(r.type, id)) n++;
            else if ("bench".equals(kind) && eq(r.bench, id)) n++;
            else if ("quality".equals(kind) && rowQualities(r).contains(id)) n++;
            else if ("worker".equals(kind) && eq(r.worker, id)) n++;
        }
        return n;
    }
    public List<Item> visibleWorkers() {
        List<Item> out = new ArrayList<Item>();
        for (Item w : workers) if (!hiddenWorkers.contains(w.id)) out.add(w);
        return out;
    }

    /* ---------- stamps ---------- */
    public static String todayKey() {
        Calendar c = Calendar.getInstance();
        return String.format(Locale.US, "%04d-%02d-%02d", Integer.valueOf(c.get(Calendar.YEAR)),
                Integer.valueOf(c.get(Calendar.MONTH) + 1), Integer.valueOf(c.get(Calendar.DAY_OF_MONTH)));
    }
    private static SimpleDateFormat stampFmt() { return new SimpleDateFormat("d MMMM yyyy HH:mm", new Locale("ar", "EG")); }
    private static SimpleDateFormat dayFmt() { return new SimpleDateFormat("EEEE d MMMM yyyy", new Locale("ar", "EG")); }
    public static String fmtStamp(long ts) {
        if (ts <= 0) return "لسه ما اتسجلش أي تعديل";
        Date d = new Date(ts);
        String body = toAr(stampFmt().format(d));
        Calendar a = Calendar.getInstance(); a.setTime(d);
        Calendar b = Calendar.getInstance();
        boolean today = a.get(Calendar.YEAR) == b.get(Calendar.YEAR) && a.get(Calendar.DAY_OF_YEAR) == b.get(Calendar.DAY_OF_YEAR);
        return "آخر تحديث: " + body + (today ? " (النهارده)" : "");
    }
    public static String fmtDay(String ymd) {
        try {
            Date d = new SimpleDateFormat("yyyy-MM-dd", Locale.US).parse(ymd);
            return toAr(dayFmt().format(d));
        } catch (Exception e) { return ymd; }
    }
    public long touchKey(String type, String bench) { return touchedFor(type + "|" + bench); }
    public long touchedFor(String key) { Long v = touched.get(key); return v == null ? 0 : v.longValue(); }

    /* ---------- serialisation ---------- */
    public Map<String, Object> toMap() {
        Map<String, Object> m = new LinkedHashMap<String, Object>();
        m.put("types", itemsTo(types));
        m.put("benches", itemsTo(benches));
        m.put("qualities", itemsTo(qualities));
        m.put("workers", itemsTo(workers));
        m.put("hiddenWorkers", new ArrayList<Object>(hiddenWorkers));
        List<Object> rs = new ArrayList<Object>();
        for (Row r : rows) {
            Map<String, Object> o = new LinkedHashMap<String, Object>();
            o.put("id", r.id); o.put("type", r.type); o.put("bench", r.bench); o.put("worker", r.worker);
            o.put("tons", Double.valueOf(r.tons));
            o.put("qualities", new ArrayList<Object>(r.qualities));
            o.put("at", Long.valueOf(r.at));
            rs.add(o);
        }
        m.put("rows", rs);
        m.put("workerSort", workerSort);
        m.put("theme", theme);
        m.put("accent", accent);
        m.put("unit", unit);
        m.put("seq", Integer.valueOf(seq));
        m.put("updatedAt", Long.valueOf(updatedAt));
        Map<String, Object> t = new LinkedHashMap<String, Object>();
        for (Map.Entry<String, Long> e : touched.entrySet()) t.put(e.getKey(), e.getValue());
        m.put("touched", t);
        if (lastExportName != null) {
            Map<String, Object> le = new LinkedHashMap<String, Object>();
            le.put("name", lastExportName); le.put("at", Long.valueOf(lastExportAt));
            m.put("lastExport", le);
        }
        Map<String, Object> last = new LinkedHashMap<String, Object>();
        last.put("type", lastType); last.put("bench", lastBench);
        m.put("last", last);
        return m;
    }
    private static List<Object> itemsTo(List<Item> list) {
        List<Object> out = new ArrayList<Object>();
        for (Item it : list) {
            Map<String, Object> o = new LinkedHashMap<String, Object>();
            o.put("id", it.id); o.put("name", it.name);
            out.add(o);
        }
        return out;
    }
    public String toJson() { return Json.write(toMap()); }

    @SuppressWarnings("unchecked")
    private static List<Item> cleanList(Object raw, String prefix, String[] seed) {
        List<Item> out = new ArrayList<Item>();
        Set<String> seen = new LinkedHashSet<String>(), ids = new LinkedHashSet<String>();
        if (raw instanceof List) {
            for (Object o : (List<Object>) raw) {
                if (!(o instanceof Map)) continue;
                Map<String, Object> m = (Map<String, Object>) o;
                String name = cleanText(str(m.get("name")), 60);
                if (name.length() == 0 || seen.contains(name)) continue;
                String id = str(m.get("id")).trim();
                if (id.length() > 40) id = id.substring(0, 40);
                if (id.length() == 0 || ids.contains(id)) id = prefix + (out.size() + 1);
                ids.add(id); seen.add(name);
                out.add(new Item(id, name));
            }
        }
        if (out.isEmpty()) {
            for (int i = 0; i < seed.length; i++) out.add(new Item(prefix + (i + 1), seed[i]));
        }
        return out;
    }
    public static String str(Object o) { return o == null ? "" : String.valueOf(o); }
    public static long lng(Object o) {
        if (o instanceof Number) return ((Number) o).longValue();
        try { return Long.parseLong(str(o).trim()); } catch (Exception e) { return 0; }
    }
    public static double dbl(Object o) {
        if (o instanceof Number) return ((Number) o).doubleValue();
        try { return Double.parseDouble(str(o).trim()); } catch (Exception e) { return Double.NaN; }
    }

    @SuppressWarnings("unchecked")
    public static State normalize(Object value) {
        Map<String, Object> raw = (value instanceof Map) ? (Map<String, Object>) value : new LinkedHashMap<String, Object>();
        State s = new State();
        s.types = cleanList(raw.get("types"), "t", SEED_TYPES);
        s.benches = cleanList(raw.get("benches"), "b", SEED_BENCHES);
        s.qualities = cleanList(raw.get("qualities"), "q", SEED_QUALITIES);
        s.workers = cleanList(raw.get("workers"), "w", new String[0]);

        Set<String> rowIds = new LinkedHashSet<String>();
        if (raw.get("rows") instanceof List) {
            for (Object o : (List<Object>) raw.get("rows")) {
                if (!(o instanceof Map)) continue;
                Map<String, Object> m = (Map<String, Object>) o;
                String type = str(m.get("type")), bench = str(m.get("bench")), worker = str(m.get("worker"));
                if (!s.hasType(type) || !s.hasBench(bench) || !s.hasWorker(worker)) continue;
                List<String> qs = new ArrayList<String>();
                Object qraw = m.get("qualities");
                if (qraw instanceof List) {
                    for (Object q : (List<Object>) qraw) {
                        String id = str(q);
                        if (s.hasQuality(id) && !qs.contains(id)) qs.add(id);
                    }
                } else if (str(m.get("quality")).length() > 0) {
                    String id = str(m.get("quality"));
                    if (s.hasQuality(id)) qs.add(id);
                }
                double tons = dbl(m.get("tons"));
                if (Double.isNaN(tons) || tons <= 0 || tons > 10000000) continue;
                String id = str(m.get("id")).trim();
                if (id.length() > 40) id = id.substring(0, 40);
                if (id.length() == 0 || rowIds.contains(id)) id = "r" + (rowIds.size() + 1) + "-" + Long.toString(System.nanoTime() % 100000, 36);
                rowIds.add(id);
                Row r = new Row();
                r.id = id; r.type = type; r.bench = bench; r.worker = worker;
                r.tons = round2(tons); r.qualities = qs;
                long at = lng(m.get("at"));
                r.at = at > 0 ? at : 0;
                s.rows.add(r);
            }
        }
        if (raw.get("touched") instanceof Map) {
            for (Map.Entry<String, Object> e : ((Map<String, Object>) raw.get("touched")).entrySet()) {
                String k = e.getKey();
                if (k.length() > 90) k = k.substring(0, 90);
                long v = lng(e.getValue());
                if (v > 0) s.touched.put(k, Long.valueOf(v));
            }
        }
        Map<String, Object> lastRaw = (raw.get("last") instanceof Map) ? (Map<String, Object>) raw.get("last") : new LinkedHashMap<String, Object>();
        String lt = str(lastRaw.get("type")), lb = str(lastRaw.get("bench"));
        s.lastType = s.hasType(lt) ? lt : (s.types.isEmpty() ? null : s.types.get(0).id);
        s.lastBench = s.hasBench(lb) ? lb : (s.benches.isEmpty() ? null : s.benches.get(0).id);
        if (raw.get("lastExport") instanceof Map) {
            Map<String, Object> le = (Map<String, Object>) raw.get("lastExport");
            String nm = str(le.get("name"));
            if (nm.length() > 0) { s.lastExportName = nm.length() > 120 ? nm.substring(0, 120) : nm; s.lastExportAt = lng(le.get("at")); }
        }
        if (raw.get("hiddenWorkers") instanceof List) {
            for (Object o : (List<Object>) raw.get("hiddenWorkers")) {
                String id = str(o);
                if (id.length() > 0 && s.hasWorker(id) && !s.hiddenWorkers.contains(id) && s.hiddenWorkers.size() < 500) s.hiddenWorkers.add(id);
            }
        }
        String ws = str(raw.get("workerSort"));
        s.workerSort = ("newest".equals(ws) || "tons".equals(ws) || "oldest".equals(ws)) ? ws : "oldest";
        String th = str(raw.get("theme"));
        s.theme = ("light".equals(th) || "dark".equals(th) || "auto".equals(th)) ? th : "auto";
        String ac = str(raw.get("accent"));
        boolean ok = false;
        for (String k : ACCENT_KEYS) if (k.equals(ac)) ok = true;
        s.accent = ok ? ac : "teal";
        String un = cleanText(str(raw.get("unit")), 8);
        s.unit = un.length() > 0 ? un : "طن";
        long seq = lng(raw.get("seq"));
        s.seq = (seq >= 0 && seq < Integer.MAX_VALUE) ? (int) seq : s.workers.size();
        s.updatedAt = lng(raw.get("updatedAt"));
        return s;
    }
    /** True when any record already carries one of these quality values. */
    public boolean anyRowUsesQuality(List<Item> list) {
        for (Row r : rows) {
            for (String id : rowQualities(r)) {
                for (Item q : list) if (q.id.equals(id)) return true;
            }
        }
        return false;
    }

    /** True when the list is exactly the names older builds seeded, in order, with nothing else. */
    public static boolean isUntouchedSeed(List<Item> list, String[] seed) {
        if (list.size() != seed.length) return false;
        for (int i = 0; i < seed.length; i++) if (!list.get(i).name.equals(seed[i])) return false;
        return true;
    }
    private static boolean eq(String a, String b) { return a == null ? b == null : a.equals(b); }
}
