# تقدير الخام

تطبيق أندرويد أصلي (Java) لحساب تقدير إنتاج الخام: تسجيل الكميات لكل ميدان، حساب الإجماليات، وتصدير البيانات إلى Excel.

- الحزمة `com.loader.ore`، يعمل بدون إنترنت، minSdk 24 / target 34.
- ثلاث تبويبات: «تسجيل الخام»، «ميادين العمل»، «الإجماليات».
- أنواع الخام والميادين قوائم قابلة للتعديل، والصفوف مرتبطة بالقائمة بالمعرّف، فتغيير الاسم مايبوّظش التقدير.
- تصدير Excel بستة شيتات: شيت لكل نوع خام في شكل البلوكات، وبعدهم التفاصيل والإجماليات والجودة والإعدادات.
- استيراد يقرأ شيتي التفاصيل والإعدادات ويستبدل الحالة كلها.
- نسخة احتياطية يومية تلقائية، ومشاركة الملف من التطبيق.

## التحميل

آخر نسخة وملف الـ APK: [Releases](https://github.com/shahersafwat/ore-estimate/releases)

## البناء

مفيش Gradle ولا AndroidX: `build.sh` بيشغّل aapt2 ثم javac ثم d8 ثم zipalign ثم apksigner.

    ./build.sh <versionCode> <versionName>      # مثال: ./build.sh 44 1.9.9

الناتج `out/ore-native.apk`. متطلبات الـ SDK وترتيب المسارات في [BUILD.md](BUILD.md).
مفتاح التوقيع مش موجود في الريبو، وكل بناء لنفس الحزمة لازم يستخدم نفس المفتاح عشان التحديث يتركّب فوق القديم.

## الاختبارات

اختبارات JVM من غير جهاز (TestCore و TestBugs و TestSeeds و TestImport)، طريقة تشغيلها في [BUILD.md](BUILD.md).

---

# Ore Estimate

Native Android app (plain Java, framework views, no Gradle) for daily ore production estimates.

- Package `com.loader.ore`, works offline, minSdk 24 / target 34.
- Three tabs: ore entry, work sites, totals.
- Ore types and sites are editable lists; rows reference lists by id, so renaming never breaks an estimate.
- Excel export with six sheets: one per ore type in the bench-block layout, then Details, Totals, Quality and Settings.
- Import reads the Details and Settings sheets and replaces the whole state.
- Automatic daily backup; share the exported file from the app.

## Download

Latest release and APK: [Releases](https://github.com/shahersafwat/ore-estimate/releases)

## Build

No Gradle, no AndroidX: `build.sh` drives aapt2, javac, d8, zipalign and apksigner directly.

    ./build.sh <versionCode> <versionName>      # e.g. ./build.sh 44 1.9.9

Output is `out/ore-native.apk`. The SDK layout and the JVM tests are in [BUILD.md](BUILD.md).
The signing key is not in this repository, and every build of this package must use the same key so an update installs over the old app.

---

## الترخيص / License

MIT — شوف [LICENSE](LICENSE) / see [LICENSE](LICENSE).
