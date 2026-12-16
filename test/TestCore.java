import com.loader.ore.*;
import java.io.*;
import java.nio.file.*;
import java.util.*;

public class TestCore {
    static int fails = 0;
    static void check(String what, boolean ok, String detail) {
        System.out.println((ok ? "PASS  " : "FAIL  ") + what + (detail == null ? "" : "   [" + detail + "]"));
        if (!ok) fails++;
    }
    static State sample() {
        State s = State.fresh();
        s.benches.clear();
        s.benches.add(new State.Item("b1", "طبلية غربه جديد 3"));
        s.benches.add(new State.Item("b2", "ميدان 1"));
        s.benches.add(new State.Item("b3", "امام الاستراحه"));
        s.benches.add(new State.Item("b4", "طبليه خارجيه"));
        s.lastBench = "b1";
        s.qualities.clear();
        s.qualities.add(new State.Item("q1", "اكسيد خفيف"));
        s.qualities.add(new State.Item("q2", "قديم وابيض + المغاره"));
        s.qualities.add(new State.Item("q3", "يحتاجوا نظافه ومرفوع"));
        s.workers.add(new State.Item("w1", "عيد"));
        s.workers.add(new State.Item("w2", "محمد"));
        s.workers.add(new State.Item("w3", "سيد"));
        add(s, "t1", "b1", "w1", 20, "q1");
        add(s, "t1", "b1", "w3", 20, "q3");
        add(s, "t1", "b2", "w2", 45, "q2");
        add(s, "t1", "b2", "w1", 20, "q1");
        add(s, "t2", "b3", "w3", 75, "q1");
        s.updatedAt = 1765845000000L;
        return s;
    }
    static void add(State s, String t, String b, String w, double tons, String q) {
        State.Row r = new State.Row();
        r.id = "r" + (s.rows.size() + 1); r.type = t; r.bench = b; r.worker = w; r.tons = tons;
        r.qualities = new ArrayList<String>(); if (q != null) r.qualities.add(q);
        r.at = 1765845000000L + s.rows.size() * 1000L;
        s.rows.add(r);
    }
    public static void main(String[] a) throws Exception {
        State s = sample();
        // 1 json round trip
        State n = State.normalize(Json.parse(s.toJson()));
        check("json: rows survive", n.rows.size() == 5, "" + n.rows.size());
        check("json: workers survive", n.workers.size() == 3, "" + n.workers.size());
        check("json: totals equal", n.grandTotal() == s.grandTotal(), "" + n.grandTotal());
        check("json: qualities survive", n.rows.get(0).qualities.equals(s.rows.get(0).qualities), n.rows.get(0).qualities.toString());
        // 2 formatting
        check("fmt 20", State.fmt(20).equals("٢٠"), State.fmt(20));
        check("fmt 12.5", State.fmt(12.5).equals("١٢.٥"), State.fmt(12.5));
        check("parse ٢٠", Double.valueOf(20).equals(State.parseTons("٢٠")), String.valueOf(State.parseTons("٢٠")));
        check("parse ١٢٫٥", Double.valueOf(12.5).equals(State.parseTons("١٢٫٥")), String.valueOf(State.parseTons("١٢٫٥")));
        check("parse junk", State.parseTons("abc") == null, "");
        // 3 name matching
        State.Match m = State.matchName(s.workers, "عيد");
        check("match exact", m != null && m.exact && m.item.id.equals("w1"), m == null ? "null" : m.item.name);
        State.Match m2 = State.matchName(s.workers, "محمّد");
        check("match close (tashkeel)", m2 != null && m2.item.id.equals("w2"), m2 == null ? "null" : m2.item.name + "/" + m2.exact);
        State.Match m3 = State.matchName(s.workers, "زيد");
        check("match near distance", m3 != null && !m3.exact, m3 == null ? "null" : m3.item.name);
        // 4 totals
        check("type total", s.typeTotal("t1") == 105, "" + s.typeTotal("t1"));
        check("bench total", s.benchTotal("t1", "b2") == 65, "" + s.benchTotal("t1", "b2"));
        check("grand total", s.grandTotal() == 180, "" + s.grandTotal());
        // 5 sort
        List<State.Row> sorted = s.sortRowsFor(s.rowsOf("t1", "b2"), "tons");
        check("sort tons desc", sorted.get(0).tons == 45, "" + sorted.get(0).tons);
        // 6 workbook write
        byte[] xlsx = Excel.write(Excel.buildWorkbook(s));
        Files.write(Paths.get("/tmp/from-java.xlsx"), xlsx);
        check("xlsx bytes", xlsx.length > 2000, xlsx.length + " bytes");
        // 7 read back
        Excel.Book book = Excel.read(xlsx);
        check("sheets present", book.sheets.size() >= 4, book.sheets.keySet().toString());
        List<List<Object>> det = book.sheet("التفاصيل");
        check("detail header", det != null && det.size() >= 7, det == null ? "null" : det.size() + " rows");
        if (det != null) {
            List<Object> first = det.get(1);
            check("detail row0", "طبلية غربه جديد 3".equals(first.get(0)) && "كوارتز".equals(first.get(1)) && "عيد".equals(first.get(2)), first.toString());
            check("detail tons numeric", first.get(3) instanceof Number && ((Number) first.get(3)).doubleValue() == 20, String.valueOf(first.get(3)));
        }
        // 8 import round trip
        Excel.ImportResult ir = Excel.importWorkbook(xlsx, s);
        check("import ok", ir.error == null && ir.state != null, String.valueOf(ir.error));
        if (ir.state != null) {
            check("import rows", ir.state.rows.size() == 5, "" + ir.state.rows.size());
            check("import total", ir.state.grandTotal() == 180, "" + ir.state.grandTotal());
            check("import lists", ir.state.types.size() == 2 && ir.state.benches.size() == 4, ir.state.types.size() + "/" + ir.state.benches.size());
            StringBuilder tb = new StringBuilder();
            for (State.Item it : ir.state.types) tb.append(it.name).append(",");
            StringBuilder bb = new StringBuilder();
            for (State.Item it : ir.state.benches) bb.append(it.name).append(",");
            StringBuilder wb2 = new StringBuilder();
            for (State.Item it : ir.state.workers) wb2.append(it.name).append(",");
            System.out.println("      types=" + tb + " benches=" + bb + " workers=" + wb2);
            check("import unit", "طن".equals(ir.state.unit), ir.state.unit);
            check("import quality kept", ir.state.rows.get(0).qualities.size() == 1, ir.state.rows.get(0).qualities.toString());
        }
        // 9 import a SheetJS-produced export (the real thing from the HTML app)
        File old = new File("/tmp/old-export.xlsx");
        if (old.exists()) {
            Excel.ImportResult ir2 = Excel.importWorkbook(Files.readAllBytes(old.toPath()), s);
            check("import sheetjs ok", ir2.error == null && ir2.state != null, String.valueOf(ir2.error));
            if (ir2.state != null) {
                System.out.println("      sheetjs rows=" + ir2.state.rows.size() + " total=" + ir2.state.grandTotal()
                        + " types=" + ir2.state.types.size() + " benches=" + ir2.state.benches.size()
                        + " workers=" + ir2.state.workers.size() + " unit=" + ir2.state.unit);
                for (State.Row r : ir2.state.rows)
                    System.out.println("      row: " + ir2.state.typeName(r.type) + " / " + ir2.state.benchName(r.bench) + " / "
                            + ir2.state.workerName(r.worker) + " / " + r.tons + " / " + ir2.state.qualityText(r));
            }
        } else System.out.println("SKIP  sheetjs import (no /tmp/old-export.xlsx)");
        System.out.println(fails == 0 ? "\nALL PASS" : "\n" + fails + " FAILURES");
        if (fails > 0) System.exit(1);
    }
}
