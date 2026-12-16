package com.loader.ore;

import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.text.InputType;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.inputmethod.InputMethodManager;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;

/** تقدير الخام — the native app. One activity, three tabs, bottom sheets. */
public class MainActivity extends Activity {

    /** Read from the installed package, so the About line can never disagree with the build. */
    String appVersion() {
        try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; }
        catch (Exception e) { return ""; }
    }
    int appBuild() {
        try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionCode; }
        catch (Exception e) { return 0; }
    }
    static final int REQ_IMPORT = 41;
    static final String XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

    State st;
    Ui ui;
    FrameLayout root;
    LinearLayout navBar;
    FrameLayout contentArea;
    ScrollView entryScroll, benchesScroll, totalsScroll;

    LinearLayout typeSeg, warnBox, replaceBar, qualityWrap;
    Ui.Flow qualityChips, suggestBox;
    EditText workerInput, tonsInput, qualityInput;
    TextView benchPickLabel, saveError, qualityToggle;

    int tab = 0;
    final LinkedHashSet<String> selectedQ = new LinkedHashSet<String>();
    String pendingReplaceId = null, pendingReplaceName = null, workerPicked = null;
    boolean qualityOpen = false;
    int workersExpanded = 0;
    boolean workerFocused = false, suggestSuppressed = false;

    SharedPreferences ledger, bk;
    /** True when this install took over the old WebView app's store. The seed rewrites in load() are
     *  for fresh installs only and must never touch a store that came from his real app. */
    boolean adoptedOldStore = false;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        ledger = getSharedPreferences("ledger", MODE_PRIVATE);
        bk = getSharedPreferences("bk", MODE_PRIVATE);
        adoptedOldStore = adoptOldStore();
        st = load();
        backupTick();
        buildRoot();
        renderAll();
    }

    boolean isDark() {
        if ("light".equals(st.theme)) return false;
        if ("dark".equals(st.theme)) return true;
        int mode = getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
        return mode == Configuration.UI_MODE_NIGHT_YES;
    }

    void applyThemeColors() {
        ui = new Ui(this, isDark(), st.accent);
        ui.onSheetClosed = new Runnable() { @Override public void run() { renderAll(); } };
        Window w = getWindow();
        w.setStatusBarColor(ui.surface);
        w.setNavigationBarColor(ui.surface);
        View dv = w.getDecorView();
        int flags = dv.getSystemUiVisibility();
        if (ui.dark) flags &= ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
        else flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
        dv.setSystemUiVisibility(flags);
    }

    /**
     * The old app (com.loader.ore up to 1.9.6) kept its whole estimate in this same SharedPreferences
     * file, key "rows", in the same JSON shape this app reads. Because the package id and the signing
     * key are now its own, an update over it already opens his records: nothing is copied, renamed or
     * moved, and nothing of his is deleted.
     *
     * This runs once, on the first launch of this build, and does two things before the app writes
     * anything: it keeps a verbatim copy of the string it found (a file in the app's private files dir
     * plus a copy under the backup prefs), and it records that the store is his real one, so the
     * fresh-install seed rewrites stay away from it. The original string is left in place untouched.
     */
    boolean adoptOldStore() {
        if (bk.getBoolean("adopted", false)) return true;
        String raw = "";
        try { raw = ledger.getString("rows", ""); } catch (Exception ignore) { }
        if (raw == null) raw = "";
        String stamp = State.fmtStamp(System.currentTimeMillis());
        if (raw.trim().length() >= 4) {
            try {
                java.io.File f = new java.io.File(getFilesDir(), "old-ledger-" + stamp.replace(' ', '-').replace(':', '-') + ".json");
                java.io.FileOutputStream out = new java.io.FileOutputStream(f);
                out.write(raw.getBytes("UTF-8"));
                out.close();
            } catch (Exception ignore) { }
            try {
                bk.edit().putString("old-raw", raw.substring(0, Math.min(400000, raw.length())))
                        .putString("old-raw-at", stamp).commit();
            } catch (Exception ignore) { }
        }
        bk.edit().putBoolean("adopted", true).putString("adopted-at", stamp).commit();
        return true;
    }

    State load() {
        String raw = ledger.getString("rows", "");
        if (raw == null || raw.length() < 4) return State.fresh();
        try {
            State s = State.normalize(Json.parse(raw));
            boolean dirty = false;
            /* These two rewrites modernise the seeds of a fresh install. A store that came from the old
               app is his live data, so they are skipped there: his lists stay exactly as he left them. */
            if (!adoptedOldStore && s.rows.isEmpty() && State.isUntouchedSeed(s.benches, State.OLD_SEED_BENCHES)) {
                s.benches.clear();
                s.lastBench = null;
                dirty = true;
            }
            /* The quality seeds became two values. Bring an untouched three-value list forward,
               but only when no record carries any of those values, so nothing he used is lost. */
            if (!adoptedOldStore && State.isUntouchedSeed(s.qualities, State.OLD_SEED_QUALITIES) && !s.anyRowUsesQuality(s.qualities)) {
                s.qualities.clear();
                for (int i = 0; i < State.SEED_QUALITIES.length; i++)
                    s.qualities.add(new State.Item("q" + (i + 1), State.SEED_QUALITIES[i]));
                dirty = true;
            }
            if (dirty) ledger.edit().putString("rows", s.toJson()).commit();
            return s;
        } catch (Exception e) {
            try {
                bk.edit().putString("bk:corrupt", raw.substring(0, Math.min(400000, raw.length())))
                  .putString("bk-corrupt-at", State.fmtStamp(System.currentTimeMillis())).commit();
            } catch (Exception ignore) { }
            return State.fresh();
        }
    }

    /** The quality manager while it is open, so an edit inside it can refill the list in place. */
    Ui.Sheet qualityMenuSheet;
    LinearLayout qualityMenuHost;

    /** The bench picker while it is open, so a delete inside it can refill the list in place. */
    Ui.Sheet benchMenuSheet;
    LinearLayout benchMenuHost;

    /** The settings sheet while it is open, so a full reload can close it instead of leaving it stale. */
    Ui.Sheet settingsSheet;

    /** The live hosts of the settings blocks, so an edit can refill them without rebuilding the sheet. */
    final java.util.LinkedHashMap<String, LinearLayout> manageHosts = new java.util.LinkedHashMap<String, LinearLayout>();

    boolean save() {
        try {
            if (ledger.edit().putString("rows", st.toJson()).commit()) return true;
        } catch (Exception e) { }
        /* The write did not land. Put the screen back on what is actually stored, so nothing he
           sees is a change that was never saved. */
        st = load();
        renderAll();
        return false;
    }

    void backupTick() {
        String today = State.todayKey();
        if (today.equals(bk.getString("bk-at", ""))) return;
        if (st.rows.size() > 0 || st.updatedAt > 0) {
            if (!bk.edit().putString("bk:last", st.toJson()).commit()) return;
        }
        bk.edit().putString("bk-at", today).commit();
    }

    void buildRoot() {
        applyThemeColors();
        root = new FrameLayout(this);
        root.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        root.setBackground(ui.backdrop());

        LinearLayout col = ui.column();
        col.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        col.setBackgroundColor(ui.bg);
        /* The bar grows with its own text: at a large system font the title needs a second line, and a
           fixed 62dp height would clip it. */
        col.addView(appBar(), new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        contentArea = new FrameLayout(this);
        col.addView(contentArea, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));

        navBar = ui.row();
        navBar.setBackgroundColor(ui.surface);
        navBar.setPadding(0, ui.dp(4), 0, ui.dp(6));
        col.addView(navBar, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ui.dp(74)));

        root.addView(col, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);

        entryScroll = new ScrollView(this);
        entryScroll.setFillViewport(true);
        entryScroll.setBackground(ui.backdrop());
        entryScroll.addView(buildEntry());
        benchesScroll = new ScrollView(this);
        benchesScroll.setFillViewport(true);
        benchesScroll.setBackground(ui.backdrop());
        totalsScroll = new ScrollView(this);
        totalsScroll.setFillViewport(true);
        totalsScroll.setBackground(ui.backdrop());
        contentArea.addView(entryScroll);
        contentArea.addView(benchesScroll);
        contentArea.addView(totalsScroll);
        buildNav();
        screensReady = false;
        showTab(tab);
        screensReady = true;
    }

    View appBar() {
        LinearLayout bar = ui.row();
        bar.setMinimumHeight(ui.dp(62));
        bar.setBackgroundColor(ui.surface);
        bar.setPaddingRelative(ui.dp(14), ui.dp(6), ui.dp(6), ui.dp(6));

        LinearLayout brand = ui.row();
        LinearLayout badge = ui.column();
        badge.setBackground(ui.round(ui.dark ? 0xFF3A2C12 : 0xFFFBEEDC, 12, ui.edge, 1f));
        badge.setGravity(Gravity.CENTER);
        badge.addView(ui.icon(R.drawable.ic_ore, ui.accent, 22));
        brand.addView(badge, new LinearLayout.LayoutParams(ui.dp(36), ui.dp(36)));

        LinearLayout titles = ui.column();
        LinearLayout.LayoutParams tlp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        tlp.setMarginStart(ui.dp(10));
        titles.setLayoutParams(tlp);
        /* The name only, always Arabic: the bar is part of the Arabic interface whatever the phone's
           language is, and the explanation lives in the card below. One line, so the title sits centred
           against the badge instead of on top of an empty second line. The launcher label is the only
           thing that follows the device language (res/values-en). */
        titles.addView(ui.text("تقدير الخام", 17f, ui.ink, true));
        brand.addView(titles);
        bar.addView(brand, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        int themeIcon = "light".equals(st.theme) ? R.drawable.ic_sun : ("dark".equals(st.theme) ? R.drawable.ic_moon : R.drawable.ic_auto);
        bar.addView(ui.iconButton(themeIcon, ui.ink2, new View.OnClickListener() {
            @Override public void onClick(View v) { cycleTheme(); }
        }));
        bar.addView(ui.iconButton(R.drawable.ic_share, ui.ink2, new View.OnClickListener() {
            @Override public void onClick(View v) { exportAndShare(); }
        }));
        bar.addView(ui.iconButton(R.drawable.ic_sliders, ui.ink2, new View.OnClickListener() {
            @Override public void onClick(View v) { settings(); }
        }));
        return bar;
    }

    void buildNav() {
        navBar.removeAllViews();
        String[] labels = {"تسجيل الخام", "ميادين العمل", "الإجماليات"};
        int[] icons = {R.drawable.ic_ore, R.drawable.ic_list, R.drawable.ic_chart};
        for (int i = 0; i < 3; i++) {
            final int idx = i;
            LinearLayout item = ui.column();
            item.setGravity(Gravity.CENTER);
            item.setPadding(0, ui.dp(6), 0, 0);
            if (tab == i) {
                /* The active tab is one gold pill with its icon and label inside it, dark on gold. */
                LinearLayout gold = ui.row();
                gold.setGravity(Gravity.CENTER);
                gold.setBackground(ui.round(ui.accent, 16));
                gold.setPadding(ui.dp(14), ui.dp(7), ui.dp(14), ui.dp(7));
                gold.addView(ui.icon(icons[i], ui.onAccent, 19));
                TextView gl = ui.text(labels[i], 11f, ui.onAccent, true);
                LinearLayout.LayoutParams glp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                glp.setMarginStart(ui.dp(7));
                gold.addView(gl, glp);
                item.addView(gold, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
                item.setOnClickListener(new View.OnClickListener() {
                    @Override public void onClick(View v) { showTab(idx); }
                });
                navBar.addView(item, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f));
                continue;
            }
            LinearLayout pill = ui.column();
            pill.setGravity(Gravity.CENTER);
            pill.addView(ui.icon(icons[i], ui.ink2, 21));
            item.addView(pill, new LinearLayout.LayoutParams(ui.dp(56), ui.dp(30)));
            TextView lab = ui.text(labels[i], 11f, ui.ink2, true);
            lab.setGravity(Gravity.CENTER);
            LinearLayout.LayoutParams llp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            llp.topMargin = ui.dp(3);
            item.addView(lab, llp);
            item.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) { showTab(idx); }
            });
            navBar.addView(item, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f));
        }
    }

    /** Set once the three screens exist, so the first show lands without motion. */
    boolean screensReady;

    ScrollView screen(int idx) { return idx == 0 ? entryScroll : idx == 1 ? benchesScroll : totalsScroll; }

    void showTab(final int idx) {
        final ScrollView in = screen(idx);
        final ScrollView out = screen(tab);
        final boolean move = screensReady && in != out && ui.animsOn() && contentArea.getWidth() > 0;
        /* Tabs run right to left in this layout, so the new screen comes in from the side its tab sits on. */
        final int dir = idx > tab ? -1 : 1;
        tab = idx;
        buildNav();
        if (!move) {
            for (int i = 0; i < 3; i++) screen(i).setVisibility(i == idx ? View.VISIBLE : View.GONE);
            renderAll();
            in.scrollTo(0, 0);
            return;
        }
        /* Fade-through in two beats, the same motion everywhere in the app: the screen he is leaving goes
           out first, then the new one arrives with a short shared-axis slide and settles to full size. */
        for (int i = 0; i < 3; i++) {
            ScrollView sv = screen(i);
            sv.animate().cancel();
            sv.setAlpha(1f); sv.setTranslationX(0f); sv.setScaleX(1f); sv.setScaleY(1f);
        }
        final float shift = ui.dp(22) * dir;
        out.animate().alpha(0f).translationX(-shift * 0.4f).setDuration(110)
                .setInterpolator(new android.view.animation.DecelerateInterpolator())
                .withEndAction(new Runnable() {
                    @Override public void run() {
                        out.setVisibility(View.GONE);
                        out.setAlpha(1f); out.setTranslationX(0f);
                        renderAll();
                        in.setVisibility(View.VISIBLE);
                        in.scrollTo(0, 0);
                        in.setAlpha(0f);
                        in.setTranslationX(shift);
                        in.setScaleX(0.97f); in.setScaleY(0.97f);
                        in.animate().alpha(1f).translationX(0f).scaleX(1f).scaleY(1f)
                                .setDuration(220)
                                .setInterpolator(new android.view.animation.DecelerateInterpolator())
                                .start();
                    }
                }).start();
    }

    void cycleTheme() {
        int i = 0;
        for (int k = 0; k < State.THEMES.length; k++) if (State.THEMES[k].equals(st.theme)) i = k;
        st.theme = State.THEMES[(i + 1) % State.THEMES.length];
        if (!save()) { snack("الحفظ ما تمش. جرّب تاني."); return; }
        int keep = tab;
        buildRoot();
        showTab(keep);
        snack("المظهر: " + State.THEME_LABEL[(i + 1) % State.THEMES.length]);
    }

    void snack(String msg) { ui.snackbar(root, msg); }

    void hideKeyboard() {
        try {
            View v = getCurrentFocus();
            if (v != null) {
                InputMethodManager im = (InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
                im.hideSoftInputFromWindow(v.getWindowToken(), 0);
                v.clearFocus();
            }
        } catch (Exception ignore) { }
    }

    void showKeyboard(View v) {
        try {
            InputMethodManager im = (InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
            im.showSoftInput(v, InputMethodManager.SHOW_IMPLICIT);
        } catch (Exception ignore) { }
    }

    /* ================= entry tab ================= */

    View buildEntry() {
        LinearLayout wrap = ui.column();
        wrap.setPadding(ui.dp(10), ui.dp(10), ui.dp(10), ui.dp(8));
        LinearLayout card = ui.card();
        wrap.addView(card);

        /* The entry card's heading, the largest thing on the screen: 30sp, free to wrap over as many lines
           as it needs. Nothing around it is fixed, so the card grows to hold it and the subtitle keeps its
           place underneath. */
        /* 26sp: measured against the bundled face, the line is 314dp wide there, which fits the card on a
           393dp screen with room to spare and still fits a 360dp screen (318dp of card). At 30sp it measured
           363dp and wrapped, which is what he asked me to fix. */
        TextView entryHead = ui.text("تسجيل الخام من ميدان العمل", 26f, ui.ink, true);
        /* The heaviest weight the system font offers, in the primary ink: the heading has to read as a
           headline against the muted subtitle under it, not as another label. */
        entryHead.setTypeface(ui.typeface(true));
        card.addView(entryHead);
        TextView hint = ui.text("اختار نوع الخام، وبعده العامل والكمية بالطن، وبعدين الميدان والجودة.", 11.5f, ui.ink2, false);
        LinearLayout.LayoutParams hlp = ui.matchWrap();
        hlp.topMargin = ui.dp(3);
        card.addView(hint, hlp);

        card.addView(fieldLabel("نوع الخام", 0));
        typeSeg = ui.row();
        typeSeg.setBackground(ui.round(ui.surf2, 14, ui.edge, 1f));
        typeSeg.setPadding(ui.dp(3), ui.dp(3), ui.dp(3), ui.dp(3));
        card.addView(typeSeg);

        card.addView(fieldLabel("العامل", R.drawable.ic_user));
        workerInput = new EditText(this);
        styleInput(workerInput, "اسم العامل", InputType.TYPE_CLASS_TEXT);
        workerInput.setImeOptions(android.view.inputmethod.EditorInfo.IME_ACTION_NEXT);
        card.addView(fieldRow(workerInput, 0, null));

        warnBox = ui.column();
        warnBox.setVisibility(View.GONE);
        LinearLayout.LayoutParams wlp = ui.matchWrap();
        wlp.topMargin = ui.dp(8);
        card.addView(warnBox, wlp);

        replaceBar = ui.row();
        replaceBar.setVisibility(View.GONE);
        replaceBar.setBackground(ui.round(ui.soft, 12));
        replaceBar.setPadding(ui.dp(12), ui.dp(10), ui.dp(12), ui.dp(10));
        LinearLayout.LayoutParams rlp = ui.matchWrap();
        rlp.topMargin = ui.dp(9);
        card.addView(replaceBar, rlp);

        suggestBox = new Ui.Flow(this, ui.dp(6), true);
        suggestBox.setVisibility(View.GONE);
        LinearLayout.LayoutParams slp = ui.matchWrap();
        slp.topMargin = ui.dp(9);
        card.addView(suggestBox, slp);

        card.addView(fieldLabel("الكمية (طن)", R.drawable.ic_scale));
        tonsInput = new EditText(this);
        styleInput(tonsInput, "مثلاً ٢٠", InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_DECIMAL);
        tonsInput.setImeOptions(android.view.inputmethod.EditorInfo.IME_ACTION_DONE);
        card.addView(fieldRow(tonsInput, 0, st.unit));

        card.addView(fieldLabel("ميدان العمل", R.drawable.ic_pin));
        LinearLayout pick = ui.row();
        pick.setBackground(ui.press(ui.round(ui.surface, 13, ui.line, 1.4f), ui.rippleColor()));
        pick.setPadding(ui.dp(13), 0, ui.dp(13), 0);
        LinearLayout.LayoutParams pinLp = new LinearLayout.LayoutParams(ui.dp(20), ui.dp(20));
        pinLp.setMarginEnd(ui.dp(9));
        pick.addView(ui.icon(R.drawable.ic_pin, ui.ink2, 20), pinLp);
        benchPickLabel = ui.text("لسه مختارناش ميدان العمل", 15f, ui.ink, false);
        benchPickLabel.setSingleLine(true);
        benchPickLabel.setEllipsize(android.text.TextUtils.TruncateAt.END);
        pick.addView(benchPickLabel, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        pick.addView(ui.icon(R.drawable.ic_chev, ui.ink2, 20));
        pick.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { openBenchMenu(); }
        });
        card.addView(pick, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ui.dp(46)));

        card.addView(fieldLabel("الجودة (اختياري)", R.drawable.ic_tag));

        qualityChips = new Ui.Flow(this, ui.dp(6), true);
        card.addView(qualityChips);

        qualityToggle = ui.text("+ جودة جديدة", 12.5f, ui.accent, true);
        qualityToggle.setGravity(Gravity.CENTER);
        qualityToggle.setPadding(ui.dp(13), ui.dp(8), ui.dp(13), ui.dp(8));
        qualityToggle.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { toggleQualityInput(); }
        });
        styleQualityAdd(qualityToggle, false);
        LinearLayout qActions = ui.row();
        qActions.setGravity(Gravity.CENTER_VERTICAL);
        qActions.addView(qualityToggle, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        TextView qManage = ui.text("تعديل القيم", 12.5f, ui.ink2, true);
        android.graphics.drawable.Drawable ed = getResources().getDrawable(R.drawable.ic_edit, null).mutate();
        ed.setTint(ui.ink2);
        int edz = ui.dp(13);
        ed.setBounds(0, 0, edz, edz);
        qManage.setCompoundDrawablesRelative(ed, null, null, null);
        qManage.setCompoundDrawablePadding(ui.dp(5));
        qManage.setGravity(Gravity.CENTER);
        qManage.setPadding(ui.dp(12), ui.dp(8), ui.dp(12), ui.dp(8));
        qManage.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { openQualityMenu(); }
        });
        LinearLayout.LayoutParams qmlp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        qmlp.setMarginStart(ui.dp(6));
        qActions.addView(qManage, qmlp);
        LinearLayout.LayoutParams qtlp = ui.matchWrap();
        qtlp.topMargin = ui.dp(6);
        card.addView(qActions, qtlp);

        qualityWrap = ui.column();
        qualityWrap.setVisibility(View.GONE);
        qualityInput = new EditText(this);
        styleInput(qualityInput, "اكتب جودة جديدة", InputType.TYPE_CLASS_TEXT);
        qualityWrap.addView(fieldRow(qualityInput, 0, null), new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ui.dp(46)));
        LinearLayout.LayoutParams qwlp = ui.matchWrap();
        qwlp.topMargin = ui.dp(8);
        card.addView(qualityWrap, qwlp);
        qualityInput.setOnEditorActionListener(new TextView.OnEditorActionListener() {
            @Override public boolean onEditorAction(TextView v, int actionId, KeyEvent e) { commitTypedQuality(); return true; }
        });

        saveError = ui.text("", 12f, ui.danger, false);
        saveError.setVisibility(View.GONE);
        LinearLayout.LayoutParams selp = ui.matchWrap();
        selp.topMargin = ui.dp(8);
        card.addView(saveError, selp);

        card.addView(ui.button("حفظ في الميدان", R.drawable.ic_check, 0, new View.OnClickListener() {
            @Override public void onClick(View v) { addRow(); }
        }));

        workerInput.addTextChangedListener(new SimpleWatcher() {
            @Override void after() {
                String t = State.cleanText(workerInput.getText().toString(), 60);
                if (workerPicked != null && !State.nameKey(workerPicked).equals(State.nameKey(t))) workerPicked = null;
                suggestSuppressed = false;
                refreshWorkerWarn();
                renderSuggest();
            }
        });
        workerInput.setOnEditorActionListener(new TextView.OnEditorActionListener() {
            @Override public boolean onEditorAction(TextView v, int actionId, KeyEvent e) {
                tonsInput.requestFocus();
                return true;
            }
        });
        tonsInput.setOnEditorActionListener(new TextView.OnEditorActionListener() {
            @Override public boolean onEditorAction(TextView v, int actionId, KeyEvent e) {
                addRow();
                return true;
            }
        });
        workerInput.setOnFocusChangeListener(new View.OnFocusChangeListener() {
            @Override public void onFocusChange(View v, boolean has) {
                workerFocused = has;
                if (has) { suggestSuppressed = false; refreshWorkerWarn(); renderSuggest(); }
                else if (suggestBox != null) suggestBox.setVisibility(View.GONE);
            }
        });
        return wrap;
    }

    /** The add-quality affordance: a dashed outline in the accent colour, not another choice. */
    void styleQualityAdd(TextView v, boolean open) {
        android.graphics.drawable.GradientDrawable g = ui.round(Color.TRANSPARENT, 14);
        g.setStroke(Math.max(1, ui.dp(1.2f)), open ? ui.ink2 : ui.accent, ui.dp(4), ui.dp(4));
        v.setBackground(ui.press(g, ui.rippleColor()));
        v.setTextColor(open ? ui.ink2 : ui.accent);
    }

    void toggleQualityInput() {
        qualityOpen = !qualityOpen;
        qualityWrap.setVisibility(qualityOpen ? View.VISIBLE : View.GONE);
        qualityToggle.setText(qualityOpen ? "إلغاء" : "+ جودة جديدة");
        styleQualityAdd(qualityToggle, qualityOpen);
        if (qualityOpen) { qualityInput.requestFocus(); showKeyboard(qualityInput); }
    }

    void styleInput(EditText e, String hint, int type) {
        e.setBackground(null);
        e.setTextColor(ui.ink);
        e.setHintTextColor(ui.dark ? 0x88A6B4B8 : 0x885B6B6E);
        e.setHint(hint);
        e.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f);
        e.setInputType(type);
        e.setSingleLine(true);
        e.setPadding(0, 0, 0, 0);
        e.setGravity(Gravity.CENTER_VERTICAL | Gravity.START);
    }

    /** A field label with its small mark on the left of the words, as the reference draws it. */
    View fieldLabel(String text, int iconRes) {
        LinearLayout line = ui.row();
        line.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout.LayoutParams lp = ui.matchWrap();
        lp.topMargin = ui.dp(8);
        lp.bottomMargin = ui.dp(5);
        line.setLayoutParams(lp);
        /* The mark comes first, on the start side, so the label reads icon then name. */
        if (iconRes != 0) {
            LinearLayout.LayoutParams ilp = new LinearLayout.LayoutParams(ui.dp(14), ui.dp(14));
            ilp.setMarginEnd(ui.dp(6));
            line.addView(ui.icon(iconRes, ui.ink2, 14), ilp);
        }
        line.addView(ui.text(text, 12.5f, ui.ink2, true));
        return line;
    }

    LinearLayout fieldRow(EditText e, int iconRes, String trailing) {
        LinearLayout row = ui.row();
        row.setBackground(ui.round(ui.surface, 14, ui.edge, 1f));
        row.setPadding(ui.dp(14), 0, ui.dp(14), 0);
        row.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ui.dp(46)));
        if (iconRes != 0) {
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ui.dp(20), ui.dp(20));
            lp.setMarginEnd(ui.dp(9));
            row.addView(ui.icon(iconRes, ui.ink2, 20), lp);
        }
        row.addView(e, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f));
        if (trailing != null) row.addView(ui.text(trailing, 12.5f, ui.ink2, false));
        return row;
    }

    /* ================= render ================= */

    void renderAll() {
        if (typeSeg == null) return;
        renderTypes();
        renderQualityChips();
        renderBenchPick();
        renderSuggest();
        refreshWorkerWarn();
        renderReplaceBar();
        renderBenches();
        renderTotals();
    }

    void renderTypes() {
        typeSeg.removeAllViews();
        for (final State.Item t : st.types) {
            boolean on = t.id.equals(st.lastType);
            /* the chosen type carries the accent exactly like a chosen quality chip or bench row */
            TextView b = ui.text(t.name, 13.5f, on ? ui.onAccent : ui.ink2, true);
            /* The chosen type is filled gold, dark text and a dark mineral mark, so the choice is the
               loudest thing in its own control. */
            if (on) {
                android.graphics.drawable.Drawable ore = getResources().getDrawable(R.drawable.ic_ore, null).mutate();
                ore.setTint(ui.onAccent);
                int os = ui.dp(15);
                ore.setBounds(0, 0, os, os);
                b.setCompoundDrawablesRelative(ore, null, null, null);
                b.setCompoundDrawablePadding(ui.dp(6));
            }
            b.setGravity(Gravity.CENTER);
            b.setPadding(0, ui.dp(7), 0, ui.dp(7));
            b.setBackground(ui.press(on ? ui.round(ui.accent, 11) : ui.round(Color.TRANSPARENT, 11), ui.rippleColor()));
            b.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) { st.lastType = t.id; save(); renderAll(); }
            });
            typeSeg.addView(b, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        }
    }

    void renderQualityChips() {
        qualityChips.removeAllViews();
        for (final State.Item q : st.qualities) {
            final boolean on = selectedQ.contains(q.id);
            TextView c = ui.text(q.name, 12.5f, ui.ink, on);
            c.setGravity(Gravity.CENTER);
            c.setPadding(ui.dp(14), ui.dp(9), ui.dp(14), ui.dp(9));
            c.setBackground(ui.press(on ? ui.round(ui.soft, 14, ui.accent, 1.3f) : ui.round(ui.surf2, 14), ui.rippleColor()));
            c.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) {
                    if (selectedQ.contains(q.id)) selectedQ.remove(q.id);
                    else { selectedQ.add(q.id); qualityInput.setText(""); }
                    renderQualityChips();
                }
            });
            qualityChips.addView(c, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        }
    }

    void renderBenchPick() {
        State.Item b = State.find(st.benches, st.lastBench);
        benchPickLabel.setText(b != null ? b.name : "لسه مختارناش ميدان العمل");
        benchPickLabel.setTextColor(b != null ? ui.ink : ui.ink2);
    }

    void commitTypedQuality() {
        String typed = State.cleanText(qualityInput.getText().toString(), 60);
        if (typed.length() == 0) return;
        String qid = qualityIdFor(typed);
        qualityInput.setText("");
        if (qid != null) selectedQ.add(qid);
        qualityOpen = false;
        qualityWrap.setVisibility(View.GONE);
        qualityToggle.setText("+ جودة جديدة");
        qualityToggle.setTextColor(ui.ink);
        qualityToggle.setBackground(ui.press(ui.round(ui.surface, 999, ui.line, 1.3f), ui.rippleColor()));
        renderQualityChips();
    }

    String workerIdFor(String name) {
        String clean = State.cleanText(name, 60);
        if (clean.length() == 0) return null;
        for (State.Item w : st.workers) {
            if (w.name.equals(clean)) {
                if (st.hiddenWorkers.contains(w.id)) st.hiddenWorkers.remove(w.id);
                return w.id;
            }
        }
        String id = "w-new-" + Long.toString(System.currentTimeMillis(), 36);
        st.workers.add(new State.Item(id, clean));
        return id;
    }

    String qualityIdFor(String name) {
        String clean = State.cleanText(name, 60);
        if (clean.length() == 0) return null;
        for (State.Item q : st.qualities) if (q.name.equals(clean)) return q.id;
        String id = "q-new-" + Long.toString(System.currentTimeMillis(), 36);
        st.qualities.add(new State.Item(id, clean));
        return id;
    }

    /* ================= worker suggestions ================= */

    void renderSuggest() {
        suggestBox.removeAllViews();
        if (!workerFocused || suggestSuppressed) { suggestBox.setVisibility(View.GONE); return; }
        String q = State.cleanText(workerInput.getText().toString(), 60);
        Map<String, Integer> used = new LinkedHashMap<String, Integer>();
        for (State.Row r : st.rows) {
            if (r.type.equals(st.lastType) && r.bench.equals(st.lastBench)) {
                Integer c = used.get(r.worker);
                used.put(r.worker, Integer.valueOf(c == null ? 1 : c.intValue() + 1));
            }
        }
        List<State.Item> all = new ArrayList<State.Item>();
        for (State.Item w : st.visibleWorkers()) if (q.length() == 0 || w.name.contains(q)) all.add(w);
        for (int i = 0; i < all.size(); i++) {
            for (int j = i + 1; j < all.size(); j++) {
                int cu = count(used, all.get(i).id), cj = count(used, all.get(j).id);
                if (cj > cu || (cj == cu && all.get(j).name.compareTo(all.get(i).name) < 0)) {
                    State.Item t = all.get(i); all.set(i, all.get(j)); all.set(j, t);
                }
            }
        }
        if (all.isEmpty() || (all.size() == 1 && all.get(0).name.equals(q))) {
            suggestBox.setVisibility(View.GONE);
            return;
        }
        final int LIMIT = 4;
        List<State.Item> shown = new ArrayList<State.Item>();
        if (q.length() > 0) {
            for (int i = 0; i < Math.min(8, all.size()); i++) shown.add(all.get(i));
        } else if (workersExpanded == 1) {
            shown.addAll(all);
        } else {
            for (int i = 0; i < Math.min(LIMIT, all.size()); i++) shown.add(all.get(i));
        }
        for (final State.Item w : shown) {
            LinearLayout pill = ui.row();
            pill.setBackground(ui.round(ui.surface, 999, ui.line, 1.3f));
            TextView name = ui.text(w.name, 12.5f, ui.ink, false);
            name.setPaddingRelative(ui.dp(12), ui.dp(7), ui.dp(6), ui.dp(7));
            name.setSingleLine(true);
            name.setEllipsize(android.text.TextUtils.TruncateAt.END);
            name.setMaxWidth(ui.dp(190));
            name.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) {
                    workerInput.setText(w.name);
                    workerPicked = w.name;
                    suggestSuppressed = true;
                    suggestBox.setVisibility(View.GONE);
                    hideWarn();
                    tonsInput.requestFocus();
                    showKeyboard(tonsInput);
                }
            });
            TextView x = ui.text("✕", 11f, ui.ink2, false);
            x.setPaddingRelative(ui.dp(2), ui.dp(7), ui.dp(10), ui.dp(7));
            x.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) { confirmDeleteWorker(w.id); }
            });
            pill.addView(name);
            pill.addView(x);
            suggestBox.addView(pill, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        }
        if (q.length() == 0 && all.size() > LIMIT) {
            TextView more = ui.chip(workersExpanded == 1 ? "أقل" : "المزيد", false, new View.OnClickListener() {
                @Override public void onClick(View v) { workersExpanded = workersExpanded == 1 ? 0 : 1; renderSuggest(); }
            });
            suggestBox.addView(more, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        }
        suggestBox.setVisibility(View.VISIBLE);
    }

    int count(Map<String, Integer> m, String id) {
        Integer v = m.get(id);
        return v == null ? 0 : v.intValue();
    }

    void hideWarn() { if (warnBox != null) { warnBox.setVisibility(View.GONE); warnBox.removeAllViews(); } }

    void refreshWorkerWarn() {
        if (warnBox == null || workerInput == null) return;
        String typed = State.cleanText(workerInput.getText().toString(), 60);
        if (typed.length() == 0 || (workerPicked != null && State.nameKey(workerPicked).equals(State.nameKey(typed)))) {
            hideWarn();
            return;
        }
        State.Match m = State.matchName(st.workers, typed);
        if (m == null) { hideWarn(); return; }
        warnBox.removeAllViews();
        warnBox.setBackground(ui.round(ui.dupBg, 12));
        warnBox.setPadding(ui.dp(12), ui.dp(10), ui.dp(12), ui.dp(10));
        LinearLayout line = ui.row();
        line.addView(ui.text(m.exact ? "الاسم ده متسجل قبل كده" : "في اسم قريب منه:", 12f, ui.dupInk, true));
        LinearLayout.LayoutParams nlp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        nlp.setMarginStart(ui.dp(8));
        line.addView(ui.pill(m.item.name, ui.surface, ui.dupInk, 0), nlp);
        warnBox.addView(line);
        final State.Match match = m;
        LinearLayout acts = ui.row();
        TextView use = ui.chip("استبدال", false, new View.OnClickListener() {
            @Override public void onClick(View v) { useExistingName(match.item); }
        });
        TextView ren = ui.chip("تعديل الاسم", false, new View.OnClickListener() {
            @Override public void onClick(View v) { renameEntryConfirm("worker", match.item, workerInput.getText().toString()); }
        });
        LinearLayout.LayoutParams clp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        clp.setMarginEnd(ui.dp(6));
        acts.addView(use, clp);
        acts.addView(ren, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        LinearLayout.LayoutParams alp = ui.matchWrap();
        alp.topMargin = ui.dp(8);
        warnBox.addView(acts, alp);
        warnBox.setVisibility(View.VISIBLE);
    }

    void useExistingName(State.Item item) {
        workerInput.setText(item.name);
        workerPicked = item.name;
        hideWarn();
        renderSuggest();
        setPendingReplace(item.id, item.name);
        List<State.Row> rows = st.recordsForWorkerInBench(item.id, st.lastType, st.lastBench);
        if (rows.isEmpty()) {
            snack("مفيش تسجيل قديم للاسم ده في الميدان، لو حفظت هيتضاف تسجيل جديد.");
            tonsInput.requestFocus();
            return;
        }
        Double tons = State.parseTons(tonsInput.getText().toString());
        if (tons != null) {
            openReplaceSheet(item.name, tons.doubleValue(), new ArrayList<String>(selectedQ), rows);
            return;
        }
        tonsInput.requestFocus();
        showKeyboard(tonsInput);
    }

    void setPendingReplace(String id, String name) {
        pendingReplaceId = id;
        pendingReplaceName = name;
        renderReplaceBar();
    }

    void clearPendingReplace() {
        if (pendingReplaceId == null) return;
        pendingReplaceId = null;
        pendingReplaceName = null;
        renderReplaceBar();
    }

    void renderReplaceBar() {
        if (replaceBar == null) return;
        replaceBar.removeAllViews();
        if (pendingReplaceId == null) { replaceBar.setVisibility(View.GONE); return; }
        List<State.Row> rows = st.recordsForWorkerInBench(pendingReplaceId, st.lastType, st.lastBench);
        String bench = st.benchName(st.lastBench);
        String name = pendingReplaceName;
        String text;
        if (rows.isEmpty()) {
            text = "مفيش تسجيل لـ " + name + " في " + bench + "، لو حفظت هيتضاف تسجيل جديد.";
        } else if (rows.size() == 1) {
            text = "هيتم استبدال كمية " + name + " في " + bench + " — متسجل " + State.fmt(rows.get(0).tons) + " " + st.unit;
        } else {
            StringBuilder b = new StringBuilder();
            for (int i = 0; i < rows.size(); i++) { if (i > 0) b.append(" · "); b.append(State.fmt(rows.get(i).tons)); }
            text = "هيتم استبدال كمية " + name + " في " + bench + " — متسجل " + State.fmt(rows.size()) + " تسجيلات (" + b + ")";
        }
        TextView replaceText = ui.text(text, 11.5f, ui.ink, true);
        replaceText.setSingleLine(true);
        replaceText.setEllipsize(android.text.TextUtils.TruncateAt.END);
        replaceBar.addView(replaceText, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        TextView x = ui.pill("إلغاء الاستبدال", 0, ui.ink, ui.line);
        x.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { clearPendingReplace(); }
        });
        LinearLayout.LayoutParams xlp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        xlp.setMarginStart(ui.dp(8));
        replaceBar.addView(x, xlp);
        replaceBar.setVisibility(View.VISIBLE);
    }

    /* ================= saving an entry ================= */

    void showError(String msg) {
        if (saveError == null) return;
        saveError.setText(msg == null ? "" : msg);
        saveError.setVisibility(msg == null || msg.length() == 0 ? View.GONE : View.VISIBLE);
    }

    void addRow() {
        if (st.lastType == null || !st.hasType(st.lastType)) {
            showError("ضيف نوع خام من الإعدادات الأول.");
            return;
        }
        if (st.lastBench == null || !st.hasBench(st.lastBench)) {
            showError("مفيش ميدان عمل لسه. ضيفه من الإعدادات، وبعدين اختاره.");
            return;
        }
        String name = State.cleanText(workerInput.getText().toString(), 60);
        Double tons = State.parseTons(tonsInput.getText().toString());
        if (name.length() == 0) {
            showError("اكتب اسم العامل الأول.");
            workerInput.requestFocus();
            showKeyboard(workerInput);
            return;
        }
        if (tons == null) {
            Double raw = State.parseTonsRaw(tonsInput.getText().toString());
            showError(raw != null ? "الكمية كبيرة أوي." : "الكمية لازم تكون رقم أكبر من صفر، بالطن.");
            tonsInput.requestFocus();
            showKeyboard(tonsInput);
            return;
        }
        showError("");
        List<String> qs = new ArrayList<String>(selectedQ);
        String typedQ = State.cleanText(qualityInput.getText().toString(), 60);
        if (typedQ.length() > 0) {
            String qid = qualityIdFor(typedQ);
            if (qid != null && !qs.contains(qid)) qs.add(qid);
        }
        State.Item found = null;
        String key = State.nameKey(name);
        for (State.Item w : st.workers) if (State.nameKey(w.name).equals(key)) { found = w; break; }
        List<State.Row> existing = found == null ? new ArrayList<State.Row>()
                : st.recordsForWorkerInBench(found.id, st.lastType, st.lastBench);
        if (!existing.isEmpty()) {
            boolean pending = pendingReplaceId != null && found != null && pendingReplaceId.equals(found.id);
            if (pending && existing.size() == 1) { applyReplace(found.name, tons.doubleValue(), qs, existing); return; }
            openReplaceSheet(found.name, tons.doubleValue(), qs, existing);
            return;
        }
        appendEntry(name, tons.doubleValue(), qs);
    }

    void appendEntry(String name, double tons, List<String> qs) {
        String worker = workerIdFor(name);
        State.Row r = new State.Row();
        r.id = "r-" + Long.toString(System.currentTimeMillis(), 36) + Integer.toString((int) (Math.random() * 1000));
        r.type = st.lastType;
        r.bench = st.lastBench;
        r.worker = worker;
        r.tons = State.round2(tons);
        r.qualities = new ArrayList<String>(qs);
        r.at = System.currentTimeMillis();
        st.rows.add(r);
        touch();
        if (!save()) {
            st.rows.remove(r);
            showError("الحفظ ما تمش. جرّب تاني.");
            return;
        }
        String benchTotal = State.fmt(st.benchTotal(st.lastType, st.lastBench));
        clearEntryFields();
        snack("تم الحفظ: " + name + " · " + State.fmt(tons) + " " + st.unit + " · إجمالي الميدان " + benchTotal + " " + st.unit);
    }

    void clearEntryFields() {
        workerInput.setText("");
        tonsInput.setText("");
        qualityInput.setText("");
        workerPicked = null;
        selectedQ.clear();
        qualityOpen = false;
        qualityWrap.setVisibility(View.GONE);
        qualityToggle.setText("+ جودة جديدة");
        qualityToggle.setTextColor(ui.ink);
        qualityToggle.setBackground(ui.press(ui.round(ui.surface, 999, ui.line, 1.3f), ui.rippleColor()));
        hideWarn();
        clearPendingReplace();
        showError("");
        hideKeyboard();
        renderAll();
    }

    void touch() {
        long now = System.currentTimeMillis();
        st.updatedAt = now;
        st.touched.put(st.lastType + "|" + st.lastBench, Long.valueOf(now));
    }

    void applyReplace(String name, double tons, List<String> qs, List<State.Row> rows) {
        State.Row keep = rows.get(0);
        List<String> qualities = (qs != null && !qs.isEmpty()) ? new ArrayList<String>(qs) : new ArrayList<String>();
        if (qualities.isEmpty()) {
            for (State.Row r : rows) for (String q : st.rowQualities(r)) if (!qualities.contains(q)) qualities.add(q);
        }
        List<State.Row> drop = new ArrayList<State.Row>();
        for (int i = 1; i < rows.size(); i++) drop.add(rows.get(i));
        st.rows.removeAll(drop);
        for (State.Row r : st.rows) {
            if (r.id.equals(keep.id)) {
                r.tons = State.round2(tons);
                r.qualities = qualities;
                r.at = System.currentTimeMillis();
            }
        }
        st.updatedAt = System.currentTimeMillis();
        st.touched.put(keep.type + "|" + keep.bench, Long.valueOf(st.updatedAt));
        if (!save()) { snack("الحفظ ما تمش. جرّب تاني."); return; }
        String benchTotal = State.fmt(st.benchTotal(st.lastType, st.lastBench));
        clearEntryFields();
        snack("اتعدلت كمية " + name + " لـ " + State.fmt(tons) + " " + st.unit + " · إجمالي الميدان " + benchTotal + " " + st.unit);
    }

    abstract static class SimpleWatcher implements android.text.TextWatcher {
        public void beforeTextChanged(CharSequence s, int a, int b, int c) { }
        public void onTextChanged(CharSequence s, int a, int b, int c) { }
        public void afterTextChanged(android.text.Editable e) { after(); }
        abstract void after();
    }

    /* ================= ميادين العمل ================= */

    void renderBenches() {
        benchesScroll.removeAllViews();
        LinearLayout wrap = ui.column();
        wrap.setPadding(ui.dp(10), ui.dp(10), ui.dp(10), ui.dp(8));

        LinearLayout stampCard = ui.card();
        stampCard.setPadding(ui.dp(12), ui.dp(8), ui.dp(12), ui.dp(8));
        stampCard.addView(stampLine());
        wrap.addView(stampCard);

        if (st.rows.isEmpty()) {
            LinearLayout empty = ui.card();
            empty.setPadding(ui.dp(16), ui.dp(26), ui.dp(16), ui.dp(26));
            empty.setGravity(Gravity.CENTER);
            empty.addView(ui.icon(R.drawable.ic_ore, ui.ink2, 40));
            String emptyText = st.benches.isEmpty()
                    ? "لسه مفيش ميادين عمل. ضيفها من الإعدادات، وبعدين سجّل أول كمية."
                    : "لسه مفيش أي كمية مسجلة. افتح تاب «تسجيل الخام» وابدأ.";
            TextView t = ui.text(emptyText, 13f, ui.ink2, false);
            t.setGravity(Gravity.CENTER);
            LinearLayout.LayoutParams lp = ui.matchWrap();
            lp.topMargin = ui.dp(10);
            empty.addView(t, lp);
            wrap.addView(empty);
            benchesScroll.addView(wrap);
            return;
        }

        for (State.Item type : st.types) {
            if (st.rowsForType(type.id).isEmpty()) continue;
            LinearLayout card = ui.card();
            /* when the type has a single bench its total and that bench's total are the same number,
               so the two rows are folded into one: type and bench name, worker count, total, sort marker. */
            List<State.Item> typeBenches = new ArrayList<State.Item>();
            for (State.Item bench : st.benches) if (!st.rowsOf(type.id, bench.id).isEmpty()) typeBenches.add(bench);
            final boolean single = typeBenches.size() == 1;

            LinearLayout top = ui.row();
            LinearLayout nameBox = ui.row();
            nameBox.setGravity(Gravity.CENTER_VERTICAL);
            TextView typeName = ui.text(type.name, 15f, ui.figures, true);
            typeName.setGravity(Gravity.START);
            typeName.setSingleLine(true);
            typeName.setEllipsize(android.text.TextUtils.TruncateAt.END);
            if (single) {
                nameBox.addView(typeName, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
                TextView dot = ui.text("·", 13f, ui.ink2, false);
                LinearLayout.LayoutParams dotLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                dotLp.setMarginStart(ui.dp(5)); dotLp.setMarginEnd(ui.dp(5));
                nameBox.addView(dot, dotLp);
                TextView benchOnly = ui.text(typeBenches.get(0).name, 13.5f, ui.ink2, true);
                benchOnly.setSingleLine(true);
                benchOnly.setEllipsize(android.text.TextUtils.TruncateAt.END);
                nameBox.addView(benchOnly, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            } else {
                nameBox.addView(typeName, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            }
            top.addView(nameBox, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            card.addView(top);
            /* The chips get their own strip under the name, in one geometry and with one gap, so they read
               as a single band instead of three treatments, they never squeeze the name away, and they
               wrap instead of colliding when the system font is large. */
            /* Two groups on one strip. The count and the tonnage read together on the right, and the sort
               chip stands on its own at the far left behind a clear gap, so it is never read as a third
               figure. The pair keeps its own wrapping inside its half, so a large system font pushes those
               two onto a second line instead of ever running into the sort chip. */
            /* The strip answers one question first: how much. The total is the loudest thing in it, the
               worker count sits beside it in the quiet grey, and the sort control stands on the far left,
               so the row has a clear order instead of three chips of equal weight. */
            LinearLayout chipStrip = ui.row();
            chipStrip.setGravity(Gravity.CENTER_VERTICAL);
            TextView total = ui.amount(State.fmt(st.typeTotal(type.id)), st.unit, 20f, 12f, ui.accent, ui.quiet);
            total.setSingleLine(true);
            chipStrip.addView(total, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
            if (single) {
                List<State.Row> only = st.rowsOf(type.id, typeBenches.get(0).id);
                TextView count = ui.text(State.fmt(only.size()) + " عامل", 11f, ui.quiet, false);
                count.setSingleLine(true);
                LinearLayout.LayoutParams clp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                clp.setMarginStart(ui.dp(12));
                chipStrip.addView(count, clp);
            }
            chipStrip.addView(new View(this), new LinearLayout.LayoutParams(0, 1, 1f));
            final TextView sort = headChip(State.SORT_LABEL[sortIndex()], 0, ui.line);
            sort.setTextSize(android.util.TypedValue.COMPLEX_UNIT_SP, 11f);
            sort.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) { cycleSort(); }
            });
            LinearLayout.LayoutParams sortLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            sortLp.setMarginStart(ui.dp(12));
            chipStrip.addView(sort, sortLp);
            LinearLayout.LayoutParams chipsLp = ui.matchWrap();
            chipsLp.topMargin = ui.dp(8);
            chipsLp.bottomMargin = ui.dp(10);
            card.addView(chipStrip, chipsLp);

            for (State.Item bench : st.benches) {
                List<State.Row> list = st.rowsOf(type.id, bench.id);
                if (list.isEmpty()) continue;
                if (!single) {
                LinearLayout head = ui.row();
                head.setPadding(0, ui.dp(10), 0, ui.dp(4));
                TextView benchName = ui.text(bench.name, 13.5f, ui.ink, true);
                benchName.setGravity(Gravity.START);
                benchName.setSingleLine(true);
                benchName.setEllipsize(android.text.TextUtils.TruncateAt.END);
                head.addView(benchName, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
                TextView bt = headChipAmount(State.sumTons(list), st.unit);
                LinearLayout.LayoutParams btl = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                btl.setMarginStart(ui.dp(8));
                head.addView(bt, btl);
                TextView countChip = headChip(State.fmt(list.size()) + " عامل", ui.surf2, 0);
                LinearLayout.LayoutParams clp2 = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                clp2.setMarginStart(ui.dp(8));
                head.addView(countChip, clp2);
                card.addView(head);
                }
                View divider = new View(this);
                divider.setBackgroundColor(ui.line);
                card.addView(divider, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 1));

                for (List<State.Row> g : st.dupGroups(list)) {
                    final List<State.Row> group = g;
                    LinearLayout dup = ui.row();
                    dup.setBackground(ui.round(ui.dupBg, 10));
                    dup.setPadding(ui.dp(10), ui.dp(8), ui.dp(10), ui.dp(8));
                    List<State.Row> newest = st.sortRowsFor(group, "newest");
                    StringBuilder b = new StringBuilder();
                    for (int i = 0; i < newest.size(); i++) { if (i > 0) b.append(" · "); b.append(State.fmt(newest.get(i).tons)); }
                    dup.addView(ui.text(st.workerName(newest.get(0).worker) + " متسجل " + State.fmt(newest.size()) + " مرات: " + b,
                            11.5f, ui.dupInk, false), new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
                    TextView mrg = ui.pill("دمج", 0, ui.dupInk, ui.dupInk);
                    mrg.setOnClickListener(new View.OnClickListener() {
                        @Override public void onClick(View v) { mergeConfirm(group); }
                    });
                    LinearLayout.LayoutParams mlp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                    mlp.setMarginStart(ui.dp(8));
                    dup.addView(mrg, mlp);
                    LinearLayout.LayoutParams dlp = ui.matchWrap();
                    dlp.topMargin = ui.dp(8);
                    card.addView(dup, dlp);
                }

                boolean firstRow = true;
                for (final State.Row r : st.sortRowsFor(list, st.workerSort)) {
                    if (!firstRow) {
                        View line = new View(this);
                        line.setBackgroundColor(ui.line);
                        card.addView(line, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ui.dp(1)));
                    }
                    firstRow = false;
                    card.addView(rowView(r), ui.matchWrap());
                }
            }
            wrap.addView(card);
        }
        benchesScroll.addView(wrap);
    }

    /** One chip in a card header. Every chip in a header shares this geometry, so the row reads as one
     *  band: same height, same radius, same padding, same type size and weight. A filled chip is a
     *  readout and an outlined one is the sort control he can tap; that is the only difference. */
    TextView headChip(CharSequence text, int fill, int stroke) {
        TextView t = ui.text("", 12.5f, ui.ink2, true);
        t.setText(text);
        t.setGravity(Gravity.CENTER);
        t.setSingleLine(true);
        t.setPadding(ui.dp(11), ui.dp(6), ui.dp(11), ui.dp(6));
        if (stroke != 0) t.setBackground(ui.press(ui.round(Color.TRANSPARENT, 999, stroke, 1.2f), ui.rippleColor()));
        else t.setBackground(ui.round(fill, 999));
        return t;
    }

    /** The tonnage readout: the number keeps the accent, the unit sits quieter beside it, and the pair
     *  lives in the same chip shape as its neighbours instead of floating as bare text. */
    TextView headChipAmount(double tons, String unit) {
        String num = State.fmt(tons);
        String full = num + "\u2009" + unit;
        android.text.SpannableString sp = new android.text.SpannableString(full);
        sp.setSpan(new android.text.style.ForegroundColorSpan(ui.figures), 0, num.length(), android.text.Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        sp.setSpan(new android.text.style.RelativeSizeSpan(0.82f), num.length(), full.length(), android.text.Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        sp.setSpan(new android.text.style.ForegroundColorSpan(ui.ink2), num.length(), full.length(), android.text.Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        return headChip(sp, ui.surf2, 0);
    }

    /** The tonnage column: wide enough for the widest value at this font scale, so every number in every
     *  row lands on the same edge and none of them is ever ellipsized. */
    int amountColumnWidth() {
        android.graphics.Paint p = ui.text("", 16.5f, ui.ink, true).getPaint();
        int digits = (int) Math.ceil(p.measureText("٠٠٠٠"));
        int unit = (int) Math.ceil(p.measureText(st.unit) * 0.66f);
        return Math.max(ui.dp(86), digits + unit + ui.dp(12));
    }

    View rowView(final State.Row r) {
        /* One record on the card's own surface: no pill inside a pill. The rows are separated by a hairline
           the caller draws, and the only filled thing in a row is the tonnage, so it reads as the one control
           here. If the value and the glyph would leave the name too little room at this font scale, the value
           row drops under the name instead of squeezing it into a sliver. */
        LinearLayout outer = ui.column();
        outer.setPadding(0, ui.dp(12), 0, ui.dp(12));

        LinearLayout info = ui.column();
        info.setGravity(Gravity.CENTER_VERTICAL);
        TextView who = ui.text(st.workerName(r.worker), 14f, ui.ink, true);
        who.setMaxLines(2);
        who.setEllipsize(android.text.TextUtils.TruncateAt.END);
        info.addView(who);
        String q = st.qualityText(r);
        if (q.length() > 0) {
            /* The tag is plain quiet text under the name: a pill inside a pill was one container too many. */
            LinearLayout.LayoutParams qlp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            qlp.topMargin = ui.dp(3);
            TextView qv = ui.text(q, 10.5f, ui.quiet, false);
            /* The tag sizes to its text on both axes: it may run to more than one line, and the pill
               background grows with it, so the text is always inside its own background. It sits under
               the name, never beside it, so a large system font can never squeeze the name. */
            qv.setSingleLine(false);
            qv.setMaxLines(3);
            qv.setMaxWidth(ui.dp(200));
            qv.setEllipsize(android.text.TextUtils.TruncateAt.END);
            info.addView(qv, qlp);
        }

        /* The tonnage is the edit affordance: the value first, a control second. Tapping the number opens
           it for editing, and the pill keeps the press feedback so the tap is felt. It wears the app's
           neutral surface like every other chip, and the digits take the app colour itself rather than the
           tonnage fallback, which drops to plain ink when the accent swatch is red. */
        TextView qty = rowPill(amountSpan(State.fmt(r.tons), st.unit, ui.accent, ui.quiet), ui.raised, 0, true);
        qty.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { editRow(r); }
        });

        /* A hairline inside the container, so delete reads as a separate action without leaving the pill. */
        View hair = new View(this);
        hair.setBackgroundColor(ui.line);

        /* The trash hugs the left edge of the row, the same 11dp in as the name is on the right: a plain
           ImageView of the glyph, not a text view with a compound drawable, which drew the glyph at the
           start edge of its box and left a wide empty gutter on the outside. */
        final FrameLayout del = new FrameLayout(this);
        del.setBackground(ui.press(ui.round(Color.TRANSPARENT, 999), ui.rippleColor()));
        del.addView(ui.icon(R.drawable.ic_trash, ui.quiet, 21),
                new FrameLayout.LayoutParams(ui.dp(21), ui.dp(21), Gravity.CENTER));
        del.setContentDescription("حذف");
        del.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { confirmDeleteRow(r); }
        });

        LinearLayout pills = ui.row();
        pills.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout.LayoutParams plp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        plp.setMarginEnd(ui.dp(9));
        pills.addView(qty, plp);
        LinearLayout.LayoutParams hlp = new LinearLayout.LayoutParams(ui.dp(1), ui.dp(23));
        hlp.setMarginEnd(ui.dp(9));
        pills.addView(hair, hlp);
        pills.addView(del, new LinearLayout.LayoutParams(ui.dp(21), ui.dp(44)));
        /* The glyph is 21dp wide but the tap target stays 44dp: the empty space between it and the divider
           belongs to delete, so the icon can sit where it looks right without shrinking the target. */
        pills.addOnLayoutChangeListener(new View.OnLayoutChangeListener() {
            @Override public void onLayoutChange(View v, int l, int t, int rr, int b, int ol, int ot, int orr, int ob) {
                int right = Math.min(v.getWidth(), del.getRight() + ui.dp(23));
                v.setTouchDelegate(new android.view.TouchDelegate(
                        new android.graphics.Rect(del.getLeft(), del.getTop(), right, del.getBottom()), del));
            }
        });

        /* How much room the value row leaves the name, measured at the size it will actually be drawn. */
        int zero = View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED);
        pills.measure(zero, zero);
        int avail = getResources().getDisplayMetrics().widthPixels - 2 * ui.dp(10) - 2 * ui.dp(11);
        if (avail - pills.getMeasuredWidth() < ui.dp(110)) {
            outer.addView(info, ui.matchWrap());
            LinearLayout.LayoutParams slp = ui.matchWrap();
            slp.topMargin = ui.dp(8);
            outer.addView(pills, slp);
            return outer;
        }
        outer.setOrientation(LinearLayout.HORIZONTAL);
        outer.setGravity(Gravity.CENTER_VERTICAL);
        outer.addView(info, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        outer.addView(pills, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        return outer;
    }

    /** One pill in a record row: the value and both actions share this geometry, so the row is a family.
     *  Colour is what differs between them, never shape. */
    TextView rowPill(CharSequence text, int stroke, boolean tappable) {
        return rowPill(text, Color.TRANSPARENT, stroke, tappable);
    }

    /** The same pill geometry with a fill instead of an outline: the tonnage sits in the app's own
     *  neutral surface, the way every other chip in the app does, so it reads as one of them. */
    TextView rowPill(CharSequence text, int fill, int stroke, boolean tappable) {
        TextView t = ui.text("", 17.5f, ui.ink, true);
        t.setText(text);
        t.setGravity(Gravity.CENTER);
        t.setSingleLine(true);
        t.setPadding(ui.dp(12), ui.dp(8), ui.dp(12), ui.dp(8));
        t.setMinimumHeight(ui.dp(44));
        android.graphics.drawable.Drawable bg = ui.round(fill, 999, stroke, stroke == 0 ? 0 : 1.2f);
        t.setBackground(tappable ? ui.press(bg, ui.rippleColor()) : bg);
        return t;
    }

    /** A figure with its unit as a quieter suffix on the same baseline, one ordinary space apart. */
    CharSequence amountSpan(String number, String unit, int numColor, int unitColor) {
        String full = number + " " + unit;
        android.text.SpannableString sp = new android.text.SpannableString(full);
        sp.setSpan(new android.text.style.ForegroundColorSpan(numColor), 0, number.length(), android.text.Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        sp.setSpan(new android.text.style.RelativeSizeSpan(0.63f), number.length(), full.length(), android.text.Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        sp.setSpan(new android.text.style.ForegroundColorSpan(unitColor), number.length(), full.length(), android.text.Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        return sp;
    }

    int sortIndex() {
        for (int i = 0; i < State.SORTS.length; i++) if (State.SORTS[i].equals(st.workerSort)) return i;
        return 0;
    }

    void cycleSort() {
        int next = (sortIndex() + 1) % State.SORTS.length;
        st.workerSort = State.SORTS[next];
        if (!save()) { snack("الترتيب ما اتحفظش. جرّب تاني."); return; }
        renderBenches();
    }

    /* ================= الإجماليات ================= */

    void renderTotals() {
        totalsScroll.removeAllViews();
        LinearLayout wrap = ui.column();
        wrap.setPadding(ui.dp(10), ui.dp(10), ui.dp(10), ui.dp(8));

        LinearLayout stampCard = ui.card();
        stampCard.setPadding(ui.dp(12), ui.dp(8), ui.dp(12), ui.dp(8));
        stampCard.addView(stampLine());
        wrap.addView(stampCard);

        /* each ore type as a pair of tiles: the type on cream, its total on the dark surface.
           Nothing else on this tab, as he asked: no hero, no stat tiles, no per-bench breakdown. */
        for (State.Item t : st.types) {
            double v = st.typeTotal(t.id);
            if (v <= 0) continue;
            wrap.addView(typeTiles(t.name, v));
        }
        List<State.Row> orphans = new ArrayList<State.Row>();
        for (State.Row r : st.rows) if (!st.hasType(r.type)) orphans.add(r);
        if (!orphans.isEmpty()) wrap.addView(typeTiles("بدون نوع", State.sumTons(orphans)));

        if (wrap.getChildCount() == 1) {
            LinearLayout empty = ui.card();
            empty.setPadding(ui.dp(16), ui.dp(26), ui.dp(16), ui.dp(26));
            empty.setGravity(Gravity.CENTER);
            TextView t = ui.text("لسه مفيش أرقام. الإجماليات بتتحسب من التسجيلات نفسها.", 13f, ui.ink2, false);
            t.setGravity(Gravity.CENTER);
            empty.addView(t);
            wrap.addView(empty);
        }

        totalsScroll.addView(wrap);
    }

    /** The tab's one update line. The stamp already carries its own label. */
    TextView stampLine() {
        return ui.text(State.fmtStamp(st.updatedAt), 10.5f, ui.ink2, false);
    }

    double benchTons(String benchId) {
        double v = 0;
        for (State.Row r : st.rows) if (benchId.equals(r.bench)) v += r.tons;
        return v;
    }

    LinearLayout statTile(String label, String value) {
        LinearLayout t = ui.column();
        t.setGravity(Gravity.CENTER);
        t.setPadding(ui.dp(6), ui.dp(10), ui.dp(6), ui.dp(10));
        t.setBackground(ui.cardBg());
        t.addView(ui.text(value, 18f, ui.ink, true));
        TextView l = ui.text(label, 10.5f, ui.ink2, false);
        LinearLayout.LayoutParams lp = ui.matchWrap();
        lp.topMargin = ui.dp(1);
        t.addView(l, lp);
        return t;
    }

    /** One ore type as a pair of tiles: the type on cream, its total on the dark surface. */
    LinearLayout typeTiles(String typeName, double tons) {
        LinearLayout card = ui.card();
        card.setPadding(ui.dp(8), ui.dp(8), ui.dp(8), ui.dp(8));
        LinearLayout row = ui.row();

        // sizes read off his reference: both labels the same, both values the same, values clearly larger
        LinearLayout creamTile = ui.column();
        creamTile.setBackground(ui.round(ui.tileBg, 12));
        creamTile.setPadding(ui.dp(12), ui.dp(18), ui.dp(12), ui.dp(18));
        creamTile.addView(ui.text("نوع الخام", 12.5f, ui.tileLabel, true));
        TextView name = ui.text(typeName, 16.5f, ui.tileInk, true);
        name.setSingleLine(true);
        name.setEllipsize(android.text.TextUtils.TruncateAt.END);
        LinearLayout.LayoutParams nlp = ui.matchWrap();
        nlp.topMargin = ui.dp(4);
        creamTile.addView(name, nlp);

        LinearLayout darkTile = ui.column();
        darkTile.setBackground(ui.round(ui.surf2, 12));
        darkTile.setPadding(ui.dp(12), ui.dp(18), ui.dp(12), ui.dp(18));
        darkTile.addView(ui.text("إجمالي التقدير", 12.5f, ui.ink2, true));
        LinearLayout.LayoutParams vlp = ui.matchWrap();
        vlp.topMargin = ui.dp(4);
        /* The figure he gets asked about, so it is the loudest thing in the card: a step up from the
           old 16.5sp and in the app's red. It may drop its unit to a second line at a large system
           font rather than ever being clipped. */
        TextView total = ui.amount(State.fmt(tons), st.unit, 21f, 11.5f, ui.danger, ui.ink2);
        total.setSingleLine(false);
        total.setMaxLines(2);
        darkTile.addView(total, vlp);

        LinearLayout.LayoutParams a = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f);
        a.setMarginEnd(ui.dp(4));
        LinearLayout.LayoutParams b = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f);
        b.setMarginStart(ui.dp(4));
        row.addView(creamTile, a);
        row.addView(darkTile, b);
        card.addView(row);
        return card;
    }

    /** A name, its weight, and a bar for its share of the whole. */
    LinearLayout shareLine(String name, double tons, double grand, boolean compact) {
        LinearLayout box = ui.column();
        LinearLayout.LayoutParams boxLp = ui.matchWrap();
        boxLp.topMargin = ui.dp(compact ? 6 : 9);
        box.setLayoutParams(boxLp);

        LinearLayout row = ui.row();
        TextView nm = ui.text(name, compact ? 12.5f : 13f, ui.ink, !compact);
        nm.setGravity(Gravity.START);
        nm.setSingleLine(true);
        nm.setEllipsize(android.text.TextUtils.TruncateAt.END);
        row.addView(nm, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        LinearLayout.LayoutParams vlp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        vlp.setMarginStart(ui.dp(8));
        row.addView(ui.amount(State.fmt(tons), st.unit, compact ? 13f : 14f, 9f, ui.ink, ui.ink2), vlp);
        box.addView(row);

        int share = grand <= 0 ? 0 : (int) Math.round(tons * 1000 / grand);
        if (share < 0) share = 0;
        if (share > 1000) share = 1000;
        LinearLayout track = ui.row();
        track.setBackground(ui.round(ui.surf2, 3));
        LinearLayout.LayoutParams trackLp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ui.dp(5));
        trackLp.topMargin = ui.dp(4);
        box.addView(track, trackLp);
        if (share > 0) {
            View fill = new View(this);
            fill.setBackground(ui.round(ui.ink2, 3));
            track.addView(fill, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, share));
            if (share < 1000) track.addView(new View(this), new LinearLayout.LayoutParams(0, 1, 1000 - share));
        }
        return box;
    }

    /* ================= sheets ================= */

    void openBenchMenu() {
        final Ui.Sheet sh = ui.new Sheet("ميدان العمل");
        benchMenuSheet = sh;
        final LinearLayout host = ui.column();
        sh.add(host, ui.matchWrap());
        benchMenuHost = host;
        fillBenchMenu(sh, host);

        sh.section("إضافة ميدان جديد");
        sh.dim("لو سيبت الاسم فاضي، هيبقى «ميدان " + State.fmt(st.benches.size() + 1) + "».");
        final EditText add = new EditText(this);
        styleInput(add, "اسم الميدان", InputType.TYPE_CLASS_TEXT);
        addFieldWithButton(sh.body, add, "إضافة ميدان", R.drawable.ic_plus, new View.OnClickListener() {
            @Override public void onClick(View v) {
                String typed = State.cleanText(add.getText().toString(), 60);
                String name = typed.length() == 0 ? nextBenchName() : typed;
                for (State.Item x : st.benches) {
                    if (x.name.equals(name)) { snack("الاسم ده موجود بالفعل."); return; }
                }
                String id = "b-new-" + Long.toString(System.currentTimeMillis(), 36);
                st.benches.add(new State.Item(id, name));
                st.lastBench = id;
                if (!save()) { st.benches.remove(st.benches.size() - 1); snack("الحفظ ما تمش."); return; }
                hideKeyboard();
                sh.dismiss();
                renderAll();
                snack("اتضاف: " + name + " · واتختار للتسجيل");
            }
        });

        sh.button("إلغاء", 0, 1, new View.OnClickListener() {
            @Override public void onClick(View v) { hideKeyboard(); sh.dismiss(); }
        });
        sh.show();
    }

    /** The bench list inside the picker, refilled in place so adding or deleting keeps the picker open. */
    void fillBenchMenu(final Ui.Sheet sh, final LinearLayout host) {
        host.removeAllViews();
        if (st.benches.isEmpty()) {
            TextView empty = ui.text("مفيش ميادين لسه. ضيف أول ميدان من تحت.", 12.5f, ui.ink2, false);
            LinearLayout.LayoutParams elp = ui.matchWrap();
            elp.topMargin = ui.dp(6);
            host.addView(empty, elp);
        }
        for (final State.Item b : st.benches) {
            boolean on = b.id.equals(st.lastBench);
            LinearLayout row = ui.row();
            row.setPadding(ui.dp(4), ui.dp(10), ui.dp(4), ui.dp(10));
            row.setBackground(ui.press(ui.round(Color.TRANSPARENT, 10), ui.rippleColor()));
            TextView label = ui.text(b.name, 14.5f, ui.ink, on);
            label.setSingleLine(true);
            label.setEllipsize(android.text.TextUtils.TruncateAt.END);
            row.addView(label, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            if (on) {
                LinearLayout.LayoutParams clp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                clp.setMarginEnd(ui.dp(6));
                row.addView(ui.icon(R.drawable.ic_check, ui.ink, 19), clp);
            }
            row.addView(ui.iconButton(R.drawable.ic_edit, ui.ink2, new View.OnClickListener() {
                @Override public void onClick(View v) { renameItemSheet("bench", b); }
            }));
            row.addView(ui.iconButton(R.drawable.ic_trash, ui.ink2, new View.OnClickListener() {
                @Override public void onClick(View v) { confirmDeleteItem("bench", b); }
            }));
            row.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) {
                    st.lastBench = b.id;
                    save();
                    sh.dismiss();
                    renderAll();
                }
            });
            host.addView(row, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
            View divider = new View(this);
            divider.setBackgroundColor(ui.line);
            host.addView(divider, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 1));
        }
    }

    /** «ميدان N» for the first N not already used, so a blank name never clashes. */
    String nextBenchName() {
        for (int n = 1; n <= 999; n++) {
            String cand = "ميدان " + n;
            boolean taken = false;
            for (State.Item b : st.benches) if (b.name.equals(cand)) { taken = true; break; }
            if (!taken) return cand;
        }
        return "ميدان " + System.currentTimeMillis();
    }

    /** Rename, delete and add for quality values, straight from the entry form. */
    void openQualityMenu() {
        final Ui.Sheet sh = ui.new Sheet("قيم الجودة");
        qualityMenuSheet = sh;
        final LinearLayout host = ui.column();
        sh.add(host, ui.matchWrap());
        qualityMenuHost = host;
        fillQualityMenu(sh, host);

        sh.section("إضافة جودة جديدة");
        final EditText add = new EditText(this);
        styleInput(add, "اسم الجودة", InputType.TYPE_CLASS_TEXT);
        addFieldWithButton(sh.body, add, "إضافة جودة", R.drawable.ic_plus, new View.OnClickListener() {
            @Override public void onClick(View v) {
                String name = State.cleanText(add.getText().toString(), 60);
                if (name.length() == 0) { snack("اكتب اسم الجودة."); return; }
                for (State.Item x : st.qualities) {
                    if (x.name.equals(name)) { snack("الاسم ده موجود بالفعل."); return; }
                }
                String id = "q-new-" + Long.toString(System.currentTimeMillis(), 36);
                st.qualities.add(new State.Item(id, name));
                selectedQ.add(id);
                if (!save()) { st.qualities.remove(st.qualities.size() - 1); selectedQ.remove(id); snack("الحفظ ما تمش."); return; }
                hideKeyboard();
                renderAll();
                fillQualityMenu(sh, host);
                snack("اتضاف: " + name);
            }
        });
        sh.button("إلغاء", 0, 1, new View.OnClickListener() {
            @Override public void onClick(View v) { hideKeyboard(); sh.dismiss(); }
        });
        sh.show();
    }

    /** The quality list inside the manager, refilled in place so an edit keeps the sheet open. */
    void fillQualityMenu(final Ui.Sheet sh, final LinearLayout host) {
        host.removeAllViews();
        if (st.qualities.isEmpty()) {
            TextView empty = ui.text("مفيش قيم جودة لسه. ضيف واحدة من تحت.", 12.5f, ui.ink2, false);
            LinearLayout.LayoutParams elp = ui.matchWrap();
            elp.topMargin = ui.dp(6);
            host.addView(empty, elp);
        }
        for (final State.Item q : st.qualities) {
            boolean on = selectedQ.contains(q.id);
            LinearLayout row = ui.row();
            row.setPadding(ui.dp(4), ui.dp(10), ui.dp(4), ui.dp(10));
            row.setBackground(ui.press(ui.round(Color.TRANSPARENT, 10), ui.rippleColor()));
            TextView label = ui.text(q.name, 14.5f, ui.ink, on);
            label.setSingleLine(true);
            label.setEllipsize(android.text.TextUtils.TruncateAt.END);
            row.addView(label, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            if (on) {
                LinearLayout.LayoutParams clp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                clp.setMarginEnd(ui.dp(6));
                row.addView(ui.icon(R.drawable.ic_check, ui.ink, 19), clp);
            }
            row.addView(ui.iconButton(R.drawable.ic_edit, ui.ink2, new View.OnClickListener() {
                @Override public void onClick(View v) { renameItemSheet("quality", q); }
            }));
            row.addView(ui.iconButton(R.drawable.ic_trash, ui.ink2, new View.OnClickListener() {
                @Override public void onClick(View v) { confirmDeleteItem("quality", q); }
            }));
            row.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) {
                    if (selectedQ.contains(q.id)) selectedQ.remove(q.id); else selectedQ.add(q.id);
                    renderQualityChips();
                    fillQualityMenu(sh, host);
                }
            });
            host.addView(row, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
            View divider = new View(this);
            divider.setBackgroundColor(ui.line);
            host.addView(divider, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 1));
        }
    }

    void openReplaceSheet(final String name, final double tons, final List<String> qs, final List<State.Row> rows) {
        final Ui.Sheet sh = ui.new Sheet("استبدال الكمية");
        final String bench = st.benchName(st.lastBench);
        final boolean one = rows.size() == 1;
        if (one) {
            sh.copy("هتتغير كمية " + name + " في " + bench + " من " + State.fmt(rows.get(0).tons) + " " + st.unit
                    + " لـ " + State.fmt(tons) + " " + st.unit + ".");
            sh.dim("مفيش تسجيل جديد هيتضاف.");
            sh.button("استبدال الكمية", 0, 0, new View.OnClickListener() {
                @Override public void onClick(View v) {
                    sh.dismiss();
                    applyReplace(name, tons, qs, rows);
                }
            });
        } else {
            StringBuilder b = new StringBuilder();
            for (int i = 0; i < rows.size(); i++) { if (i > 0) b.append(" · "); b.append(State.fmt(rows.get(i).tons) + " " + st.unit); }
            sh.copy(name + " متسجل في " + bench + " " + State.fmt(rows.size()) + " مرات: " + b + ".");
            sh.copy("الكمية الجديدة " + State.fmt(tons) + " " + st.unit + ". «استبدال ودمج» بيخليهم تسجيل واحد بالكمية دي.");
            sh.button("استبدال ودمج في تسجيل واحد", 0, 0, new View.OnClickListener() {
                @Override public void onClick(View v) {
                    sh.dismiss();
                    applyReplace(name, tons, qs, rows);
                }
            });
        }
        sh.button("أضف تسجيل جديد بدل كده", 0, 1, new View.OnClickListener() {
            @Override public void onClick(View v) {
                sh.dismiss();
                appendEntry(name, tons, qs);
            }
        });
        sh.button("إلغاء", 0, 1, new View.OnClickListener() {
            @Override public void onClick(View v) {
                clearPendingReplace();
                sh.dismiss();
            }
        });
        sh.show();
    }


    /** Near-name warning inside the edit sheet, same shape as the one on the entry form. */
    void refreshEditWarn(final LinearLayout box, final EditText input, final State.Row row) {
        box.removeAllViews();
        String typed = State.cleanText(input.getText().toString(), 60);
        State.Match m = typed.length() == 0 ? null : State.matchName(st.workers, typed, row.worker);
        if (m == null) { box.setVisibility(View.GONE); return; }
        box.setBackground(ui.round(ui.dupBg, 12));
        box.setPadding(ui.dp(12), ui.dp(10), ui.dp(12), ui.dp(10));
        LinearLayout line = ui.row();
        line.addView(ui.text(m.exact ? "الاسم ده متسجل قبل كده" : "في اسم قريب منه:", 12f, ui.dupInk, true));
        LinearLayout.LayoutParams nlp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        nlp.setMarginStart(ui.dp(8));
        line.addView(ui.pill(m.item.name, ui.surface, ui.dupInk, 0), nlp);
        box.addView(line);
        final State.Match match = m;
        LinearLayout acts = ui.row();
        TextView use = ui.chip("استبدال", false, new View.OnClickListener() {
            @Override public void onClick(View v) {
                input.setText(match.item.name);
                box.setVisibility(View.GONE);
            }
        });
        TextView ren = ui.chip("تعديل الاسم", false, new View.OnClickListener() {
            @Override public void onClick(View v) {
                renameEntryConfirm("worker", match.item, input.getText().toString());
            }
        });
        LinearLayout.LayoutParams clp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        clp.setMarginEnd(ui.dp(6));
        acts.addView(use, clp);
        acts.addView(ren, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        LinearLayout.LayoutParams alp = ui.matchWrap();
        alp.topMargin = ui.dp(8);
        box.addView(acts, alp);
        box.setVisibility(View.VISIBLE);
    }

    void editRow(final State.Row row) {
        final Ui.Sheet sh = ui.new Sheet("تعديل التسجيل");
        sh.section("العامل");
        final EditText nameIn = new EditText(this);
        styleInput(nameIn, "", InputType.TYPE_CLASS_TEXT);
        nameIn.setText(st.workerName(row.worker));
        LinearLayout nameField = fieldRow(nameIn, 0, null);
        nameField.setBackground(ui.round(ui.surface, 13, ui.line, 1.4f));
        sh.add(nameField, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ui.dp(47)));

        final LinearLayout ewWarn = ui.column();
        ewWarn.setVisibility(View.GONE);
        sh.add(ewWarn, ui.matchWrap());
        nameIn.addTextChangedListener(new SimpleWatcher() {
            @Override void after() { refreshEditWarn(ewWarn, nameIn, row); }
        });

        sh.section("الكمية (" + st.unit + ")");
        final EditText tonsIn = new EditText(this);
        styleInput(tonsIn, "", InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_DECIMAL);
        tonsIn.setText(State.fmt(row.tons));
        sh.add(fieldRow(tonsIn, 0, st.unit), new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ui.dp(47)));

        sh.section("الجودة");
        final LinkedHashSet<String> picked = new LinkedHashSet<String>(st.rowQualities(row));
        final Ui.Flow chips = new Ui.Flow(this, ui.dp(6), true);
        sh.add(chips, ui.matchWrap());
        for (final State.Item q : st.qualities) {
            final TextView c = ui.chip(q.name, picked.contains(q.id), null);
            c.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) {
                    if (picked.contains(q.id)) picked.remove(q.id); else picked.add(q.id);
                    boolean onNow = picked.contains(q.id);
                    c.setTextColor(ui.ink);
                    c.setTypeface(null, onNow ? android.graphics.Typeface.BOLD : android.graphics.Typeface.NORMAL);
                    c.setBackground(ui.press(ui.round(onNow ? ui.soft : ui.surface, 999, onNow ? ui.accent : ui.line, 1.3f), ui.rippleColor()));
                }
            });
            chips.addView(c, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        }
        final EditText newQ = new EditText(this);
        styleInput(newQ, "أو اكتب جودة جديدة", InputType.TYPE_CLASS_TEXT);
        LinearLayout.LayoutParams nqlp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ui.dp(47));
        nqlp.topMargin = ui.dp(6);
        sh.add(fieldRow(newQ, 0, null), nqlp);
        sh.dim("الميدان: " + st.benchName(row.bench) + " · " + st.typeName(row.type));

        final TextView err = ui.text("", 12f, ui.danger, false);
        err.setVisibility(View.GONE);
        sh.add(err);

        sh.button("حفظ التعديل", R.drawable.ic_check, 0, new View.OnClickListener() {
            @Override public void onClick(View v) {
                String name = State.cleanText(nameIn.getText().toString(), 60);
                Double tons = State.parseTons(tonsIn.getText().toString());
                if (name.length() == 0) { err.setText("اكتب اسم العامل."); err.setVisibility(View.VISIBLE); return; }
                if (tons == null) { err.setText("الكمية لازم رقم أكبر من صفر."); err.setVisibility(View.VISIBLE); return; }
                List<String> qs = new ArrayList<String>(picked);
                String typed = State.cleanText(newQ.getText().toString(), 60);
                if (typed.length() > 0) {
                    String qid = qualityIdFor(typed);
                    if (qid != null && !qs.contains(qid)) qs.add(qid);
                }
                String worker = workerIdFor(name);
                for (State.Row r : st.rows) {
                    if (r.id.equals(row.id)) {
                        r.worker = worker;
                        r.tons = tons.doubleValue();
                        r.qualities = qs;
                        r.at = System.currentTimeMillis();
                    }
                }
                st.updatedAt = System.currentTimeMillis();
                st.touched.put(row.type + "|" + row.bench, Long.valueOf(st.updatedAt));
                if (!save()) { err.setText("الحفظ ما تمش. جرّب تاني."); err.setVisibility(View.VISIBLE); return; }
                hideKeyboard();
                sh.dismiss();
                snack("اتعدل التسجيل.");
            }
        });
        sh.button("حذف التسجيل", R.drawable.ic_trash, 3, new View.OnClickListener() {
            @Override public void onClick(View v) { sh.dismiss(); confirmDeleteRow(row); }
        });
        sh.button("إلغاء", 0, 1, new View.OnClickListener() {
            @Override public void onClick(View v) { hideKeyboard(); sh.dismiss(); }
        });
        sh.show();
        nameIn.requestFocus();
        showKeyboard(nameIn);
    }

    void confirmDeleteRow(final State.Row row) {
        final Ui.Sheet sh = ui.new Sheet("حذف التسجيل");
        String q = st.qualityText(row);
        sh.copy("هيتحذف نهائي: " + st.workerName(row.worker) + " · " + State.fmt(row.tons) + " " + st.unit + " من "
                + st.benchName(row.bench) + " (" + st.typeName(row.type) + ")" + (q.length() > 0 ? " · " + q : "") + ".");
        sh.dim("الكمية دي هتتشال من إجمالي الميدان ومن الإجماليات ومن ملف الإكسل.");
        sh.button("حذف " + st.workerName(row.worker) + " · " + State.fmt(row.tons) + " " + st.unit, R.drawable.ic_trash, 2, new View.OnClickListener() {
            @Override public void onClick(View v) {
                List<State.Row> keep = new ArrayList<State.Row>();
                for (State.Row r : st.rows) if (!r.id.equals(row.id)) keep.add(r);
                st.rows = keep;
                st.updatedAt = System.currentTimeMillis();
                st.touched.put(row.type + "|" + row.bench, Long.valueOf(st.updatedAt));
                if (!save()) { sh.dismiss(); snack("الحذف ما تمش. جرّب تاني."); return; }
                sh.dismiss();
                snack("اتحذف.");
            }
        });
        sh.button("رجوع", 0, 1, new View.OnClickListener() {
            @Override public void onClick(View v) { sh.dismiss(); }
        });
        sh.show();
    }

    void mergeConfirm(final List<State.Row> rows) {
        if (rows.size() < 2) return;
        final Ui.Sheet sh = ui.new Sheet("دمج التسجيلات");
        List<State.Row> newest = st.sortRowsFor(rows, "newest");
        final State.Row keep = newest.get(0);
        final double total = State.sumTons(rows);
        final List<String> qs = new ArrayList<String>();
        for (State.Row r : rows) for (String q : st.rowQualities(r)) if (!qs.contains(q)) qs.add(q);
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < newest.size(); i++) { if (i > 0) b.append(" · "); b.append(State.fmt(newest.get(i).tons) + " " + st.unit); }
        sh.copy(st.workerName(keep.worker) + " في " + st.benchName(keep.bench) + " متسجل " + State.fmt(rows.size()) + " مرات: " + b + ".");
        StringBuilder ql = new StringBuilder();
        for (String q : qs) { if (ql.length() > 0) ql.append("، "); ql.append(st.qualityName(q)); }
        sh.copy("هيتحولوا لتسجيل واحد بكمية " + State.fmt(total) + " " + st.unit + (ql.length() > 0 ? " · " + ql : "") + ".");
        sh.button("دمج في تسجيل واحد", 0, 0, new View.OnClickListener() {
            @Override public void onClick(View v) {
                List<String> drop = new ArrayList<String>();
                for (State.Row r : rows) if (!r.id.equals(keep.id)) drop.add(r.id);
                List<State.Row> keepList = new ArrayList<State.Row>();
                for (State.Row r : st.rows) if (!drop.contains(r.id)) keepList.add(r);
                st.rows = keepList;
                for (State.Row r : st.rows) {
                    if (r.id.equals(keep.id)) {
                        r.tons = total;
                        r.qualities = qs;
                        r.at = System.currentTimeMillis();
                    }
                }
                st.updatedAt = System.currentTimeMillis();
                st.touched.put(keep.type + "|" + keep.bench, Long.valueOf(st.updatedAt));
                if (!save()) { sh.dismiss(); snack("الدمج ما تمش. جرّب تاني."); return; }
                sh.dismiss();
                snack("اتدمجوا في تسجيل واحد.");
            }
        });
        sh.button("إلغاء", 0, 1, new View.OnClickListener() {
            @Override public void onClick(View v) { sh.dismiss(); }
        });
        sh.show();
    }

    void renameEntryConfirm(final String kind, final State.Item item, final String typed) {
        final String clean = State.cleanText(typed, 60);
        if (clean.length() == 0) { snack("اكتب الاسم الأول."); return; }
        if (State.nameKey(clean).equals(State.nameKey(item.name))) { snack("الاسم زي ما هو."); return; }
        List<State.Item> list = kindList(kind);
        for (State.Item x : list) {
            if (!x.id.equals(item.id) && State.nameKey(x.name).equals(State.nameKey(clean))) { snack("فيه اسم تاني بالاسم ده."); return; }
        }
        final Ui.Sheet sh = ui.new Sheet("تعديل الاسم");
        sh.copy("هيتغير «" + item.name + "» لـ «" + clean + "» في القايمة وفي كل التسجيلات اللي فيها الاسم ده.");
        sh.button("تعديل الاسم", 0, 0, new View.OnClickListener() {
            @Override public void onClick(View v) {
                for (State.Item x : kindList(kind)) if (x.id.equals(item.id)) x.name = clean;
                if (!save()) { snack("الحفظ ما تمش. جرّب تاني."); return; }
                sh.dismiss();
                renderAll();
                snack("الاسم اتعدل.");
            }
        });
        sh.button("إلغاء", 0, 1, new View.OnClickListener() {
            @Override public void onClick(View v) { sh.dismiss(); }
        });
        sh.show();
    }

    List<State.Item> kindList(String kind) {
        if ("type".equals(kind)) return st.types;
        if ("bench".equals(kind)) return st.benches;
        if ("quality".equals(kind)) return st.qualities;
        return st.workers;
    }

    void confirmDeleteWorker(final String id) {
        final State.Item w = State.find(st.workers, id);
        if (w == null) return;
        final int used = st.usedCount("worker", id);
        final Ui.Sheet sh = ui.new Sheet("حذف الاسم");
        sh.copy("تحذف الاسم ده؟ " + w.name);
        if (used > 0) sh.dim("الاسم متسجل بيه " + State.fmt(used) + " صف، فهيختفي من القايمة ويفضل مربوط بالصفوف اللي اتسجلت بيه.");
        sh.button("حذف", R.drawable.ic_trash, 2, new View.OnClickListener() {
            @Override public void onClick(View v) {
                if (used > 0) {
                    if (!st.hiddenWorkers.contains(id)) st.hiddenWorkers.add(id);
                } else {
                    List<State.Item> keep = new ArrayList<State.Item>();
                    for (State.Item x : st.workers) if (!x.id.equals(id)) keep.add(x);
                    st.workers = keep;
                }
                if (!save()) { sh.dismiss(); snack("الحذف ما تمش. جرّب تاني."); return; }
                sh.dismiss();
                renderAll();
                snack("الاسم اتحذف.");
            }
        });
        sh.button("إلغاء", 0, 1, new View.OnClickListener() {
            @Override public void onClick(View v) { sh.dismiss(); }
        });
        sh.show();
    }

    /* ================= الإعدادات ================= */

    void settings() {
        manageHosts.clear();
        final Ui.Sheet sh = ui.new Sheet("الإعدادات");
        settingsSheet = sh;

        sh.section("المظهر");
        LinearLayout seg = ui.row();
        seg.setBackground(ui.round(ui.surf2, 13));
        seg.setPadding(ui.dp(3), ui.dp(3), ui.dp(3), ui.dp(3));
        for (int i = 0; i < State.THEMES.length; i++) {
            final String key = State.THEMES[i];
            boolean on = key.equals(st.theme);
            /* The chosen segment wears the button colour, exactly like a filled button: accent fill with
               the colour that sits on top of it. The track and the other labels stay neutral. */
            TextView b = ui.text(State.THEME_LABEL[i], 13.5f, on ? ui.onAccent : ui.ink2, true);
            b.setGravity(Gravity.CENTER);
            b.setPadding(0, ui.dp(8), 0, ui.dp(8));
            if (on) b.setBackground(ui.press(ui.round(ui.accent, 10), ui.rippleColor()));
            b.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) {
                    st.theme = key;
                    if (!save()) { snack("الحفظ ما تمش. جرّب تاني."); return; }
                    /* a theme change re-skins every colour, so the sheet is rebuilt; the position is put back */
                    int keepScroll = sh.scrollY();
                    int keep = tab;
                    sh.dismiss();
                    buildRoot();
                    showTab(keep);
                    settings();
                    if (settingsSheet != null) settingsSheet.scrollToAfterLayout(keepScroll);
                    snack("المظهر: " + State.THEME_LABEL[indexOf(State.THEMES, key)]);
                }
            });
            seg.addView(b, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        }
        sh.add(seg, ui.matchWrap());
        sh.dim("تلقائي بيتبع إعدادات الموبايل.");

        sh.section("لون التطبيق");
        LinearLayout sw = ui.row();
        for (int i = 0; i < State.ACCENT_KEYS.length; i++) {
            final String key = State.ACCENT_KEYS[i];
            int color = Color.parseColor(accentHex(key));
            FrameLayout circle = new FrameLayout(this);
            circle.setBackground(ui.round(color, 18));
            if (key.equals(st.accent)) {
                circle.addView(ui.icon(R.drawable.ic_check, Color.WHITE, 17), new FrameLayout.LayoutParams(ui.dp(17), ui.dp(17), Gravity.CENTER));
            }
            circle.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) {
                    st.accent = key;
                    if (!save()) { snack("مقدرتش أحفظ اللون."); return; }
                    int keepScroll = sh.scrollY();
                    int keep = tab;
                    sh.dismiss();
                    buildRoot();
                    showTab(keep);
                    settings();
                    if (settingsSheet != null) settingsSheet.scrollToAfterLayout(keepScroll);
                }
            });
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ui.dp(36), ui.dp(36));
            lp.setMarginEnd(ui.dp(11));
            sw.addView(circle, lp);
        }
        sh.add(sw, ui.matchWrap());
        sh.dim("اللون الحالي: " + State.ACCENT_NAMES[indexOf(State.ACCENT_KEYS, st.accent)]);

        sh.section("الوحدة");
        final EditText unitIn = new EditText(this);
        styleInput(unitIn, "", InputType.TYPE_CLASS_TEXT);
        unitIn.setText(st.unit);
        LinearLayout unitField = fieldRow(unitIn, 0, null);
        sh.add(unitField, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ui.dp(47)));
        sh.button("حفظ الوحدة", 0, 1, new View.OnClickListener() {
            @Override public void onClick(View v) {
                String u = State.cleanText(unitIn.getText().toString(), 8);
                if (u.length() == 0) { snack("اكتب الوحدة، مثلاً طن."); return; }
                st.unit = u;
                if (!save()) { snack("الحفظ ما تمش."); return; }
                renderAll();
                snack("الوحدة: " + u);
            }
        });
        sh.dim("الافتراضي «طن»، وبتتكتب في الإجماليات وفي ملف الإكسل.");

        manageBlock(sh, "type", "أنواع الخام");
        manageBlock(sh, "bench", "ميادين العمل");
        manageBlock(sh, "quality", "قيم الجودة");

        sh.section("النسخة الاحتياطية");
        sh.dim("التطبيق بيحفظ نسخة من بياناته لوحده مرة كل يوم بتفتح فيه، وبيحفظ آخر نسخة بس. النسخة جوه التطبيق، مش ملف في التنزيلات.");
        sh.dim(backupLine());
        sh.button("تصدير الشيت", R.drawable.ic_export, 0, new View.OnClickListener() {
            @Override public void onClick(View v) { sh.dismiss(); runExport(Excel.fileNameFor()); }
        });
        if (st.lastExportName != null) sh.dim("آخر ملف اتصدّر: " + st.lastExportName);
        sh.button("النسخة الاحتياطية والاسترجاع", 0, 1, new View.OnClickListener() {
            @Override public void onClick(View v) { backupsScreen(); }
        });
        sh.button("استيراد من ملف إكسل", R.drawable.ic_import, 1, new View.OnClickListener() {
            @Override public void onClick(View v) { sh.dismiss(); importFile(); }
        });

        sh.space(12);
        sh.dim("الإصدار " + appVersion() + " · بناء " + String.valueOf(appBuild()));
        TextView credit = ui.text("تصميم التطبيق: المهندس شاهر صفوت", 12.5f, ui.ink, false);
        credit.setGravity(Gravity.CENTER);
        sh.add(credit);
        /* The tile row, in the trains app's proportions, which is the one that renders on his phone:
           MATCH_PARENT x WRAP_CONTENT, a real spacer View between the two tiles, and each tile a fixed
           0dp x dp(94) with weight 1. The height is the trains 94dp floor, raised only when the label at
           his font scale genuinely needs more than it, worked out below from the label's own paint. */
        String[] tileLabels = {"تواصل", "مشاركة التطبيق"};
        int labelW = tileLabelWidth();
        int lines = 1;
        for (String s : tileLabels) lines = Math.max(lines, tileLabelLines(s, labelW));
        int labelH = tileLabelHeight(lines);
        int tileNeed = TileMetrics.tileHeight(0, ui.dp(38), ui.dp(8), labelH, 0);
        int tileH = Math.max(ui.dp(94), tileNeed);
        LinearLayout tiles = ui.row();
        tiles.setGravity(Gravity.CENTER);
        /* Nothing inside this row may clip: a wrong height has to overflow where he can see it. */
        tiles.setClipChildren(false);
        tiles.setClipToPadding(false);
        LinearLayout wa = tile("تواصل", R.drawable.ic_whatsapp, new View.OnClickListener() {
            @Override public void onClick(View v) { contactWhatsApp(); }
        });
        LinearLayout shareTile = tile("مشاركة التطبيق", R.drawable.ic_share, new View.OnClickListener() {
            @Override public void onClick(View v) { shareApp(); }
        });
        LinearLayout.LayoutParams tlp = new LinearLayout.LayoutParams(0, tileH, 1f);
        tiles.addView(wa, tlp);
        /* A real spacer, not a margin: a margin is physical, so in RTL it lands on the outer edge. */
        View tileGap = new View(this);
        tileGap.setLayoutParams(new LinearLayout.LayoutParams(ui.dp(8), 1));
        tiles.addView(tileGap);
        tiles.addView(shareTile, new LinearLayout.LayoutParams(0, tileH, 1f));
        LinearLayout.LayoutParams tilesLp = ui.matchWrap();
        tilesLp.topMargin = ui.dp(12);
        tilesLp.bottomMargin = ui.dp(8);
        sh.add(tiles, tilesLp);
        TextView note = ui.text("اللي هيستلم ملف التطبيق لازم يسمح للموبايل بتاعه إنه يثبّت تطبيقات من خارج المتجر قبل ما يفتحه.", 11f, ui.ink2, false);
        note.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams nlp = ui.matchWrap();
        nlp.topMargin = ui.dp(16);
        sh.add(note, nlp);
        TextView note2 = ui.text("بياناتك محفوظة على الموبايل فقط، ومفيش أي بيانات بتطلع منه.\nالمطور غير مسؤول عن أي استخدام خاطئ للتطبيق.", 10.5f, ui.ink2, false);
        note2.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams n2 = ui.matchWrap();
        n2.topMargin = ui.dp(10);
        sh.add(note2, n2);
        sh.show();
    }

    /** The width a tile label is actually drawn at: the sheet's inner width, less the spacer between the
     *  two tiles, split in two. The tile carries no side padding, as in the trains app. */
    int tileLabelWidth() {
        android.util.DisplayMetrics dm = getResources().getDisplayMetrics();
        int inner = dm.widthPixels - 2 * ui.dp(16);   // the sheet root's side padding
        return Math.max(1, (inner - ui.dp(8)) / 2);
    }

    /** The paint a tile label draws with: same size, weight and line spacing as the label itself. */
    TextView tileLabelProbe() {
        return ui.text("مشاركة التطبيق", 13f, ui.ink, true);
    }

    /** How many lines this label takes at that width, measured with the paint that will draw it. */
    int tileLabelLines(String label, int widthPx) {
        TextView probe = tileLabelProbe();
        android.text.StaticLayout sl = android.text.StaticLayout.Builder
                .obtain(label, 0, label.length(), probe.getPaint(), widthPx)
                .setMaxLines(2)
                .setEllipsize(android.text.TextUtils.TruncateAt.END)
                .build();
        return Math.max(1, sl.getLineCount());
    }

    /** The label block's height, from the same font metrics that draw it. */
    int tileLabelHeight(int lines) {
        android.graphics.Paint.FontMetricsInt fm = tileLabelProbe().getPaint().getFontMetricsInt();
        return TileMetrics.labelHeight(fm.ascent, fm.descent, ui.dp(2), lines);
    }

    LinearLayout tile(String label, int iconRes, View.OnClickListener click) {
        LinearLayout t = ui.column();
        t.setGravity(Gravity.CENTER);
        t.setBackground(ui.press(ui.round(Color.TRANSPARENT, 14, ui.line, 1.2f), ui.rippleColor()));
        /* A tile never clips itself: a wrong height must show as overflow, never as a shaved bottom edge. */
        t.setClipChildren(false);
        t.setClipToPadding(false);
        /* The trains tile: a 38dp rounded square holding a 21dp glyph, then the label 8dp under it. */
        LinearLayout iconBox = ui.row();
        iconBox.setGravity(Gravity.CENTER);
        iconBox.setBackground(ui.round(ui.soft, 13));
        iconBox.setLayoutParams(new LinearLayout.LayoutParams(ui.dp(38), ui.dp(38)));
        iconBox.addView(ui.icon(iconRes, ui.accent, 21));
        t.addView(iconBox);
        TextView lab = ui.text(label, 13f, ui.ink, true);
        lab.setGravity(Gravity.CENTER);
        lab.setMaxLines(2);
        lab.setEllipsize(android.text.TextUtils.TruncateAt.END);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = ui.dp(8);
        t.addView(lab, lp);
        t.setOnClickListener(click);
        return t;
    }

    int indexOf(String[] arr, String v) {
        for (int i = 0; i < arr.length; i++) if (arr[i].equals(v)) return i;
        return 0;
    }

    String accentHex(String key) {
        if ("amber".equals(key)) return "#A85A10";
        if ("indigo".equals(key)) return "#4A5578";
        if ("green".equals(key)) return "#0F7A5F";
        if ("blue".equals(key)) return "#1D5FA8";
        if ("purple".equals(key)) return "#5A3FA0";
        if ("red".equals(key)) return "#9B2C2C";
        return "#0D6F76";
    }

    String kindLabel(String kind) {
        if ("type".equals(kind)) return "أنواع الخام";
        if ("bench".equals(kind)) return "ميادين العمل";
        if ("quality".equals(kind)) return "قيم الجودة";
        return "العمال";
    }
    String kindPrefix(String kind) {
        if ("type".equals(kind)) return "t";
        if ("bench".equals(kind)) return "b";
        if ("quality".equals(kind)) return "q";
        return "w";
    }

    /** One settings block (ore types, benches, qualities). It rebuilds itself inside the sheet that
        is already open, so the sheet's ScrollView keeps its position across an edit. */
    void manageBlock(final Ui.Sheet sh, final String kind, String title) {
        sh.section(title);
        sh.dim("الترتيب اللي تحت هو اللي بيظهر في الأزرار وفي ملف الإكسل. الرقم الصغير = عدد التسجيلات اللي بتستخدمه.");
        LinearLayout host = ui.column();
        sh.add(host, ui.matchWrap());
        manageHosts.put(kind, host);
        fillManageBlock(host, kind);
    }

    /** Rebuilds one block's rows in place. The sheet and its ScrollView are never touched. */
    void fillManageBlock(final LinearLayout host, final String kind) {
        host.removeAllViews();
        List<State.Item> list = new ArrayList<State.Item>(kindList(kind));
        if (list.isEmpty()) {
            TextView empty = ui.text("لسه فاضي.", 12.5f, ui.ink2, false);
            LinearLayout.LayoutParams elp = ui.matchWrap();
            elp.topMargin = ui.dp(6);
            host.addView(empty, elp);
        }
        for (int i = 0; i < list.size(); i++) {
            final State.Item item = list.get(i);
            final int pos = i;
            LinearLayout row = ui.row();
            // Arabic row: the count starts at the right edge, the name follows it, and delete sits last at the left.
            row.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
            row.setPadding(ui.dp(2), ui.dp(10), ui.dp(2), ui.dp(10));
            row.addView(ui.pill(State.fmt(st.usedCount(kind, item.id)), ui.surf2, ui.ink2, 0));
            TextView name = ui.text(item.name, 14f, ui.ink, false);
            name.setGravity(Gravity.START);
            name.setSingleLine(true);
            name.setEllipsize(android.text.TextUtils.TruncateAt.END);
            LinearLayout.LayoutParams nameLp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
            nameLp.setMarginStart(ui.dp(10));
            row.addView(name, nameLp);
            {
                TextView up = ui.iconButton(R.drawable.ic_up, pos == 0 ? ui.line : ui.ink2, new View.OnClickListener() {
                    @Override public void onClick(View v) { moveKind(kind, pos, -1); refreshManageBlocks(); }
                });
                TextView down = ui.iconButton(R.drawable.ic_down, pos == list.size() - 1 ? ui.line : ui.ink2, new View.OnClickListener() {
                    @Override public void onClick(View v) { moveKind(kind, pos, 1); refreshManageBlocks(); }
                });
                row.addView(up);
                row.addView(down);
            }
            row.addView(ui.iconButton(R.drawable.ic_edit, ui.ink2, new View.OnClickListener() {
                @Override public void onClick(View v) { renameItemSheet(kind, item); }
            }));
            row.addView(ui.iconButton(R.drawable.ic_trash, ui.ink2, new View.OnClickListener() {
                @Override public void onClick(View v) { confirmDeleteItem(kind, item); }
            }));
            host.addView(row, ui.matchWrap());
            View divider = new View(this);
            divider.setBackgroundColor(ui.line);
            host.addView(divider, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 1));
        }
        {
            final EditText add = new EditText(this);
            styleInput(add, "اسم جديد", InputType.TYPE_CLASS_TEXT);
            addFieldWithButton(host, add, "إضافة", R.drawable.ic_plus, new View.OnClickListener() {
                @Override public void onClick(View v) {
                    String name = State.cleanText(add.getText().toString(), 60);
                    if (name.length() == 0) { snack("اكتب اسم الأول."); return; }
                    for (State.Item x : kindList(kind)) {
                        if (x.name.equals(name)) { snack("الاسم ده موجود بالفعل."); return; }
                    }
                    String id = kindPrefix(kind) + "-new-" + Long.toString(System.currentTimeMillis(), 36);
                    kindList(kind).add(new State.Item(id, name));
                    if ("bench".equals(kind) && st.lastBench == null) st.lastBench = id;
                    if ("type".equals(kind) && st.lastType == null) st.lastType = id;
                    if (!save()) { snack("الحفظ ما تمش."); return; }
                    renderAll();
                    refreshManageBlocks();
                    snack("اتضاف: " + name);
                }
            });
        }
    }

    /** The add row every manage block and picker uses: a field, a real gap, then the add button.
        Built in one place so the gap cannot go missing in the next sheet that needs it. */
    void addFieldWithButton(android.view.ViewGroup host, EditText field, String label, int iconRes, View.OnClickListener click) {
        LinearLayout.LayoutParams alp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ui.dp(47));
        alp.topMargin = ui.dp(10);
        host.addView(fieldRow(field, 0, null), alp);
        LinearLayout btn = ui.button(label, iconRes, 1, click);
        LinearLayout.LayoutParams blp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        blp.topMargin = ui.dp(8);
        host.addView(btn, blp);
    }

    /** Every block is refilled in place after an edit, so counts and order stay true without closing the sheet. */
    void refreshManageBlocks() {
        for (String kind : new ArrayList<String>(manageHosts.keySet())) {
            LinearLayout host = manageHosts.get(kind);
            if (host != null) fillManageBlock(host, kind);
        }
    }

    void moveKind(String kind, int pos, int dir) {
        List<State.Item> list = kindList(kind);
        int to = pos + dir;
        if (to < 0 || to >= list.size()) return;
        State.Item a = list.get(pos);
        list.set(pos, list.get(to));
        list.set(to, a);
        save();
        renderAll();
    }

    void renameItemSheet(final String kind, final State.Item item) {
        final Ui.Sheet sh = ui.new Sheet("تعديل الاسم");
        final EditText in = new EditText(this);
        styleInput(in, "", InputType.TYPE_CLASS_TEXT);
        in.setText(item.name);
        sh.add(fieldRow(in, 0, null), new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ui.dp(47)));
        final TextView err = ui.text("", 12f, ui.danger, false);
        err.setVisibility(View.GONE);
        sh.add(err);
        sh.button("حفظ", 0, 0, new View.OnClickListener() {
            @Override public void onClick(View v) {
                String name = State.cleanText(in.getText().toString(), 60);
                if (name.length() == 0) { err.setText("اكتب الاسم."); err.setVisibility(View.VISIBLE); return; }
                for (State.Item x : kindList(kind)) {
                    if (!x.id.equals(item.id) && x.name.equals(name)) { err.setText("فيه اسم تاني بالاسم ده."); err.setVisibility(View.VISIBLE); return; }
                }
                item.name = name;
                if (!save()) { err.setText("الحفظ ما تمش."); err.setVisibility(View.VISIBLE); return; }
                hideKeyboard();
                sh.dismiss();
                renderAll();
                refreshManageBlocks();
                if (benchMenuSheet != null && benchMenuSheet.isShowing() && benchMenuHost != null) fillBenchMenu(benchMenuSheet, benchMenuHost);
                if (qualityMenuSheet != null && qualityMenuSheet.isShowing() && qualityMenuHost != null) fillQualityMenu(qualityMenuSheet, qualityMenuHost);
                snack("اتعدل الاسم.");
            }
        });
        sh.button("رجوع", 0, 1, new View.OnClickListener() {
            @Override public void onClick(View v) { hideKeyboard(); sh.dismiss(); }
        });
        sh.show();
        in.requestFocus();
        showKeyboard(in);
    }

    void confirmDeleteItem(final String kind, final State.Item item) {
        final Ui.Sheet sh = ui.new Sheet("حذف");
        final int used = st.usedCount(kind, item.id);
        final boolean dropsRows = ("type".equals(kind) || "bench".equals(kind)) && used > 0;
        sh.copy("هيتحذف «" + item.name + "» من القايمة.");
        if (dropsRows) sh.dim("متسجل عليه " + State.fmt(used) + " تسجيل، والتسجيلات دي هتتحذف معاه. مش هينفع ترجعهم.");
        else if ("quality".equals(kind) && used > 0) sh.dim("متسجل في " + State.fmt(used) + " تسجيل، وهيتشال منهم. الكميات مش هتتأثر.");
        else if (used > 0) sh.dim("متسجل بيه " + State.fmt(used) + " تسجيل.");
        String label = dropsRows ? ("حذف " + item.name + " و" + State.fmt(used) + " تسجيل") : "حذف";
        sh.button(label, R.drawable.ic_trash, 2, new View.OnClickListener() {
            @Override public void onClick(View v) {
                List<State.Item> keep = new ArrayList<State.Item>();
                for (State.Item x : kindList(kind)) if (!x.id.equals(item.id)) keep.add(x);
                if ("type".equals(kind)) st.types = keep;
                else if ("bench".equals(kind)) st.benches = keep;
                else st.qualities = keep;
                if ("type".equals(kind)) {
                    List<State.Row> rows = new ArrayList<State.Row>();
                    for (State.Row r : st.rows) if (!r.type.equals(item.id)) rows.add(r);
                    st.rows = rows;
                } else if ("bench".equals(kind)) {
                    List<State.Row> rows = new ArrayList<State.Row>();
                    for (State.Row r : st.rows) if (!r.bench.equals(item.id)) rows.add(r);
                    st.rows = rows;
                    st.touched.remove(st.lastType + "|" + item.id);
                } else if ("quality".equals(kind)) {
                    for (State.Row r : st.rows) if (r.qualities != null) r.qualities.remove(item.id);
                    selectedQ.remove(item.id);
                }
                if (!st.hasType(st.lastType)) st.lastType = st.types.isEmpty() ? null : st.types.get(0).id;
                if (!st.hasBench(st.lastBench)) st.lastBench = st.benches.isEmpty() ? null : st.benches.get(0).id;
                if (!save()) { sh.dismiss(); snack("الحذف ما تمش. جرّب تاني."); return; }
                sh.dismiss();
                renderAll();
                refreshManageBlocks();
                if (benchMenuSheet != null && benchMenuSheet.isShowing() && benchMenuHost != null) fillBenchMenu(benchMenuSheet, benchMenuHost);
                if (qualityMenuSheet != null && qualityMenuSheet.isShowing() && qualityMenuHost != null) fillQualityMenu(qualityMenuSheet, qualityMenuHost);
                snack("اتحذف.");
            }
        });
        sh.button("رجوع", 0, 1, new View.OnClickListener() {
            @Override public void onClick(View v) { sh.dismiss(); }
        });
        sh.show();
    }

    /* ================= backup ================= */

    String backupLine() {
        String day = bk.getString("bk-at", "");
        boolean has = bk.getString("bk:last", "").length() > 3;
        String out = (has && day.length() > 0) ? ("آخر نسخة احتياطية: " + State.fmtDay(day)) : "لسه مفيش نسخة احتياطية محفوظة.";
        String bad = bk.getString("bk-corrupt-at", "");
        if (bad.length() > 0) out += "\nفيه كمان نسخة غير مقروءة محفوظة من " + bad + ".";
        return out;
    }

    void backupsScreen() {
        final Ui.Sheet sh = ui.new Sheet("النسخة الاحتياطية");
        sh.dim("التطبيق بيحفظ نسخة من بياناته لوحده مرة كل يوم بتفتح فيه، وبيحفظ آخر نسخة بس. النسخة دي جوه التطبيق، مش ملف في التنزيلات.");
        String day = bk.getString("bk-at", "");
        boolean has = bk.getString("bk:last", "").length() > 3;
        if (has) {
            LinearLayout row = ui.row();
            row.setPadding(ui.dp(2), ui.dp(14), ui.dp(2), ui.dp(14));
            row.addView(ui.text(State.fmtDay(day), 14f, ui.ink, true), new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            TextView restore = ui.pill("استرجاع", 0, ui.accent, ui.accent);
            restore.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) { sh.dismiss(); confirmRestore(); }
            });
            row.addView(restore);
            sh.add(row, ui.matchWrap());
        } else {
            sh.dim("لسه مفيش نسخة احتياطية. النسخة بتتعمل أول ما تفتح التطبيق في يوم جديد.");
        }
        sh.button("رجوع", 0, 1, new View.OnClickListener() {
            @Override public void onClick(View v) { sh.dismiss(); }
        });
        sh.show();
    }

    void confirmRestore() {
        final String raw = bk.getString("bk:last", "");
        final String day = bk.getString("bk-at", "");
        if (raw.length() < 4 || day.length() == 0) { snack("مفيش نسخة احتياطية تسترجعها."); return; }
        final Ui.Sheet sh = ui.new Sheet("استرجاع النسخة");
        sh.copy("هيتم استرجاع بيانات " + State.fmtDay(day) + "، وكل البيانات الحالية هتتبدل بيها.");
        sh.button("استرجع النسخة", 0, 0, new View.OnClickListener() {
            @Override public void onClick(View v) {
                State next;
                try { next = State.normalize(Json.parse(raw)); }
                catch (Exception e) { sh.dismiss(); snack("النسخة دي مش مقروءة، فما اترجعتش."); return; }
                st = next;
                if (!save()) { sh.dismiss(); snack("الاسترجاع ما تمش. جرّب تاني."); return; }
                sh.dismiss();
                if (settingsSheet != null && settingsSheet.isShowing()) settingsSheet.dismiss();
                int keep = tab;
                buildRoot();
                showTab(keep);
                snack("اترجعت نسخة " + State.fmtDay(day) + ".");
            }
        });
        sh.button("رجوع", 0, 1, new View.OnClickListener() {
            @Override public void onClick(View v) { sh.dismiss(); backupsScreen(); }
        });
        sh.show();
    }

    /* ================= export ================= */

    void exportAndShare() { runExport(Excel.fileNameFor()); }

    /** Writes the workbook to Downloads under the fixed daily name, then opens the share sheet. */
    void runExport(final String name) {
        if (st.rows.isEmpty()) { snack("لسه مفيش تسجيلات تتصدّر."); return; }
        byte[] bytes;
        try { bytes = Excel.write(Excel.buildWorkbook(st)); }
        catch (Exception e) { snack("مقدرتش أجهز ملف الإكسل. جرّب تاني."); return; }
        Uri uri = saveToDownloads(name, bytes);
        if (uri == null) { snack("مقدرتش أحفظ الملف في التنزيلات. جرّب تاني."); return; }
        st.lastExportName = name;
        st.lastExportAt = System.currentTimeMillis();
        save();
        snack("اتصدّر في التنزيلات: " + name);
        shareUri(uri, name);
    }

    Uri saveToDownloads(String name, byte[] bytes) {
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                v.put(MediaStore.MediaColumns.MIME_TYPE, XLSX_MIME);
                v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                try {
                    getContentResolver().delete(MediaStore.Downloads.EXTERNAL_CONTENT_URI,
                            MediaStore.MediaColumns.DISPLAY_NAME + "=? AND " + MediaStore.MediaColumns.RELATIVE_PATH + "=?",
                            new String[]{name, Environment.DIRECTORY_DOWNLOADS + "/"});
                } catch (Exception ignore) { }
                Uri item = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                if (item == null) return null;
                OutputStream os = getContentResolver().openOutputStream(item);
                if (os == null) return null;
                os.write(bytes);
                os.flush();
                os.close();
                return item;
            }
            File dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
            if (!dir.exists() && !dir.mkdirs()) return null;
            File f = new File(dir, name);
            if (f.exists() && !f.delete()) { }
            FileOutputStream fos = new FileOutputStream(f);
            fos.write(bytes);
            fos.flush();
            fos.close();
            return Uri.parse("content://com.loader.ore.files" + f.getAbsolutePath());
        } catch (Exception e) {
            return null;
        }
    }

    void shareUri(Uri uri, String name) {
        try {
            Intent i = new Intent(Intent.ACTION_SEND);
            i.setType(XLSX_MIME);
            i.putExtra(Intent.EXTRA_STREAM, uri);
            i.putExtra(Intent.EXTRA_SUBJECT, name);
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivity(Intent.createChooser(i, "مشاركة الملف"));
        } catch (Exception e) {
            snack("مقدرتش أفتح المشاركة. الملف موجود في التنزيلات.");
        }
    }

    /* ================= import ================= */

    void importFile() {
        try {
            Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
            i.addCategory(Intent.CATEGORY_OPENABLE);
            i.setType("*/*");
            i.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{XLSX_MIME, "application/vnd.ms-excel", "application/octet-stream"});
            startActivityForResult(i, REQ_IMPORT);
        } catch (Exception e) {
            snack("الاستيراد مش متاح في النسخة دي.");
        }
    }

    @Override protected void onActivityResult(int req, int result, Intent data) {
        super.onActivityResult(req, result, data);
        if (req != REQ_IMPORT) return;
        if (result != RESULT_OK || data == null || data.getData() == null) { snack("اتلغى الاستيراد."); return; }
        Uri uri = data.getData();
        byte[] bytes = null;
        try {
            InputStream in = getContentResolver().openInputStream(uri);
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) > 0) bos.write(buf, 0, n);
            in.close();
            bytes = bos.toByteArray();
        } catch (Exception e) { snack("مقدرتش أقرا الملف. جرّب تاني."); return; }
        if (bytes == null || bytes.length == 0) { snack("مقدرتش أقرا الملف. جرّب تاني."); return; }
        Excel.ImportResult res = Excel.importWorkbook(bytes, st);
        if (res.error != null || res.state == null) {
            String msg;
            if ("nosheet".equals(res.error)) msg = "الملف مش ملف التطبيق: شيت «التفاصيل» مش موجود.";
            else if ("norows".equals(res.error)) msg = "ملقيتش تسجيلات في الشيت.";
            else if ("badrows".equals(res.error)) msg = "التسجيلات في الملف مش مقروءة.";
            else msg = "الملف ده مش ملف إكسل مقروء.";
            snack(msg);
            return;
        }
        st = res.state;
        if (!save()) { snack("الاستيراد ما تمش. جرّب تاني."); return; }
        if (settingsSheet != null && settingsSheet.isShowing()) settingsSheet.dismiss();
        int keep = tab;
        buildRoot();
        showTab(keep);
        snack("اتستورد: " + State.fmt(res.rows) + " تسجيل. البيانات القديمة اتستبدلت.");
    }

    /* ================= app share and contact ================= */

    void shareApp() {
        try {
            File src = new File(getApplicationInfo().sourceDir);
            File dir = new File(getCacheDir(), "share");
            if (!dir.exists() && !dir.mkdirs()) { snack("المشاركة ما تمتش."); return; }
            File out = new File(dir, "ore-estimate-" + appVersion() + "-" + appBuild() + ".apk");
            InputStream in = new java.io.FileInputStream(src);
            FileOutputStream fos = new FileOutputStream(out);
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) > 0) fos.write(buf, 0, n);
            in.close();
            fos.close();
            Uri uri = Uri.parse("content://com.loader.ore.files" + out.getAbsolutePath());
            Intent i = new Intent(Intent.ACTION_SEND);
            i.setType("application/vnd.android.package-archive");
            i.putExtra(Intent.EXTRA_STREAM, uri);
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivity(Intent.createChooser(i, "مشاركة التطبيق"));
        } catch (Exception e) {
            snack("المشاركة ما تمتش.");
        }
    }

    void contactWhatsApp() {
        String url = "https://wa.me/201111765275";
        String[] pkgs = {"com.whatsapp", "com.whatsapp.w4b"};
        for (String p : pkgs) {
            try {
                Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                i.setPackage(p);
                startActivity(i);
                return;
            } catch (Exception ignore) { }
        }
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
            return;
        } catch (Exception ignore) { }
        try {
            startActivity(new Intent(Intent.ACTION_DIAL, Uri.parse("tel:+201111765275")));
            return;
        } catch (Exception ignore) { }
        snack("مقدرتش أفتح واتساب ولا الاتصال. الرقم: +20 111 176 5275");
    }

    @Override public void onBackPressed() {
        if (tab != 0) { showTab(0); return; }
        super.onBackPressed();
    }
}
