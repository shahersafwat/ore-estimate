import com.loader.ore.*;
import java.nio.file.*;
import java.util.*;

public class TestImport {
    static int fails = 0;
    static void check(String what, boolean ok, String detail) {
        System.out.println((ok ? "PASS  " : "FAIL  ") + what + (detail == null ? "" : "   [" + detail + "]"));
        if (!ok) fails++;
    }
    public static void main(String[] a) throws Exception {
        State base = State.fresh();
        byte[] bytes = Files.readAllBytes(Paths.get("/tmp/old-app-export.xlsx"));
        Excel.ImportResult r = Excel.importWorkbook(bytes, base);
        check("import of the app's own export", r.error == null && r.state != null, String.valueOf(r.error));
        if (r.state == null) { System.out.println("FAILURES"); System.exit(1); }
        State s = r.state;
        check("row count", s.rows.size() == 5, "" + s.rows.size());
        check("grand total", s.grandTotal() == 180, "" + s.grandTotal());
        check("type list", s.types.size() == 2 && s.types.get(0).name.equals("كوارتز") && s.types.get(1).name.equals("فلسبار"),
                s.types.size() + ": " + s.types.get(0).name + "," + s.types.get(1).name);
        check("bench list", s.benches.size() == 4, "" + s.benches.size());
        check("worker list", s.workers.size() == 3, "" + s.workers.size());
        check("quality list", s.qualities.size() == 3, "" + s.qualities.size());
        check("unit", "طن".equals(s.unit), s.unit);
        int wrongType = 0, wrongBench = 0, noQuality = 0;
        for (State.Row row : s.rows) {
            String tn = s.typeName(row.type), bn = s.benchName(row.bench);
            if (!tn.equals("كوارتز") && !tn.equals("فلسبار")) wrongType++;
            if (!bn.startsWith("طبلية") && !bn.startsWith("ميدان") && !bn.startsWith("امام") && !bn.startsWith("طبليه")) wrongBench++;
            if (s.qualityText(row).length() == 0) noQuality++;
            System.out.println("      " + tn + " | " + bn + " | " + s.workerName(row.worker) + " | " + row.tons + " | " + s.qualityText(row));
        }
        check("every row has an ore type", wrongType == 0, "wrong=" + wrongType);
        check("every row has a bench", wrongBench == 0, "wrong=" + wrongBench);
        check("every row keeps its quality", noQuality == 0, "missing=" + noQuality);
        // totals per type must match the file's الإجماليات sheet
        check("quartz total", s.typeTotal(s.types.get(0).id) == 105, "" + s.typeTotal(s.types.get(0).id));
        check("feldspar total", s.typeTotal(s.types.get(1).id) == 75, "" + s.typeTotal(s.types.get(1).id));
        // and the imported state must survive a save/load cycle
        State again = State.normalize(Json.parse(s.toJson()));
        check("imported state round-trips through json", again.rows.size() == 5 && again.grandTotal() == 180, again.rows.size() + "/" + again.grandTotal());
        System.out.println(fails == 0 ? "\nALL PASS" : "\n" + fails + " FAILURES");
        if (fails > 0) System.exit(1);
    }
}
