import com.loader.ore.*;
import java.util.*;

/** Defect hunt: numbers, and the import shapes a real file can arrive in. */
public class TestBugs {
    static int fails = 0;
    static void check(String what, boolean ok, String detail) {
        System.out.println((ok ? "PASS  " : "FAIL  ") + what + (detail == null ? "" : "   [" + detail + "]"));
        if (!ok) fails++;
    }
    static void tons(String typed, Double expect) {
        Double got = State.parseTons(typed);
        check("parseTons(" + typed + ")",
                expect == null ? got == null : (got != null && Math.abs(got.doubleValue() - expect.doubleValue()) < 1e-9),
                String.valueOf(got));
    }
    static byte[] book(String[] header, List<Object[]> rows, boolean setup) throws Exception {
        List<Excel.Sheet> sheets = new ArrayList<Excel.Sheet>();
        Excel.Sheet det = new Excel.Sheet("التفاصيل");
        det.row((Object[]) header);
        for (Object[] r : rows) det.row(r);
        sheets.add(det);
        if (setup) {
            Excel.Sheet su = new Excel.Sheet("الإعدادات");
            su.row("الوحدة", "طن");
            su.row("");
            su.row("ميادين العمل (بالترتيب)");
            su.row("ميدان 1");
            sheets.add(su);
        }
        return Excel.write(sheets);
    }
    static List<Object[]> rows2() {
        List<Object[]> r = new ArrayList<Object[]>();
        r.add(new Object[]{"ميدان 1", "كوارتز", "عيد", Double.valueOf(20), "اكسيد خفيف"});
        r.add(new Object[]{"ميدان 1", "كوارتز", "سيد", Double.valueOf(15.5), "تداخلات"});
        return r;
    }
    public static void main(String[] a) throws Exception {
        /* ---- 1. numbers ---- */
        tons("٢٠", Double.valueOf(20));
        tons("20", Double.valueOf(20));
        tons(" 20 ", Double.valueOf(20));
        tons("١٢٫٥", Double.valueOf(12.5));
        tons("12.5", Double.valueOf(12.5));
        tons("20,5", Double.valueOf(20.5));
        tons("20،5", Double.valueOf(20.5));
        tons("1,000", Double.valueOf(1000));
        tons("1,234.5", Double.valueOf(1234.5));
        tons("0", null);
        tons("-5", null);
        tons("abc", null);
        tons("", null);
        tons("20.1234", null);
        tons("20000000", null);
        check("parseTonsRaw still sees the big number",
                Double.valueOf(2.0E7).equals(State.parseTonsRaw("20000000")), String.valueOf(State.parseTonsRaw("20000000")));
        check("fmt 20", "٢٠".equals(State.fmt(20)), State.fmt(20));
        check("fmt 12.5", "١٢.٥".equals(State.fmt(12.5)), State.fmt(12.5));
        check("fmt rounds half up", "٠.٠١".equals(State.fmt(0.005)), State.fmt(0.005));
        check("fmt trims trailing zero", "١٥".equals(State.fmt(15.00)), State.fmt(15.00));

        /* ---- 2. totals are exactly the sum of the rows ---- */
        State s = State.fresh();
        s.benches.add(new State.Item("b1", "ميدان 1"));
        s.benches.add(new State.Item("b2", "ميدان 2"));
        s.workers.add(new State.Item("w1", "عيد"));
        s.lastBench = "b1";
        double[] vals = {0.005, 0.005, 12.34, 7.66, 20};
        for (int i = 0; i < vals.length; i++) {
            State.Row r = new State.Row();
            r.id = "r" + i;
            r.type = "t1";
            r.bench = i < 3 ? "b1" : "b2";
            r.worker = "w1";
            r.tons = State.round2(vals[i]);
            r.qualities = new ArrayList<String>();
            s.rows.add(r);
        }
        double byBench = s.benchTotal("t1", "b1") + s.benchTotal("t1", "b2");
        check("bench totals add up to the type total", Math.abs(byBench - s.typeTotal("t1")) < 1e-9,
                byBench + " vs " + s.typeTotal("t1"));
        double byType = 0;
        for (State.Item t : s.types) byType += s.typeTotal(t.id);
        check("type totals add up to the grand total", Math.abs(byType - s.grandTotal()) < 1e-9,
                byType + " vs " + s.grandTotal());
        check("two half-cents became two cents", Math.abs(s.grandTotal() - 40.02) < 1e-9, "" + s.grandTotal());

        /* ---- 3. import shapes ---- */
        List<Object[]> rows = new ArrayList<Object[]>();
        rows.add(new Object[]{"عيد", Double.valueOf(20), "اكسيد خفيف", "ميدان 1", "كوارتز"});
        Excel.ImportResult reordered = Excel.importWorkbook(
                book(new String[]{"العامل", "الكمية (طن)", "الجودة", "الميدان", "نوع الخام"}, rows, true), s);
        check("reordered header still lands right",
                reordered.error == null && reordered.state != null && reordered.state.rows.size() == 1
                        && reordered.state.typeName(reordered.state.rows.get(0).type).equals("كوارتز")
                        && reordered.state.benchName(reordered.state.rows.get(0).bench).equals("ميدان 1")
                        && reordered.state.workerName(reordered.state.rows.get(0).worker).equals("عيد"),
                reordered.state == null || reordered.state.rows.isEmpty() ? String.valueOf(reordered.error)
                        : reordered.state.typeName(reordered.state.rows.get(0).type) + " / "
                        + reordered.state.benchName(reordered.state.rows.get(0).bench));

        List<Object[]> extra = new ArrayList<Object[]>();
        extra.add(new Object[]{"ميدان 1", "كوارتز", "عيد", Double.valueOf(20), "اكسيد خفيف", "عمود زايد", Double.valueOf(9)});
        Excel.ImportResult extraRes = Excel.importWorkbook(
                book(new String[]{"الميدان", "نوع الخام", "العامل", "الكمية (طن)", "الجودة", "ملاحظة", "رقم"}, extra, false), s);
        check("extra columns ignored", extraRes.error == null && extraRes.rows == 1
                && extraRes.state.rows.get(0).tons == 20, String.valueOf(extraRes.error));

        List<Object[]> noQ = new ArrayList<Object[]>();
        noQ.add(new Object[]{"ميدان 1", "كوارتز", "عيد", Double.valueOf(20)});
        Excel.ImportResult noQRes = Excel.importWorkbook(
                book(new String[]{"الميدان", "نوع الخام", "العامل", "الكمية (طن)"}, noQ, false), s);
        check("missing quality column is fine", noQRes.error == null && noQRes.rows == 1
                && noQRes.state.rows.get(0).qualities.isEmpty(), String.valueOf(noQRes.error));

        Excel.ImportResult empty = Excel.importWorkbook(
                book(new String[]{"الميدان", "نوع الخام", "العامل", "الكمية (طن)"}, new ArrayList<Object[]>(), false), s);
        check("header only is reported", "norows".equals(empty.error), String.valueOf(empty.error));

        List<Excel.Sheet> noDetail = new ArrayList<Excel.Sheet>();
        Excel.Sheet other = new Excel.Sheet("حاجة تانية");
        other.row("x");
        noDetail.add(other);
        Excel.ImportResult noSheet = Excel.importWorkbook(Excel.write(noDetail), s);
        check("no التفاصيل sheet is reported", "nosheet".equals(noSheet.error), String.valueOf(noSheet.error));

        byte[] junk = new byte[]{1, 2, 3, 4, 5, 6, 7, 8};
        Excel.ImportResult bad = Excel.importWorkbook(junk, s);
        check("a file that is not xlsx is reported", "read".equals(bad.error), String.valueOf(bad.error));

        List<Object[]> huge = new ArrayList<Object[]>();
        huge.add(new Object[]{"ميدان 1", "كوارتز", "عيد", Double.valueOf(20000000), ""});
        huge.add(new Object[]{"ميدان 1", "كوارتز", "عيد", Double.valueOf(20), ""});
        Excel.ImportResult hugeRes = Excel.importWorkbook(
                book(new String[]{"الميدان", "نوع الخام", "العامل", "الكمية (طن)", "الجودة"}, huge, false), s);
        check("an impossible tonnage is skipped, the rest kept", hugeRes.error == null && hugeRes.rows == 1,
                String.valueOf(hugeRes.error) + " rows=" + hugeRes.rows);

        byte[] once = book(new String[]{"الميدان", "نوع الخام", "العامل", "الكمية (طن)", "الجودة"}, rows2(), false);
        Excel.ImportResult first = Excel.importWorkbook(once, s);
        Excel.ImportResult second = Excel.importWorkbook(once, first.state);
        check("importing the same file twice is stable",
                first.rows == second.rows && Math.abs(first.state.grandTotal() - second.state.grandTotal()) < 1e-9,
                first.rows + "/" + second.rows);

        System.out.println(fails == 0 ? "\nALL PASS" : "\n" + fails + " FAILURES");
        if (fails > 0) System.exit(1);
    }
}
