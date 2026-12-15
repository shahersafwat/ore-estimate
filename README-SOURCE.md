# تقدير الخام — Ore Estimate

Offline Android app for recording ore production per ميدان العمل / worker / ore type / quality / tonnage, with totals, Excel export and import.
The whole UI is a WebView page (`assets/`) hosted by a small Java shell (`classes.dex`).

Current version: **1.9.5, versionCode 15** (`APP_BUILD` in `assets/app-core.js`).

## Layout

    assets/            the app itself
      index.html       markup + inline SVG icons
      styles.css       all styling (light/dark, accent themes)
      app-core.js      state, storage, totals, name matching
      app-ui.js        bench tab, area cards, sheets, replace/merge flows
      app-settings.js  settings screen, lists management, backup, app share
      app-export.js    Excel build/export/share, import, boot
      xlsx.full.min.js SheetJS
      NotoSansArabicUI-*.ttf
    res-src/           Android resources (manifest, strings incl. Arabic launcher label, icons)
    classes.dex        the Java shell: WebView host + the JS bridge (see below)
    build-sign.sh      build + align + sign an APK
    test/              puppeteer harness and screenshot scripts

## Building

`build-sign.sh <versionCode> <versionName>` needs an Android build-tools + platform tree and a keystore:

    ANDROID_BUILD_TOOLS=/path/to/build-tools ANDROID_PLATFORM=/path/to/platform-35 \
    KEYSTORE=/path/to/your.keystore KEYSTORE_PASS=... KEYSTORE_ALIAS=... \
    ./build-sign.sh 15 1.9.5

The keystore is **not** in this repository, and neither are the SDK tools. Any release keystore works as long as it stays the same across updates (Android refuses an update signed with a different key).

## The native shell (`classes.dex`)

`classes.dex` is a binary. Treat it as source of truth, but do not expect to rebuild it from Java sources: it is the work-hours app's shell with a handful of methods hand-added over time. The bridge class is `com.loader.workhours.MainActivity$Bridge` and exposes, among others:

    read() / store(json)              the saved state (SharedPreferences "rows")
    readKey / storeKey / removeKey    the daily backup slot (separate prefs file)
    saveExport(b64,name,mime)         write a workbook into Downloads, returns JSON {name,folder,uri}
    saveExportReplace(b64,name,mime)  same, but deletes any existing Downloads file with that
                                      display name and relative path "Download/" first, so the
                                      same name is replaced instead of becoming "name (2).xlsx"
    shareUri(uri,name,subject)        share a content:// URI (the one MediaStore actually stored)
    shareSaved(name)                  legacy: look a saved file up by name and share it
    shareApkDirect / shareApk         share the running APK
    openUrl / openUrlPkg              open a link, optionally in a specific package
    appVersion / deviceInfo           "1.9.5" and "sdk=34 MODEL"
    pickFile / pickWorkbook           import a workbook chosen by the user

Patch recipe (baksmali/smali 2.5.2, jars not included):

    java -jar baksmali.jar d classes.dex -o /tmp/sm
    # edit /tmp/sm/com/loader/workhours/MainActivity$Bridge.smali
    java -jar smali.jar a /tmp/sm -o classes.dex

## Tests

`test/verify.mjs` drives the real page in headless Chrome against the files unpacked from a built APK (it stubs the bridge). It covers entry, areas, edit/delete, totals, Excel export and import, persistence, the duplicate-name warning, the replace-quantity flow, the save guard, duplicate merging and the export button.

    unzip -q -o app.apk "assets/*" -d /tmp/apk-assets && mv /tmp/apk-assets/assets/* /tmp/apk-assets/
    node test/verify.mjs          # needs puppeteer-core + a Chrome binary

`test/shots*.mjs` produce the light/dark screenshots used for review.

## Notes

- Fully offline; all data lives in the WebView's localStorage plus one daily backup slot in SharedPreferences.
- Arabic RTL UI, Arabic-Indic digits, sized for a typical 6.6-inch phone.
- Credit line «تصميم التطبيق: المهندس شاهر صفوت» and the «مشاركة التطبيق» / «تواصل» tiles are part of the product.
