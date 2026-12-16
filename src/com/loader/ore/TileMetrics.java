package com.loader.ore;

/**
 * The tile's arithmetic, kept in one place and free of Android types so the app and the measurement
 * harness can compute the same numbers from the same inputs.
 *
 * The rule: a tile is its own content, added up. The label's height comes from the font metrics of the
 * very paint that draws it, times the number of lines it takes at the width it will be drawn at, plus
 * the line spacing set on it. Then the icon box and the paddings go on top. No constant, and no height
 * carried over from an earlier measure pass.
 */
public final class TileMetrics {

    private TileMetrics() {}

    /** One line of text: the font's own ascent to descent, plus the extra line spacing it carries. */
    public static int lineHeight(int ascent, int descent, int lineGapPx) {
        return (descent - ascent) + lineGapPx;
    }

    /** The whole label block: one line, times the lines it is drawn in. */
    public static int labelHeight(int ascent, int descent, int lineGapPx, int lines) {
        return lineHeight(ascent, descent, lineGapPx) * lines;
    }

    /** The tile: padding above, the icon box, the gap under it, the label block, padding below. */
    public static int tileHeight(int padTop, int iconBox, int gap, int labelH, int padBottom) {
        return padTop + iconBox + gap + labelH + padBottom;
    }
}
