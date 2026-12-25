#!/usr/bin/env bash
# Compile, dex, package and sign. Output: work/dist/RaceDash-<version>-Atto3-Extended.apk
# KEYS must name the folder that holds racedash-release.p12 and keystore-password.txt.
set -euo pipefail
cd "$(dirname "$0")/.."
export LC_ALL=C.UTF-8
unset JAVA_TOOL_OPTIONS _JAVA_OPTIONS
: "${KEYS:?set KEYS to the folder with racedash-release.p12 and keystore-password.txt}"
# Never generate a key here: an APK signed with a new key cannot update an installed one.
[ -f "$KEYS/racedash-release.p12" ] || { echo "no racedash-release.p12 in $KEYS" >&2; exit 1; }

python3 tools/patch_activity.py
python3 tools/patch_manifest.py
version=$(sed -n "s/.*versionName: '\(.*\)'/\1/p" work/apk/apktool.yml)
rm -rf work/classes; mkdir -p work/classes work/dist
javac -nowarn -g --release 8 -encoding UTF-8 -cp work/lib/app.jar:work/lib/android-all.jar -d work/classes java/com/custom/obd2scanner/*.java
java -cp work/lib/dx.jar com.android.dx.command.Main --dex --min-sdk-version=26 --output=work/apk/classes7.dex work/classes
java -jar work/lib/apktool.jar b -f work/apk -o work/raw.apk
zipalign -f -p 4 work/raw.apk work/aligned.apk
out="work/dist/RaceDash-$version-Atto3-Extended.apk"
apksigner sign --ks "$KEYS/racedash-release.p12" --ks-pass "file:$KEYS/keystore-password.txt" --out "$out" work/aligned.apk
apksigner verify --print-certs "$out" | grep SHA-256
echo "$out"
