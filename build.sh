#!/bin/bash
set -e
R="$(cd "$(dirname "$0")" && pwd)"
SDK=$HOME/sdk
BT=$SDK/bt/android-14
JAVA=$SDK/jdk/bin
AJAR=$SDK/plat/android-35/android.jar
# The signing key can be swapped from the environment (the update over the old app uses its debug key).
KS=${ORE_KS:-$SDK/ks/ore-native.jks}
ALIAS=${ORE_ALIAS:-ore}
KSP=${ORE_KSP:-$(cat $SDK/ks/pass.txt)}
VC=${1:-1}; VN=${2:-1.0.0}
OUT=$R/out
rm -rf "$OUT"; mkdir -p "$OUT/classes" "$OUT/dex" "$OUT/gen"
python3 - "$R/AndroidManifest.xml" "$OUT/AndroidManifest.xml" "$VC" "$VN" <<'PY'
import sys,re
src,dst,vc,vn=sys.argv[1:5]
s=open(src,encoding='utf-8').read()
s=re.sub(r'android:versionCode="\d+"','android:versionCode="%s"'%vc,s)
s=re.sub(r'android:versionName="[^"]*"','android:versionName="%s"'%vn,s)
open(dst,'w',encoding='utf-8').write(s)
PY
echo "== aapt2 compile/link"
$BT/aapt2 compile --dir "$R/res" -o "$OUT/res.zip"
$BT/aapt2 link -o "$OUT/base.apk" -I "$AJAR" --manifest "$OUT/AndroidManifest.xml" \
  -A "$R/assets" \
  -R "$OUT/res.zip" --java "$OUT/gen" --min-sdk-version 24 --target-sdk-version 34 --auto-add-overlay
echo "== javac"
find "$R/src" "$OUT/gen" -name '*.java' > "$OUT/sources.txt"
if ! $JAVA/javac -nowarn -encoding UTF-8 -source 11 -target 11 -classpath "$AJAR" -d "$OUT/classes" @"$OUT/sources.txt" > "$OUT/javac.log" 2>&1; then
  grep -v "^Note:" "$OUT/javac.log" | head -40
  echo "JAVAC FAILED"; exit 1
fi
grep -v "^Note:" "$OUT/javac.log" | head -5 || true
echo "== d8"
find "$OUT/classes" -name '*.class' > "$OUT/classlist.txt"
$BT/d8 --lib "$AJAR" --min-api 24 --output "$OUT/dex" @"$OUT/classlist.txt" 2>&1 | tail -5
echo "== package"
cp "$OUT/base.apk" "$OUT/unsigned.apk"
(cd "$OUT/dex" && zip -q "$OUT/unsigned.apk" classes.dex)
$BT/zipalign -f -p 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"
$BT/apksigner sign --ks "$KS" --ks-key-alias $ALIAS --ks-pass "pass:$KSP" --key-pass "pass:$KSP" \
  --out "$OUT/ore-native.apk" "$OUT/aligned.apk"
$BT/apksigner verify --print-certs "$OUT/ore-native.apk" | head -4
ls -la "$OUT/ore-native.apk"
