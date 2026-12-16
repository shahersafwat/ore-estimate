import com.loader.ore.*;
import java.util.*;

public class TestSeeds {
    static int fails = 0;
    static void check(String what, boolean ok, String detail) {
        System.out.println((ok ? "PASS  " : "FAIL  ") + what + (detail == null ? "" : "   [" + detail + "]"));
        if (!ok) fails++;
    }
    public static void main(String[] a) {
        State f = State.fresh();
        check("fresh: one bench", f.benches.size() == 1 && f.benches.get(0).name.equals("ميدان 1"), f.benches.size() + ": " + (f.benches.isEmpty() ? "" : f.benches.get(0).name));
        check("fresh: no workers", f.workers.isEmpty(), "" + f.workers.size());
        check("fresh: ore types kept", f.types.size() == 2 && f.types.get(0).name.equals("كوارتز") && f.types.get(1).name.equals("فلسبار"),
                f.types.size() + ": " + f.types.get(0).name + "," + f.types.get(1).name);
        check("fresh: two quality values", f.qualities.size() == 2
                && f.qualities.get(0).name.equals("اكسيد خفيف") && f.qualities.get(1).name.equals("تداخلات"),
                f.qualities.size() + ": " + f.qualities.get(0).name + "," + f.qualities.get(1).name);
        check("fresh: that bench is selected", "b1".equals(f.lastBench), String.valueOf(f.lastBench));
        check("fresh: first ore type selected", "t1".equals(f.lastType), String.valueOf(f.lastType));
        check("fresh: no rows", f.rows.isEmpty(), "" + f.rows.size());

        State n = State.normalize(Json.parse(f.toJson()));
        check("reload: bench stays", n.benches.size() == 1 && n.benches.get(0).name.equals("ميدان 1"), "" + n.benches.size());
        check("reload: workers stay empty", n.workers.isEmpty(), "" + n.workers.size());
        check("reload: lastBench stays", "b1".equals(n.lastBench), String.valueOf(n.lastBench));

        State mine = State.fresh();
        mine.benches.clear();
        mine.benches.add(new State.Item("b1", "الميدان الشمالي"));
        mine.workers.add(new State.Item("w1", "عيد"));
        mine.lastBench = "b1";
        State m2 = State.normalize(Json.parse(mine.toJson()));
        check("reload: his bench kept", m2.benches.size() == 1 && m2.benches.get(0).name.equals("الميدان الشمالي"), m2.benches.size() + " " + m2.benches.get(0).name);
        check("reload: his worker kept", m2.workers.size() == 1 && m2.workers.get(0).name.equals("عيد"), "" + m2.workers.size());
        check("reload: his bench still selected", "b1".equals(m2.lastBench), String.valueOf(m2.lastBench));

        List<State.Item> seeds = new ArrayList<State.Item>();
        for (int i = 0; i < State.OLD_SEED_BENCHES.length; i++) seeds.add(new State.Item("b" + (i + 1), State.OLD_SEED_BENCHES[i]));
        check("migration: untouched seed list detected", State.isUntouchedSeed(seeds, State.OLD_SEED_BENCHES), "" + seeds.size());
        List<State.Item> plus = new ArrayList<State.Item>(seeds);
        plus.add(new State.Item("b9", "ميدان جديد"));
        check("migration: extra bench means hands off", !State.isUntouchedSeed(plus, State.OLD_SEED_BENCHES), "" + plus.size());
        List<State.Item> renamed = new ArrayList<State.Item>(seeds);
        renamed.get(1).name = "الميدان الشمالي";
        check("migration: renamed bench means hands off", !State.isUntouchedSeed(renamed, State.OLD_SEED_BENCHES), renamed.get(1).name);
        List<State.Item> shorter = new ArrayList<State.Item>(seeds.subList(0, 3));
        check("migration: shorter list means hands off", !State.isUntouchedSeed(shorter, State.OLD_SEED_BENCHES), "" + shorter.size());

        // quality seeds: an untouched three-value list with no record using it can move to the new two
        State q = State.fresh();
        q.qualities.clear();
        for (int i = 0; i < State.OLD_SEED_QUALITIES.length; i++) q.qualities.add(new State.Item("q" + (i + 1), State.OLD_SEED_QUALITIES[i]));
        check("quality migration: untouched list detected", State.isUntouchedSeed(q.qualities, State.OLD_SEED_QUALITIES), "" + q.qualities.size());
        check("quality migration: unused, so safe to replace", !q.anyRowUsesQuality(q.qualities), "" + q.rows.size());
        // a record that carries one of the old values must block the replacement
        q.benches.add(new State.Item("b1", "ميدان"));
        q.workers.add(new State.Item("w1", "عيد"));
        State.Row row = new State.Row();
        row.id = "r1"; row.type = "t1"; row.bench = "b1"; row.worker = "w1"; row.tons = 5;
        row.qualities = new ArrayList<String>(); row.qualities.add("q3");
        q.rows.add(row);
        check("quality migration: used value blocks it", q.anyRowUsesQuality(q.qualities), "" + q.rows.size());
        State q2 = State.normalize(Json.parse(q.toJson()));
        check("quality migration: his used value survives a reload", q2.qualities.size() == 3 && q2.qualities.get(2).name.equals(State.OLD_SEED_QUALITIES[2]),
                q2.qualities.size() + " " + q2.qualities.get(2).name);
        check("quality migration: his record still reads its value", q2.rows.size() == 1 && q2.qualityText(q2.rows.get(0)).equals(State.OLD_SEED_QUALITIES[2]),
                q2.rows.size() == 1 ? q2.qualityText(q2.rows.get(0)) : "no rows");

        System.out.println(fails == 0 ? "\nALL PASS" : "\n" + fails + " FAILURES");
        if (fails > 0) System.exit(1);
    }
}
