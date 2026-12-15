#!/usr/bin/env bash
# Build, align and sign the ore-estimate APK from this tree.
#   ./build-sign.sh <versionCode> <versionName>
set -euo pipefail
cd "$(dirname "$0")"
CODE="${1:?usage: build-sign.sh <versionCode> <versionName>}"
NAME="${2:?usage: build-sign.sh <versionCode> <versionName>}"
SDK="${ANDROID_BUILD_TOOLS:-$(pwd)/../tools/android-14}"
PLATFORM="${ANDROID_PLATFORM:-$(pwd)/../tools/android-35}"
KS="${KEYSTORE:?set KEYSTORE to the signing keystore path}"
KS_PASS="${KEYSTORE_PASS:?set KEYSTORE_PASS to the keystore password}"
KS_ALIAS="${KEYSTORE_ALIAS:-androiddebugkey}"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

"$SDK/aapt2" compile --dir res-src/res -o "$WORK/compiled.zip"
"$SDK/aapt2" link -o "$WORK/base.apk" -I "$PLATFORM/android.jar" \
  --manifest res-src/AndroidManifest.xml --min-sdk-version 23 --target-sdk-version 34 \
  --version-code "$CODE" --version-name "$NAME" "$WORK/compiled.zip"
mkdir -p "$WORK/apk"
( cd "$WORK/apk" && unzip -q -o "$WORK/base.apk" 'AndroidManifest.xml' 'resources.arsc' 'res/*' )
cp classes.dex "$WORK/apk/classes.dex"
cp -r assets "$WORK/apk/assets"

python3 - "$WORK/apk" "$WORK/repacked.apk" <<'PY'
import sys, zipfile, os
root, out = sys.argv[1], sys.argv[2]
stored = {'resources.arsc'}
res = []
for dirpath, dirs, files in os.walk(os.path.join(root,'res')):
    for f in sorted(files):
        res.append(os.path.relpath(os.path.join(dirpath,f),root))
assets = []
for dirpath, dirs, files in os.walk(os.path.join(root,'assets')):
    for f in sorted(files):
        assets.append(os.path.relpath(os.path.join(dirpath,f),root))
order = ['AndroidManifest.xml'] + sorted(res) + ['resources.arsc','classes.dex'] + sorted(assets)
with zipfile.ZipFile(out,'w') as z:
    for rel in order:
        zi = zipfile.ZipInfo(rel, date_time=(1980,1,1,2,0,0))
        zi.compress_type = zipfile.ZIP_STORED if (rel in stored or rel.endswith('.png')) else zipfile.ZIP_DEFLATED
        zi.external_attr = 0o644 << 16
        z.writestr(zi, open(os.path.join(root,rel),'rb').read())
print('repacked', out, len(order), 'entries')
PY

"$SDK/zipalign" -f -p 4 "$WORK/repacked.apk" "$WORK/aligned.apk"
OUT="/downloads/ore-estimate-v${NAME}-build${CODE}-tmp.apk"
"$SDK/apksigner" sign --ks "$KS" --ks-pass "pass:$KS_PASS" --ks-key-alias "$KS_ALIAS" --out "$OUT" "$WORK/aligned.apk"
rm -f "$OUT.idsig"
H=$(sha256sum "$OUT" | cut -c1-8)
FINAL="/downloads/ore-estimate-v${NAME}-build${CODE}-${H}.apk"
mv "$OUT" "$FINAL"
echo "== built: $FINAL"
stat -c 'size: %s bytes' "$FINAL"
sha256sum "$FINAL"
"$SDK/aapt2" dump badging "$FINAL" | head -3
"$SDK/apksigner" verify --print-certs "$FINAL" | head -3
"$SDK/apksigner" verify -v "$FINAL" | head -4
"$SDK/zipalign" -c 4 "$FINAL" && echo "alignment: OK"
unzip -tq "$FINAL" | tail -1
