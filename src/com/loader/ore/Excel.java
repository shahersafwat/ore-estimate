package com.loader.ore;

import org.xml.sax.Attributes;
import org.xml.sax.SAXException;
import org.xml.sax.helpers.DefaultHandler;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;

import javax.xml.parsers.SAXParser;
import javax.xml.parsers.SAXParserFactory;

/** Builds the same workbook the HTML app exports, and reads one back in. Pure Java. */
public final class Excel {

    public static final class Sheet {
        public String name;
        public List<List<Object>> aoa = new ArrayList<List<Object>>();
        /** r1,c1,r2,c2 zero based */
        public List<int[]> merges = new ArrayList<int[]>();
        public int[] widths;
        public Sheet(String name) { this.name = name; }
        public void row(Object... cells) {
            List<Object> r = new ArrayList<Object>();
            for (Object c : cells) r.add(c);
            aoa.add(r);
        }
        public void empty() { aoa.add(new ArrayList<Object>()); }
        public int rowCount() { return aoa.size(); }
        public void merge(int r1, int c1, int r2, int c2) { merges.add(new int[]{r1, c1, r2, c2}); }
    }

    /* =================== building =================== */

    public static String stampLine(State s) {
        if (s.updatedAt <= 0) return "آخر تحديث: لسه ما اتسجلش";
        return "آخر تحديث: " + State.toAr(new java.text.SimpleDateFormat("d MMMM yyyy HH:mm", new Locale("ar", "EG")).format(new java.util.Date(s.updatedAt)));
    }

    public static String safeSheetName(String raw, Set<String> used) {
        String name = raw == null ? "" : raw.replaceAll("[\\[\\]:*?/\\\\]", " ").replaceAll("\\s+", " ").trim();
        if (name.length() > 31) name = name.substring(0, 31);
        if (name.length() == 0) name = "ورقة";
        String out = name;
        int i = 2;
        while (used.contains(out)) {
            String suffix = " " + (i++);
            out = name.substring(0, Math.min(name.length(), 31 - suffix.length())) + suffix;
        }
        used.add(out);
        return out;
    }

    private static Sheet buildTypeSheet(State s, State.Item t, String unit, Set<String> used) {
        Sheet sh = new Sheet(safeSheetName(t.name, used));
        sh.row("تقدير الخام — " + t.name + " — " + unit);
        sh.merge(0, 0, 0, 10);
        sh.row(stampLine(s));
        sh.merge(1, 0, 1, 10);
        sh.empty();
        List<State.Item> benches = new ArrayList<State.Item>();
        for (State.Item b : s.benches) if (s.rowsOf(t.id, b.id).size() > 0) benches.add(b);
        for (int i = 0; i < benches.size(); i += 3) {
            List<State.Item> group = new ArrayList<State.Item>();
            for (int k = i; k < Math.min(benches.size(), i + 3); k++) group.add(benches.get(k));
            List<List<List<Object>>> blocks = new ArrayList<List<List<Object>>>();
            for (State.Item b : group) {
                List<State.Row> list = s.sortRowsFor(s.rowsOf(t.id, b.id), s.workerSort);
                List<List<Object>> rows = new ArrayList<List<Object>>();
                List<Object> head = new ArrayList<Object>();
                head.add("اسم العامل"); head.add("الكمية (" + unit + ")"); head.add("الجودة");
                rows.add(head);
                for (State.Row r : list) {
                    List<Object> rr = new ArrayList<Object>();
                    rr.add(s.workerName(r.worker));
                    rr.add(Double.valueOf(r.tons));
                    rr.add(s.qualityText(r));
                    rows.add(rr);
                }
                List<Object> tot = new ArrayList<Object>();
                tot.add("اجمالي"); tot.add(Double.valueOf(State.sumTons(list))); tot.add("");
                rows.add(tot);
                blocks.add(rows);
            }
            List<Object> headRow = new ArrayList<Object>();
            for (int c = 0; c < 11; c++) headRow.add("");
            int headIdx = sh.rowCount();
            sh.aoa.add(headRow);
            for (int idx = 0; idx < group.size(); idx++) {
                int off = idx * 4;
                headRow.set(off, group.get(idx).name);
                sh.merge(headIdx, off, headIdx, off + 2);
            }
            int tallest = 0;
            for (List<List<Object>> b : blocks) if (b.size() > tallest) tallest = b.size();
            for (int r = 0; r < tallest; r++) {
                List<Object> row = new ArrayList<Object>();
                for (int c = 0; c < 11; c++) row.add("");
                for (int idx = 0; idx < blocks.size(); idx++) {
                    List<List<Object>> block = blocks.get(idx);
                    if (r >= block.size()) continue;
                    List<Object> src = block.get(r);
                    int off = idx * 4;
                    for (int c = 0; c < src.size() && off + c < 11; c++) row.set(off + c, src.get(c));
                }
                sh.aoa.add(row);
            }
            sh.empty();
        }
        sh.row("اجمالي " + t.name, Double.valueOf(s.typeTotal(t.id)), "", "", "", "", "", "", "", "", "");
        sh.widths = new int[]{24, 14, 26, 3, 24, 14, 26, 3, 24, 14, 26};
        return sh;
    }

    private static String rowStamp(State s, State.Row r) {
        long at = r.at;
        if (at == 0) at = s.touchedFor(r.type + "|" + r.bench);
        if (at == 0) at = s.updatedAt;
        if (at == 0) return "";
        return State.toAr(new java.text.SimpleDateFormat("d MMMM yyyy HH:mm", new Locale("ar", "EG")).format(new java.util.Date(at)));
    }

    private static Sheet buildDetailSheet(State s, Set<String> used) {
        Sheet sh = new Sheet(safeSheetName("التفاصيل", used));
        sh.row("الميدان", "نوع الخام", "العامل", "الكمية (" + s.unit + ")", "الجودة", "آخر تعديل");
        List<State.Row> out = new ArrayList<State.Row>();
        for (State.Item t : s.types)
            for (State.Item b : s.benches)
                out.addAll(s.sortRowsFor(s.rowsOf(t.id, b.id), s.workerSort));
        for (State.Row r : s.rows) if (!s.hasType(r.type)) out.add(r);
        for (State.Row r : out) {
            sh.row(s.benchName(r.bench), s.typeName(r.type), s.workerName(r.worker),
                    Double.valueOf(r.tons), s.qualityText(r), rowStamp(s, r));
        }
        sh.empty();
        sh.row("اجمالي", "", "", Double.valueOf(s.grandTotal()), "", "");
        sh.widths = new int[]{24, 16, 24, 14, 28, 18};
        return sh;
    }

    private static Sheet buildTotalsSheet(State s, Set<String> used) {
        Sheet sh = new Sheet(safeSheetName("الإجماليات", used));
        sh.row("الإجماليات — " + stampLine(s));
        sh.merge(0, 0, 0, 2);
        sh.empty();
        sh.row("نوع الخام", "الكمية", "الوحدة");
        for (State.Item t : s.types) {
            List<State.Row> list = s.rowsForType(t.id);
            if (list.size() > 0) sh.row(t.name, Double.valueOf(State.sumTons(list)), s.unit);
        }
        List<State.Row> orphans = new ArrayList<State.Row>();
        for (State.Row r : s.rows) if (!s.hasType(r.type)) orphans.add(r);
        if (orphans.size() > 0) sh.row("بدون نوع", Double.valueOf(State.sumTons(orphans)), s.unit);
        sh.widths = new int[]{26, 18, 14, 16, 18};
        return sh;
    }

    private static Sheet buildQualitySheet(State s, Set<String> used) {
        List<State.Row> withQ = new ArrayList<State.Row>();
        for (State.Row r : s.rows) if (s.rowQualities(r).size() > 0) withQ.add(r);
        if (withQ.size() == 0) return null;
        Sheet sh = new Sheet(safeSheetName("الجودة", used));
        sh.row("الجودة — " + stampLine(s));
        sh.merge(0, 0, 0, 3);
        sh.empty();
        sh.row("كل قيمة لوحدها (التسجيل اللي فيه قيمتين بيتحسب في الاتنين)");
        sh.row("الجودة", "الكمية", "الوحدة", "عدد التسجيلات");
        List<String> names = new ArrayList<String>();
        List<Double> tons = new ArrayList<Double>();
        List<Integer> counts = new ArrayList<Integer>();
        for (State.Item q : s.qualities) {
            List<State.Row> list = new ArrayList<State.Row>();
            for (State.Row r : withQ) if (s.rowQualities(r).contains(q.id)) list.add(r);
            if (list.isEmpty()) continue;
            names.add(q.name); tons.add(Double.valueOf(State.sumTons(list))); counts.add(Integer.valueOf(list.size()));
        }
        for (int i = 0; i < names.size(); i++)
            for (int j = i + 1; j < names.size(); j++)
                if (tons.get(j).doubleValue() > tons.get(i).doubleValue()) {
                    String tn = names.get(i); names.set(i, names.get(j)); names.set(j, tn);
                    Double td = tons.get(i); tons.set(i, tons.get(j)); tons.set(j, td);
                    Integer tc = counts.get(i); counts.set(i, counts.get(j)); counts.set(j, tc);
                }
        for (int i = 0; i < names.size(); i++) sh.row(names.get(i), tons.get(i), s.unit, counts.get(i));
        sh.empty();
        sh.row("بالتركيبات (مجموعها = إجمالي التسجيلات اللي عليها جودة)");
        sh.row("الجودة", "الكمية", "الوحدة", "عدد التسجيلات");
        Map<String, double[]> groups = new LinkedHashMap<String, double[]>();
        for (State.Row r : withQ) {
            String k = s.qualityKey(r);
            double[] g = groups.get(k);
            if (g == null) { g = new double[]{0, 0}; groups.put(k, g); }
            g[0] = State.round2(g[0] + r.tons); g[1] = g[1] + 1;
        }
        List<Map.Entry<String, double[]>> entries = new ArrayList<Map.Entry<String, double[]>>(groups.entrySet());
        for (int i = 0; i < entries.size(); i++)
            for (int j = i + 1; j < entries.size(); j++)
                if (entries.get(j).getValue()[0] > entries.get(i).getValue()[0]) {
                    Map.Entry<String, double[]> t2 = entries.get(i); entries.set(i, entries.get(j)); entries.set(j, t2);
                }
        for (Map.Entry<String, double[]> e : entries) {
            String label = e.getKey().length() == 0 ? "بدون جودة" : s.qualityLabel(e.getKey());
            sh.row(label, Double.valueOf(e.getValue()[0]), s.unit, Integer.valueOf((int) e.getValue()[1]));
        }
        sh.empty();
        sh.row("إجمالي التسجيلات اللي عليها جودة", Double.valueOf(State.sumTons(withQ)), s.unit, Integer.valueOf(withQ.size()));
        sh.widths = new int[]{34, 16, 12, 18};
        return sh;
    }

    private static Sheet buildSetupSheet(State s, Set<String> used) {
        Sheet sh = new Sheet(safeSheetName("الإعدادات", used));
        sh.row("الوحدة", s.unit);
        sh.row("آخر تحديث", stampLine(s));
        sh.empty();
        sh.row("أنواع الخام (بالترتيب)");
        for (State.Item t : s.types) sh.row(t.name);
        sh.empty();
        sh.row("ميادين العمل (بالترتيب)");
        for (State.Item b : s.benches) sh.row(b.name);
        sh.empty();
        sh.row("قيم الجودة (بالترتيب)");
        for (State.Item q : s.qualities) sh.row(q.name);
        sh.widths = new int[]{34, 22, 18, 18, 18, 14};
        return sh;
    }

    public static List<Sheet> buildWorkbook(State s) {
        List<Sheet> out = new ArrayList<Sheet>();
        Set<String> used = new LinkedHashSet<String>();
        boolean any = false;
        for (State.Item t : s.types) {
            if (s.rowsForType(t.id).isEmpty()) continue;
            any = true;
            out.add(buildTypeSheet(s, t, s.unit, used));
        }
        if (!any) {
            Sheet sh = new Sheet("فاضي");
            sh.row("لسه مفيش أي كمية مسجلة");
            sh.widths = new int[]{30};
            out.add(sh);
        }
        out.add(buildDetailSheet(s, used));
        out.add(buildTotalsSheet(s, used));
        Sheet q = buildQualitySheet(s, used);
        if (q != null) out.add(q);
        out.add(buildSetupSheet(s, used));
        return out;
    }

    /* =================== writing =================== */

    public static String fileNameFor() {
        return "تقدير الخام - " + State.todayKey() + ".xlsx";
    }

    public static byte[] write(List<Sheet> sheets) throws IOException {
        ByteArrayOutputStream bos = new ByteArrayOutputStream();
        ZipOutputStream z = new ZipOutputStream(bos);
        int n = sheets.size();
        StringBuilder ct = new StringBuilder();
        ct.append("<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>");
        ct.append("<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\">");
        ct.append("<Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/>");
        ct.append("<Default Extension=\"xml\" ContentType=\"application/xml\"/>");
        ct.append("<Override PartName=\"/xl/workbook.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml\"/>");
        ct.append("<Override PartName=\"/xl/styles.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml\"/>");
        for (int i = 1; i <= n; i++)
            ct.append("<Override PartName=\"/xl/worksheets/sheet").append(i)
              .append(".xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml\"/>");
        ct.append("</Types>");
        put(z, "[Content_Types].xml", ct.toString());

        put(z, "_rels/.rels", "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>"
                + "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">"
                + "<Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"xl/workbook.xml\"/>"
                + "</Relationships>");

        StringBuilder wb = new StringBuilder();
        wb.append("<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>");
        wb.append("<workbook xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\" ")
          .append("xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\">");
        wb.append("<workbookPr/><bookViews><workbookView rightToLeft=\"1\"/></bookViews><sheets>");
        for (int i = 0; i < n; i++)
            wb.append("<sheet name=\"").append(esc(sheets.get(i).name)).append("\" sheetId=\"").append(i + 1)
              .append("\" r:id=\"rId").append(i + 1).append("\"/>");
        wb.append("</sheets></workbook>");
        put(z, "xl/workbook.xml", wb.toString());

        StringBuilder rels = new StringBuilder();
        rels.append("<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>");
        rels.append("<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">");
        for (int i = 1; i <= n; i++)
            rels.append("<Relationship Id=\"rId").append(i)
                .append("\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet\" Target=\"worksheets/sheet")
                .append(i).append(".xml\"/>");
        rels.append("<Relationship Id=\"rId").append(n + 1)
            .append("\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles\" Target=\"styles.xml\"/>");
        rels.append("</Relationships>");
        put(z, "xl/_rels/workbook.xml.rels", rels.toString());

        put(z, "xl/styles.xml", "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>"
                + "<styleSheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\">"
                + "<fonts count=\"1\"><font><sz val=\"11\"/><name val=\"Calibri\"/></font></fonts>"
                + "<fills count=\"2\"><fill><patternFill patternType=\"none\"/></fill><fill><patternFill patternType=\"gray125\"/></fill></fills>"
                + "<borders count=\"1\"><border><left/><right/><top/><bottom/><diagonal/></border></borders>"
                + "<cellStyleXfs count=\"1\"><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\"/></cellStyleXfs>"
                + "<cellXfs count=\"1\"><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\" xfId=\"0\"/></cellXfs>"
                + "<cellStyles count=\"1\"><cellStyle name=\"Normal\" xfId=\"0\" builtinId=\"0\"/></cellStyles>"
                + "</styleSheet>");

        for (int i = 0; i < n; i++) put(z, "xl/worksheets/sheet" + (i + 1) + ".xml", sheetXml(sheets.get(i)));
        z.close();
        return bos.toByteArray();
    }

    private static String sheetXml(Sheet sh) {
        StringBuilder b = new StringBuilder();
        b.append("<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>");
        b.append("<worksheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\" ")
         .append("xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\">");
        if (sh.widths != null && sh.widths.length > 0) {
            b.append("<cols>");
            for (int c = 0; c < sh.widths.length; c++)
                b.append("<col min=\"").append(c + 1).append("\" max=\"").append(c + 1)
                 .append("\" width=\"").append(sh.widths[c]).append("\" customWidth=\"1\"/>");
            b.append("</cols>");
        }
        b.append("<sheetData>");
        for (int r = 0; r < sh.aoa.size(); r++) {
            List<Object> row = sh.aoa.get(r);
            b.append("<row r=\"").append(r + 1).append("\">");
            for (int c = 0; c < row.size(); c++) {
                Object v = row.get(c);
                if (v == null) continue;
                String ref = colName(c) + (r + 1);
                if (v instanceof Number) {
                    double d = ((Number) v).doubleValue();
                    if (d == 0) continue;
                    b.append("<c r=\"").append(ref).append("\"><v>").append(numOut(d)).append("</v></c>");
                } else {
                    String t = String.valueOf(v);
                    if (t.length() == 0) continue;
                    b.append("<c r=\"").append(ref).append("\" t=\"inlineStr\"><is><t xml:space=\"preserve\">")
                     .append(esc(t)).append("</t></is></c>");
                }
            }
            b.append("</row>");
        }
        b.append("</sheetData>");
        if (!sh.merges.isEmpty()) {
            b.append("<mergeCells count=\"").append(sh.merges.size()).append("\">");
            for (int[] m : sh.merges)
                b.append("<mergeCell ref=\"").append(colName(m[1])).append(m[0] + 1).append(":")
                 .append(colName(m[3])).append(m[2] + 1).append("\"/>");
            b.append("</mergeCells>");
        }
        b.append("</worksheet>");
        return b.toString();
    }
    private static String numOut(double d) {
        if (d == Math.rint(d) && Math.abs(d) < 1e15) return String.valueOf((long) d);
        return String.valueOf(State.round2(d));
    }
    public static String colName(int c) {
        StringBuilder b = new StringBuilder();
        int n = c;
        while (true) {
            b.insert(0, (char) ('A' + (n % 26)));
            n = n / 26 - 1;
            if (n < 0) break;
        }
        return b.toString();
    }
    private static int colIndex(String ref) {
        int c = 0;
        for (int i = 0; i < ref.length(); i++) {
            char ch = ref.charAt(i);
            if (ch >= 'A' && ch <= 'Z') c = c * 26 + (ch - 'A' + 1);
            else if (ch >= 'a' && ch <= 'z') c = c * 26 + (ch - 'a' + 1);
            else break;
        }
        return c - 1;
    }
    private static void put(ZipOutputStream z, String name, String content) throws IOException {
        z.putNextEntry(new ZipEntry(name));
        z.write(content.getBytes("UTF-8"));
        z.closeEntry();
    }
    private static String esc(String s) {
        StringBuilder b = new StringBuilder(s.length());
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            switch (c) {
                case '&': b.append("&amp;"); break;
                case '<': b.append("&lt;"); break;
                case '>': b.append("&gt;"); break;
                case '"': b.append("&quot;"); break;
                default: b.append(c);
            }
        }
        return b.toString();
    }

    /* =================== reading =================== */

    public static final class Book {
        public Map<String, List<List<Object>>> sheets = new LinkedHashMap<String, List<List<Object>>>();
        public List<List<Object>> sheet(String name) { return sheets.get(name); }
    }

    public static Book read(byte[] bytes) throws Exception {
        Map<String, byte[]> parts = new LinkedHashMap<String, byte[]>();
        ZipInputStream zin = new ZipInputStream(new ByteArrayInputStream(bytes));
        ZipEntry e;
        while ((e = zin.getNextEntry()) != null) {
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = zin.read(buf)) > 0) bos.write(buf, 0, n);
            parts.put(e.getName(), bos.toByteArray());
        }
        zin.close();

        List<String> shared = new ArrayList<String>();
        byte[] ss = parts.get("xl/sharedStrings.xml");
        if (ss != null) shared = parseSharedStrings(ss);

        List<String> order = new ArrayList<String>();
        Map<String, String> targets = new HashMap<String, String>();
        byte[] wbx = parts.get("xl/workbook.xml");
        if (wbx != null) {
            final List<String> names = new ArrayList<String>();
            final List<String> rids = new ArrayList<String>();
            parse(wbx, new DefaultHandler() {
                @Override public void startElement(String u, String l, String q, Attributes a) {
                    if ("sheet".equals(q)) { names.add(a.getValue("name")); rids.add(a.getValue("r:id")); }
                }
            });
            byte[] rel = parts.get("xl/_rels/workbook.xml.rels");
            if (rel != null) {
                final Map<String, String> m = new HashMap<String, String>();
                parse(rel, new DefaultHandler() {
                    @Override public void startElement(String u, String l, String q, Attributes a) {
                        if ("Relationship".equals(q)) m.put(a.getValue("Id"), a.getValue("Target"));
                    }
                });
                for (int i = 0; i < names.size(); i++) {
                    String t = m.get(rids.get(i));
                    if (t == null) continue;
                    if (t.startsWith("/")) t = t.substring(1);
                    else if (!t.startsWith("xl/")) t = "xl/" + t;
                    order.add(names.get(i));
                    targets.put(names.get(i), t);
                }
            }
        }
        Book book = new Book();
        for (String name : order) {
            byte[] data = parts.get(targets.get(name));
            if (data == null) continue;
            book.sheets.put(name, parseSheet(data, shared));
        }
        return book;
    }

    private static List<String> parseSharedStrings(byte[] xml) throws Exception {
        final List<String> out = new ArrayList<String>();
        final StringBuilder cur = new StringBuilder();
        final boolean[] inSi = new boolean[]{false};
        final boolean[] inT = new boolean[]{false};
        parse(xml, new DefaultHandler() {
            @Override public void startElement(String u, String l, String q, Attributes a) {
                if ("si".equals(q)) { inSi[0] = true; cur.setLength(0); }
                else if ("t".equals(q)) inT[0] = true;
            }
            @Override public void characters(char[] ch, int s, int n) { if (inSi[0] && inT[0]) cur.append(ch, s, n); }
            @Override public void endElement(String u, String l, String q) {
                if ("t".equals(q)) inT[0] = false;
                else if ("si".equals(q)) { out.add(cur.toString()); inSi[0] = false; }
            }
        });
        return out;
    }

    private static List<List<Object>> parseSheet(byte[] xml, final List<String> shared) throws Exception {
        final List<List<Object>> rows = new ArrayList<List<Object>>();
        parse(xml, new DefaultHandler() {
            int col = -1;
            StringBuilder text = null;
            String type = null;
            boolean inValue = false, inT = false;
            List<Object> row = null;

            @Override public void startElement(String u, String l, String q, Attributes a) {
                if ("row".equals(q)) {
                    row = new ArrayList<Object>();
                    col = -1;
                } else if ("c".equals(q)) {
                    String r = a.getValue("r");
                    col = r != null ? colIndex(r) : col + 1;
                    type = a.getValue("t");
                    text = null;
                } else if ("v".equals(q)) { inValue = true; text = new StringBuilder(); }
                else if ("is".equals(q)) { text = new StringBuilder(); }
                else if ("t".equals(q)) { inT = true; if (text == null) text = new StringBuilder(); }
            }
            @Override public void characters(char[] ch, int s, int n) {
                if ((inValue || inT) && text != null) text.append(ch, s, n);
            }
            @Override public void endElement(String u, String l, String q) {
                if ("v".equals(q)) inValue = false;
                else if ("t".equals(q)) inT = false;
                else if ("c".equals(q)) {
                    Object val = null;
                    String raw = text == null ? "" : text.toString();
                    if ("s".equals(type)) {
                        try { val = shared.get(Integer.parseInt(raw.trim())); } catch (Exception ex) { val = ""; }
                    } else if ("inlineStr".equals(type) || "str".equals(type)) {
                        val = raw;
                    } else if (raw.trim().length() > 0) {
                        try { val = Double.valueOf(Double.parseDouble(raw.trim())); } catch (Exception ex) { val = raw; }
                    }
                    if (row != null && col >= 0) {
                        while (row.size() <= col) row.add(null);
                        row.set(col, val);
                    }
                    text = null;
                } else if ("row".equals(q)) {
                    if (row != null) rows.add(row);
                    row = null;
                }
            }
        });
        for (List<Object> r : rows) {
            while (!r.isEmpty() && r.get(r.size() - 1) == null) r.remove(r.size() - 1);
        }
        return rows;
    }

    private static void parse(byte[] xml, DefaultHandler h) throws Exception {
        SAXParserFactory f = SAXParserFactory.newInstance();
        f.setNamespaceAware(false);
        f.setValidating(false);
        try { f.setFeature("http://apache.org/xml/features/nonvalidating/load-external-dtd", false); } catch (Exception ignore) { }
        SAXParser p = f.newSAXParser();
        InputStream in = new ByteArrayInputStream(xml);
        try { p.parse(in, h); } finally { in.close(); }
    }

    /* =================== import =================== */

    private static final class ImpRow {
        String bench, type, worker, qualities;
        Double tons;
    }

    private static String cell(List<Object> row, int col) {
        if (row == null || col < 0 || col >= row.size()) return "";
        Object o = row.get(col);
        if (o == null) return "";
        return String.valueOf(o).trim();
    }

    public static final class ImportResult {
        public State state;
        public int rows;
        public String error;
    }

    /** Mirrors the HTML app's import: read التفاصيل + الإعدادات, replace everything. */
    public static ImportResult importWorkbook(byte[] bytes, State current) {
        ImportResult res = new ImportResult();
        Book book;
        try { book = read(bytes); } catch (Exception e) { res.error = "read"; return res; }
        /* A zip with no workbook inside is not an Excel file either. */
        if (book.sheets.isEmpty()) { res.error = "read"; return res; }
        List<List<Object>> detail = book.sheet("التفاصيل");
        if (detail == null) { res.error = "nosheet"; return res; }

        /* Read the header row when the file carries one and map columns by name, so a file whose
           columns were reordered still lands on the right fields. Falls back to the exported order. */
        int cBench = 0, cType = 1, cWorker = 2, cTons = 3, cQual = 4;
        int headerIdx = -1;
        for (int i = 0; i < Math.min(detail.size(), 6); i++) {
            List<Object> r = detail.get(i);
            if (r == null) continue;
            int b = -1, ty = -1, w = -1, tn = -1, q = -1;
            for (int c = 0; c < r.size(); c++) {
                Object o = r.get(c);
                if (!(o instanceof String)) continue;
                String h = ((String) o).trim();
                if (b < 0 && h.startsWith("الميدان")) b = c;
                else if (ty < 0 && h.startsWith("نوع الخام")) ty = c;
                else if (w < 0 && h.startsWith("العامل")) w = c;
                else if (tn < 0 && h.startsWith("الكمية")) tn = c;
                else if (q < 0 && h.startsWith("الجودة")) q = c;
            }
            if (b >= 0 && ty >= 0 && w >= 0 && tn >= 0) {
                headerIdx = i; cBench = b; cType = ty; cWorker = w; cTons = tn;
                if (q >= 0) cQual = q;
                break;
            }
        }

        List<ImpRow> rowsIn = new ArrayList<ImpRow>();
        for (int i = 0; i < detail.size(); i++) {
            if (i == headerIdx) continue;
            List<Object> r = detail.get(i);
            if (r == null) continue;
            String benchName = cell(r, cBench), typeName = cell(r, cType), workerName = cell(r, cWorker);
            if (benchName.length() == 0 || typeName.length() == 0 || workerName.length() == 0) continue;
            Object tv = cTons < r.size() ? r.get(cTons) : null;
            if (tv == null) continue;
            Double tons = tv instanceof Number ? Double.valueOf(State.round2(((Number) tv).doubleValue()))
                    : State.parseTons(String.valueOf(tv));
            if (tons == null || tons.doubleValue() <= 0 || tons.doubleValue() > State.MAX_TONS) continue;
            ImpRow row = new ImpRow();
            row.bench = benchName; row.type = typeName; row.worker = workerName;
            row.qualities = cell(r, cQual); row.tons = tons;
            rowsIn.add(row);
        }
        if (rowsIn.isEmpty()) { res.error = "norows"; return res; }

        List<String> types = new ArrayList<String>(), benches = new ArrayList<String>(), quals = new ArrayList<String>();
        List<List<Object>> setup = book.sheet("الإعدادات");
        String unit = current.unit;
        if (setup != null) {
            String cur = null;
            for (List<Object> row : setup) {
                Object c0 = row.isEmpty() ? null : row.get(0);
                String label = c0 instanceof String ? ((String) c0).trim() : "";
                if (label.startsWith("أنواع الخام")) { cur = "t"; continue; }
                if (label.startsWith("ميادين") || label.startsWith("الطبايل")) { cur = "b"; continue; }
                if (label.startsWith("قيم الجودة")) { cur = "q"; continue; }
                if (cur == null) continue;
                if (label.length() == 0) { cur = null; continue; }
                if ("t".equals(cur)) types.add(label);
                else if ("b".equals(cur)) benches.add(label);
                else quals.add(label);
            }
            for (List<Object> row : setup) {
                if (row.isEmpty()) continue;
                Object c0 = row.get(0);
                if (c0 instanceof String && ((String) c0).startsWith("الوحدة") && row.size() > 1 && row.get(1) instanceof String) {
                    String u = State.cleanText((String) row.get(1), 8);
                    if (u.length() > 0) unit = u;
                }
            }
        }

        State s = new State();
        s.types = mkList("t", types);
        s.benches = mkList("b", benches);
        s.qualities = mkList("q", quals);
        s.workers = new ArrayList<State.Item>();
        if (s.types.isEmpty()) s.types = mkList("t", asList(State.SEED_TYPES));
        if (s.benches.isEmpty()) s.benches = mkList("b", asList(State.SEED_BENCHES));
        if (s.qualities.isEmpty()) s.qualities = mkList("q", asList(State.SEED_QUALITIES));

        int n = 0;
        for (ImpRow in : rowsIn) {
            String bench = pick(s.benches, "b", in.bench);
            String type = pick(s.types, "t", in.type);
            String worker = pick(s.workers, "w", in.worker);
            if (type == null || bench == null || worker == null) continue;
            List<String> qids = new ArrayList<String>();
            for (String qname : State.qualityNamesFrom(in.qualities)) {
                String qid = pick(s.qualities, "q", qname);
                if (qid != null && !qids.contains(qid)) qids.add(qid);
            }
            State.Row row = new State.Row();
            row.id = "r-i" + n++;
            row.type = type; row.bench = bench; row.worker = worker;
            row.tons = in.tons.doubleValue(); row.qualities = qids;
            s.rows.add(row);
        }
        if (s.rows.isEmpty()) { res.error = "badrows"; return res; }

        s.unit = unit;
        s.theme = current.theme;
        s.accent = current.accent;
        s.updatedAt = System.currentTimeMillis();
        s.lastExportName = current.lastExportName;
        s.lastExportAt = current.lastExportAt;
        s.lastType = s.types.isEmpty() ? null : s.types.get(0).id;
        s.lastBench = s.benches.isEmpty() ? null : s.benches.get(0).id;
        s = State.normalize(s.toMap());
        res.state = s;
        res.rows = s.rows.size();
        return res;
    }

    private static List<String> asList(String[] a) {
        List<String> l = new ArrayList<String>();
        for (String s : a) l.add(s);
        return l;
    }
    private static List<State.Item> mkList(String prefix, List<String> names) {
        List<State.Item> out = new ArrayList<State.Item>();
        for (int i = 0; i < names.size(); i++) out.add(new State.Item(prefix + "-s" + (i + 1), names.get(i)));
        return out;
    }
    private static String pick(List<State.Item> list, String prefix, String name) {
        String clean = State.cleanText(name, 60);
        if (clean.length() == 0) return null;
        for (State.Item it : list) if (it.name.equals(clean)) return it.id;
        State.Item it = new State.Item("i-" + prefix + "-" + list.size(), clean);
        list.add(it);
        return it.id;
    }
}
