package com.loader.ore;

import android.app.Activity;
import android.app.Dialog;
import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.os.Build;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/** Palette, widgets and the bottom sheet, all built in code so the app has no layout XML. */
public class Ui {

    public final Activity act;
    public final float d;
    public boolean dark;
    public int bg, surface, surf2, ink, ink2, line, accent, soft, onAccent, danger, dangerSoft, dupBg, dupInk;
    /** The cream tile in the totals tab, derived from whatever accent is stored. */
    public int cream, creamInk, creamLabel;
    /** Tonnages: the accent, except when the accent is the red swatch, so a number never reads as a warning. */
    public int figures;

    private static final String[][] ACCENTS = {
            {"amber", "#a85a10", "#fdf0e2", "#e0a85a"},
            {"indigo", "#4a5578", "#eceef5", "#8f9ce0"},
            {"green", "#0f7a5f", "#e8f3ef", "#5fae92"},
            {"blue", "#1d5fa8", "#e6eefa", "#5aa0ec"},
            {"teal", "#0d6f76", "#e3f2f3", "#4fc2c9"},
            {"purple", "#5a3fa0", "#ece7f8", "#a08ce8"},
            {"red", "#9b2c2c", "#fbe9e9", "#e57373"},
    };

    public Ui(Activity a, boolean dark, String accentKey) {
        this.act = a;
        this.dark = dark;
        this.d = a.getResources().getDisplayMetrics().density;
        String[] acc = ACCENTS[4];
        for (String[] x : ACCENTS) if (x[0].equals(accentKey)) acc = x;
        if (dark) {
            accent = Color.parseColor(acc[3]);
            /* Dark built for comfort rather than for black: a softened base, two clearly stepped raised
               surfaces, a quiet but visible divider, and text that reads without glare.
               The neutrals are fixed greys and take no tint from the accent, so the app looks the same
               whichever colour he picks and the accent only marks what is actionable or selected.
               Measured on these greys: ink 13.0:1 on a card and 11.0:1 on a raised surface, secondary
               8.6:1 and 7.2:1, divider 1.7:1, teal accent 7.1:1 and red accent 5.1:1 on a card. */
            bg = Color.parseColor("#1B1B1B");
            surface = Color.parseColor("#262626");
            surf2 = Color.parseColor("#323232");
            line = Color.parseColor("#4A4A4A");
            ink = Color.parseColor("#E9EFEF");
            ink2 = Color.parseColor("#B9C5C6");
            soft = mix(accent, surface, 0.70f);
            onAccent = mix(accent, Color.BLACK, 0.80f);
            /* Red can be the accent, and a delete must never look like the brand colour: for that one
               accent danger shifts to a burnt orange. Every other accent keeps the plain danger red. */
            danger = Color.parseColor("red".equals(accentKey) ? "#FF8A5B" : "#F07A70");
            dangerSoft = mix(danger, surface, 0.84f);
            dupInk = Color.parseColor("#E8BC8A");
            dupBg = mix(dupInk, surface, 0.86f);
        } else {
            bg = Color.parseColor("#F6F7F8");
            surface = Color.parseColor("#FFFFFF");
            surf2 = Color.parseColor("#EEF1F2");
            ink = Color.parseColor("#111A1C");
            ink2 = Color.parseColor("#5B6B6E");
            line = Color.parseColor("#DDE5E6");
            accent = Color.parseColor(acc[1]);
            soft = Color.parseColor(acc[2]);
            onAccent = Color.WHITE;
            danger = Color.parseColor("red".equals(accentKey) ? "#C2410C" : "#C0392B");
            dangerSoft = Color.parseColor("#FBEAE8");
            dupBg = Color.parseColor("#FDF1E7");
            dupInk = Color.parseColor("#8A5310");
        }
        cream = mix(accent, Color.WHITE, 0.85f);
        creamInk = mix(accent, Color.BLACK, 0.78f);
        creamLabel = mix(accent, Color.BLACK, 0.42f);
        figures = "red".equals(accentKey) ? ink : accent;
    }

    public static int mix(int a, int b, float t) {
        float u = 1f - t;
        return Color.argb(255,
                Math.round(Color.red(a) * u + Color.red(b) * t),
                Math.round(Color.green(a) * u + Color.green(b) * t),
                Math.round(Color.blue(a) * u + Color.blue(b) * t));
    }

    public int dp(float v) { return Math.round(v * d); }

    /* ---------- drawables ---------- */
    public GradientDrawable round(int fill, float radiusDp) { return round(fill, radiusDp, 0, 0); }
    public GradientDrawable round(int fill, float radiusDp, int stroke, float strokeDp) {
        GradientDrawable g = new GradientDrawable();
        g.setShape(GradientDrawable.RECTANGLE);
        g.setColor(fill);
        g.setCornerRadius(dp(radiusDp));
        if (strokeDp > 0) g.setStroke(Math.max(1, dp(strokeDp)), stroke);
        return g;
    }
    /** Card background: a hairline in dark so the card separates from the page. */
    public Drawable cardBg() { return dark ? round(surface, 16, line, 1f) : round(surface, 16); }
    public GradientDrawable topRound(int fill, float radiusDp) {
        GradientDrawable g = new GradientDrawable();
        g.setShape(GradientDrawable.RECTANGLE);
        g.setColor(fill);
        float r = dp(radiusDp);
        g.setCornerRadii(new float[]{r, r, r, r, 0, 0, 0, 0});
        return g;
    }
    public Drawable press(Drawable content, int rippleColor) {
        return new RippleDrawable(ColorStateList.valueOf(rippleColor), content, null);
    }
    public int rippleColor() { return dark ? 0x33FFFFFF : 0x22000000; }

    /* ---------- text ---------- */
    public TextView text(String s, float sp, int color, boolean bold) {
        TextView t = new TextView(act);
        t.setText(s);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        t.setTextColor(color);
        if (bold) t.setTypeface(t.getTypeface(), android.graphics.Typeface.BOLD);
        t.setLineSpacing(dp(2), 1f);
        return t;
    }
    public TextView label(String s) {
        TextView t = text(s, 12.5f, ink2, true);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(10); lp.bottomMargin = dp(5);
        lp.leftMargin = dp(2); lp.rightMargin = dp(2);
        t.setLayoutParams(lp);
        return t;
    }
    public ImageView icon(int res, int color, int sizeDp) {
        ImageView v = new ImageView(act);
        v.setImageResource(res);
        v.setColorFilter(color);
        /* CENTER_INSIDE keeps a glyph inside its box whatever aspect its drawable has, so nothing
           gets cropped or drawn outside the bounds. */
        v.setScaleType(ImageView.ScaleType.CENTER_INSIDE);
        v.setLayoutParams(new LinearLayout.LayoutParams(dp(sizeDp), dp(sizeDp)));
        return v;
    }

    /* ---------- containers ---------- */
    public LinearLayout column() {
        LinearLayout l = new LinearLayout(act);
        l.setOrientation(LinearLayout.VERTICAL);
        return l;
    }
    public LinearLayout row() {
        LinearLayout l = new LinearLayout(act);
        l.setOrientation(LinearLayout.HORIZONTAL);
        l.setGravity(Gravity.CENTER_VERTICAL);
        return l;
    }
    public LinearLayout card() {
        LinearLayout l = column();
        l.setBackground(cardBg());
        l.setPadding(dp(11), dp(11), dp(11), dp(11));
        l.setElevation(dp(1.5f));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.bottomMargin = dp(8);
        l.setLayoutParams(lp);
        return l;
    }
    public LinearLayout.LayoutParams lp(int w, int h) {
        return new LinearLayout.LayoutParams(w, h);
    }
    public LinearLayout.LayoutParams matchWrap() {
        return new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
    }

    /* ---------- widgets ---------- */
    public TextView chip(String s, boolean on, View.OnClickListener click) {
        TextView t = text(s, 12.5f, on ? accent : ink, on);
        t.setGravity(Gravity.CENTER);
        t.setPadding(dp(12), dp(7), dp(12), dp(7));
        t.setBackground(press(round(on ? soft : surface, 999, on ? accent : line, 1.3f), rippleColor()));
        if (click != null) t.setOnClickListener(click);
        return t;
    }

    /** A weight: the number carries the line and the unit is a small suffix tucked against it. */
    public TextView amount(String number, String unit, float numSp, float unitSp, int numColor, int unitColor) {
        String full = number + "\u2009" + unit;
        android.text.SpannableString sp = new android.text.SpannableString(full);
        int from = number.length();
        sp.setSpan(new android.text.style.RelativeSizeSpan(unitSp / numSp), from, full.length(), android.text.Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        sp.setSpan(new android.text.style.ForegroundColorSpan(unitColor), from, full.length(), android.text.Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        TextView t = text("", numSp, numColor, true);
        t.setText(sp);
        t.setSingleLine(true);
        return t;
    }
    /** A button with its icon and label grouped in the middle, not pinned to an edge. */
    public LinearLayout button(String s, int iconRes, int style, View.OnClickListener click) {
        LinearLayout box = row();
        box.setGravity(Gravity.CENTER);
        box.setMinimumHeight(dp(50));
        box.setPadding(dp(16), 0, dp(16), 0);
        int textColor = style == 0 ? onAccent : (style == 3 ? danger : ink);
        int fill, strokeColor = 0;
        float strokeW = 0;
        if (style == 0) fill = accent;
        else if (style == 2) fill = danger;
        else { fill = Color.TRANSPARENT; strokeColor = style == 3 ? danger : line; strokeW = 1.4f; }
        box.setBackground(press(round(fill, 15, strokeColor, strokeW), style == 0 || style == 2 ? 0x33FFFFFF : rippleColor()));
        TextView label = text(s, 15.5f, textColor, true);
        label.setGravity(Gravity.CENTER);
        box.addView(label);
        if (iconRes != 0) {
            LinearLayout.LayoutParams ilp = new LinearLayout.LayoutParams(dp(19), dp(19));
            ilp.setMarginStart(dp(8));
            box.addView(icon(iconRes, textColor, 19), ilp);
        }
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(10);
        box.setLayoutParams(lp);
        if (click != null) box.setOnClickListener(click);
        return box;
    }

    public TextView iconButton(int res, int color, View.OnClickListener click) {
        TextView t = new TextView(act);
        t.setBackground(press(round(Color.TRANSPARENT, 20), rippleColor()));
        t.setGravity(Gravity.CENTER);
        Drawable ic = act.getResources().getDrawable(res, null).mutate();
        ic.setTint(color);
        int sz = dp(21);
        ic.setBounds(0, 0, sz, sz);
        t.setCompoundDrawablesRelative(ic, null, null, null);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(40), dp(40));
        t.setLayoutParams(lp);
        if (click != null) t.setOnClickListener(click);
        return t;
    }
    public TextView pill(String s, int fillColor, int textColor, int strokeColor) {
        TextView t = text(s, 11.5f, textColor, true);
        t.setSingleLine(true);
        t.setEllipsize(android.text.TextUtils.TruncateAt.END);
        t.setMaxWidth(dp(230));
        t.setGravity(Gravity.CENTER);
        t.setPadding(dp(10), dp(5), dp(10), dp(5));
        t.setBackground(round(fillColor, 999, strokeColor, strokeColor == 0 ? 0 : 1.2f));
        return t;
    }


    /** Wraps children onto new rows, right to left for RTL. Used for chips. */
    public static class Flow extends ViewGroup {
        private final int gap;
        private final boolean rtl;
        public Flow(Context c, int gapPx, boolean rtl) {
            super(c);
            this.gap = gapPx;
            this.rtl = rtl;
        }
        @Override protected void onMeasure(int wSpec, int hSpec) {
            int width = MeasureSpec.getSize(wSpec);
            if (MeasureSpec.getMode(wSpec) == MeasureSpec.UNSPECIFIED) width = 10000;
            int x = 0, y = 0, rowH = 0, maxW = 0;
            for (int i = 0; i < getChildCount(); i++) {
                View c = getChildAt(i);
                if (c.getVisibility() == GONE) continue;
                measureChild(c, MeasureSpec.makeMeasureSpec(width, MeasureSpec.AT_MOST),
                        MeasureSpec.makeMeasureSpec(0, MeasureSpec.UNSPECIFIED));
                int cw = c.getMeasuredWidth(), ch = c.getMeasuredHeight();
                if (x > 0 && x + cw > width) { x = 0; y += rowH + gap; rowH = 0; }
                x += cw + (x > 0 ? gap : 0);
                rowH = Math.max(rowH, ch);
                maxW = Math.max(maxW, x);
            }
            int h = getChildCount() == 0 ? 0 : y + rowH;
            setMeasuredDimension(MeasureSpec.getMode(wSpec) == MeasureSpec.UNSPECIFIED ? maxW : width, h);
        }
        @Override protected void onLayout(boolean changed, int l, int t, int r, int b) {
            int width = r - l;
            int x = 0, y = 0, rowH = 0;
            for (int i = 0; i < getChildCount(); i++) {
                View c = getChildAt(i);
                if (c.getVisibility() == GONE) continue;
                int cw = c.getMeasuredWidth(), ch = c.getMeasuredHeight();
                if (x > 0 && x + cw > width) { x = 0; y += rowH + gap; rowH = 0; }
                int left = rtl ? width - x - cw : x;
                c.layout(left, y, left + cw, y + ch);
                x += cw + gap;
                rowH = Math.max(rowH, ch);
            }
        }
    }

    /* ---------- snackbar ---------- */
    private View snackView;
    public void snackbar(FrameLayout host, String message) {
        if (host == null) return;
        if (snackView != null && snackView.getParent() == host) host.removeView(snackView);
        TextView t = text(message, 13f, dark ? Color.parseColor("#101A1B") : Color.parseColor("#EEF6F5"), false);
        t.setBackground(round(dark ? Color.parseColor("#DFE9EA") : Color.parseColor("#22302F"), 13));
        t.setPadding(dp(16), dp(13), dp(16), dp(13));
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.gravity = Gravity.BOTTOM;
        lp.leftMargin = dp(14); lp.rightMargin = dp(14); lp.bottomMargin = dp(88);
        t.setLayoutParams(lp);
        t.setElevation(dp(6));
        host.addView(t);
        snackView = t;
        t.setAlpha(0f);
        t.animate().alpha(1f).setDuration(140).start();
        final TextView view = t;
        t.postDelayed(new Runnable() {
            @Override public void run() {
                view.animate().alpha(0f).setDuration(220).withEndAction(new Runnable() {
                    @Override public void run() { ViewGroup p = (ViewGroup) view.getParent(); if (p != null) p.removeView(view); }
                }).start();
            }
        }, 4200);
    }

    /* ---------- bottom sheet ---------- */
    public class Sheet {
        public final Dialog dlg;
        public final LinearLayout body;
        private final LinearLayout root;
        private final ScrollView scroll;
        private boolean dismissed;
        private float dragStartY;
        private boolean dragging;

        public Sheet(String title) {
            dlg = new Dialog(act);
            dlg.requestWindowFeature(Window.FEATURE_NO_TITLE);
            root = column();
            root.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
            root.setBackground(topRound(surface, 26));
            root.setPadding(dp(16), dp(2), dp(16), dp(18));
            // handle
            View handle = new View(act);
            handle.setBackground(round(line, 2));
            LinearLayout.LayoutParams hl = new LinearLayout.LayoutParams(dp(36), dp(4));
            hl.gravity = Gravity.CENTER_HORIZONTAL;
            hl.topMargin = dp(4); hl.bottomMargin = dp(6);
            root.addView(handle, hl);
            // header
            LinearLayout head = row();
            TextView t = text(title, 16f, ink, true);
            LinearLayout.LayoutParams tl = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
            head.addView(t, tl);
            head.addView(iconButton(R.drawable.ic_close, ink2, new View.OnClickListener() {
                @Override public void onClick(View v) { dismiss(); }
            }));
            LinearLayout.LayoutParams headLp = matchWrap();
            headLp.bottomMargin = dp(6);
            root.addView(head, headLp);
            body = column();
            scroll = new ScrollView(act);
            scroll.setVerticalScrollBarEnabled(false);
            scroll.addView(body);
            root.addView(scroll, matchWrap());
            /* Drag the handle or the header down to close, and drag the body down when it is already
               scrolled to the top, which is what a bottom sheet is expected to do. */
            installDrag(handle);
            installDrag(head);
            installDrag(scroll, true);
            FrameLayout wrap = new FrameLayout(act);
            wrap.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
            View scrim = new View(act);
            scrim.setBackgroundColor(0x73000000);
            scrim.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) { dismiss(); }
            });
            wrap.addView(scrim, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            wrap.addView(root, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM));
            dlg.setContentView(wrap);
            dlg.setCanceledOnTouchOutside(true);
            Window w = dlg.getWindow();
            if (w != null) {
                w.setBackgroundDrawable(new ColorDrawable(Color.TRANSPARENT));
                w.setLayout(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
                w.setGravity(Gravity.BOTTOM);
                w.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
            }
            dlg.setOnDismissListener(new android.content.DialogInterface.OnDismissListener() {
                @Override public void onDismiss(android.content.DialogInterface d) { dismissed = true; if (onSheetClosed != null) onSheetClosed.run(); }
            });
        }

        public void add(View v) { body.addView(v); }
        public void add(View v, LinearLayout.LayoutParams lp) { body.addView(v, lp); }
        public void copy(String s) {
            TextView t = text(s, 13f, ink, false);
            LinearLayout.LayoutParams lp = matchWrap();
            lp.topMargin = dp(8);
            body.addView(t, lp);
        }
        public void dim(String s) {
            TextView t = text(s, 12.5f, ink2, false);
            LinearLayout.LayoutParams lp = matchWrap();
            lp.topMargin = dp(6);
            body.addView(t, lp);
        }
        public void section(String s) {
            TextView t = text(s, 13f, ink, true);
            LinearLayout.LayoutParams lp = matchWrap();
            lp.topMargin = dp(12);
            body.addView(t, lp);
        }
        public LinearLayout button(String s, int iconRes, int style, View.OnClickListener click) {
            LinearLayout t = Ui.this.button(s, iconRes, style, click);
            body.addView(t);
            return t;
        }
        public void space(int dp) {
            View v = new View(act);
            body.addView(v, new LinearLayout.LayoutParams(1, dp(dp)));
        }
        public boolean isShowing() { return dlg.isShowing() && !dismissed; }

        /** Swipe the sheet down to dismiss it, with the same end result as the close button. */
        private void installDrag(View anchor) { installDrag(anchor, false); }

        private void installDrag(View anchor, final boolean onlyFromTop) {
            anchor.setOnTouchListener(new View.OnTouchListener() {
                @Override public boolean onTouch(View v, android.view.MotionEvent e) {
                    switch (e.getActionMasked()) {
                        case android.view.MotionEvent.ACTION_DOWN:
                            dragStartY = e.getRawY();
                            dragging = false;
                            return false;
                        case android.view.MotionEvent.ACTION_MOVE: {
                            float dy = e.getRawY() - dragStartY;
                            if (!dragging) {
                                boolean atTop = !onlyFromTop || scroll.getScrollY() <= 0;
                                if (dy > dp(10) && atTop) dragging = true;
                                else if (dy < -dp(6)) return false;
                            }
                            if (dragging) {
                                root.setTranslationY(Math.max(0f, dy));
                                return true;
                            }
                            return false;
                        }
                        case android.view.MotionEvent.ACTION_UP:
                        case android.view.MotionEvent.ACTION_CANCEL: {
                            if (!dragging) return false;
                            dragging = false;
                            float dy = root.getTranslationY();
                            if (dy > Math.max(dp(90), root.getHeight() * 0.22f)) {
                                root.animate().translationY(root.getHeight()).setDuration(170)
                                    .withEndAction(new Runnable() {
                                        @Override public void run() { dismiss(); }
                                    }).start();
                            } else {
                                root.animate().translationY(0f).setDuration(150).start();
                            }
                            return true;
                        }
                    }
                    return false;
                }
            });
        }

        /** Where the sheet is scrolled to, so a rebuild with a new palette can put it back. */
        public int scrollY() { return scroll.getScrollY(); }

        /** Puts the sheet back at a position once it has been laid out, which is when the height is known. */
        public void scrollToAfterLayout(final int y) {
            if (y <= 0) return;
            scroll.getViewTreeObserver().addOnGlobalLayoutListener(new android.view.ViewTreeObserver.OnGlobalLayoutListener() {
                @Override public void onGlobalLayout() {
                    scroll.scrollTo(0, y);
                    if (scroll.getViewTreeObserver().isAlive()) scroll.getViewTreeObserver().removeOnGlobalLayoutListener(this);
                }
            });
        }
        public void show() {
            dlg.show();
            final android.util.DisplayMetrics dm = act.getResources().getDisplayMetrics();
            final int max = (int) (dm.heightPixels * 0.86f);
            root.getViewTreeObserver().addOnGlobalLayoutListener(new android.view.ViewTreeObserver.OnGlobalLayoutListener() {
                @Override public void onGlobalLayout() {
                    if (root.getHeight() <= 0) return;
                    if (root.getViewTreeObserver().isAlive())
                        root.getViewTreeObserver().removeOnGlobalLayoutListener(this);
                    if (root.getHeight() <= max) return;
                    int chrome = root.getHeight() - scroll.getHeight();
                    LinearLayout.LayoutParams lp = (LinearLayout.LayoutParams) scroll.getLayoutParams();
                    lp.height = Math.max(uiDp(160), max - chrome);
                    scroll.setLayoutParams(lp);
                }
            });
        }
        private int uiDp(float v) { return Math.round(v * d); }
        public void dismiss() { if (dlg.isShowing()) dlg.dismiss(); }
    }

    /** The activity sets this to refresh after any sheet closes. */
    public Runnable onSheetClosed;
}
