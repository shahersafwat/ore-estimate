# تقدير الخام (native) — build notes

Package `com.loader.ore`, label «تقدير الخام». Plain Java + framework views, no AndroidX,
no Gradle: `build.sh` drives aapt2 → javac → d8 → zipalign → apksigner directly.

    ./build.sh <versionCode> <versionName>      # e.g. ./build.sh 44 1.9.9

Output: `out/ore-native.apk`.

## What build.sh expects (download once, ~260 MB)

    ~/sdk/jdk              Temurin JDK 17 (javac; the system java is a JRE without javac)
    ~/sdk/bt/android-14    build-tools 34.0.0   https://dl.google.com/android/repository/build-tools_r34-linux.zip
    ~/sdk/plat/android-35  android.jar          https://dl.google.com/android/repository/platform-35_r01.zip
    ~/sdk/ks/*.jks         the signing key, passed through ORE_KS / ORE_ALIAS / ORE_KSP

The key is NOT in this repository on purpose. Every build of this package must use the same key,
otherwise Android refuses to update the installed app. Keep the .jks and its password somewhere durable.

Two keys have been used over the life of the package:

    com.shaher.ore (WebView line, up to 1.0.24)   ~/sdk/ks/ore-native.jks, alias "ore"
    com.loader.ore (native line, 1.9.0 onward)   ~/sdk/ks/ore-debug.jks, alias "androiddebugkey"

The native line installs over the shipped app, so it is signed with that package's debug key:

    ORE_KS=$HOME/sdk/ks/ore-debug.jks ORE_ALIAS=androiddebugkey ORE_KSP=android ./build.sh 44 1.9.9

## Layout

    src/com/loader/ore/Json.java          minimal JSON reader/writer
    src/com/loader/ore/State.java         the whole estimate: lists, rows, totals, name matching, formatting
    src/com/loader/ore/Excel.java         workbook writer + reader, and the import that replaces everything
    src/com/loader/ore/Ui.java            palette, widgets, wrapping Flow container, bottom sheet
    src/com/loader/ore/TileMetrics.java   row geometry shared by the three tabs
    src/com/loader/ore/MainActivity.java  three tabs, entry form, every sheet, export/import/share
    src/com/loader/ore/ShareProvider.java tiny content provider for handing files to the share sheet
    res/                                  manifest resources, vector icons, launcher icon layers
    res/mipmap-*/ic_launcher_foreground.png + ic_launcher_monochrome.png
                                          the adaptive launcher icon: 108dp canvas, art inside the
                                          66dp safe circle, dark surround grown from the art's own
                                          edges; the monochrome layer is the Android 13 themed icon
    assets/fonts/IBMPlexSansArabic-*.ttf  the bundled UI font (Regular / Medium / Bold)
    test/                                 JVM tests: TestCore, TestBugs, TestSeeds, TestImport

`build.sh` packs `assets/` into the APK with `aapt2 link -A`.

## Tests (no device needed)

    javac -encoding UTF-8 -d /tmp/tc src/com/loader/ore/Json.java src/com/loader/ore/State.java \
          src/com/loader/ore/Excel.java test/TestCore.java test/TestBugs.java test/TestSeeds.java \
          test/TestImport.java
    for t in TestCore TestBugs TestSeeds TestImport; do java -cp /tmp/tc $t; done

`-encoding UTF-8` is required: the sources and the tests carry Arabic literals. TestImport builds
its own workbook through `Excel`, so it needs no external file.

## Data

One JSON blob in SharedPreferences `ledger` key `rows`; the daily backup slot lives in prefs `bk`
(`bk:last`, `bk-at`, `bk-corrupt-at`). Rows reference lists by id, so renaming never breaks an entry.
Totals are always computed from the rows. The store is the same one the WebView build used, so an
existing install keeps its records.

## Excel

Same six sheets as the HTML app: one per ore type in the bench-block layout, then التفاصيل,
الإجماليات, الجودة (only when a row has a quality), الإعدادات. Strings are written inline
(`t="inlineStr"`), so no sharedStrings part; SheetJS and openpyxl both read it.
Import reads التفاصيل (column 0 = الميدان, column 1 = نوع الخام) and الإعدادات, then replaces
the whole state — the same contract as the HTML app, except the HTML app has those two columns
swapped on import.
