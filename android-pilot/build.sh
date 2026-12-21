#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
: "${ANDROID_SDK_ROOT:?Set ANDROID_SDK_ROOT}"
: "${SMNM_SIGNING_KEY:?Path to a dedicated pilot keystore}"
: "${SMNM_SIGNING_PASSWORD:?Signing secret supplied via environment}"
tools="${ANDROID_BUILD_TOOLS:-$ANDROID_SDK_ROOT/build-tools/35.0.0}"
jar="$ANDROID_SDK_ROOT/platforms/android-35/android.jar"
out="${SMNM_BUILD_DIR:-$PWD/out}"
mkdir -p "$out"; out="$(realpath "$out")"
mkdir -p "$out/classes" "$out/dex"
natural="${SMNM_COUNTRIES:-$out/countries.json}"
if [[ ! -s "$natural" ]]; then
  curl --fail --location --silent --show-error --max-time 45 \
    https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_110m_admin_0_countries.geojson -o "$natural"
fi
python3 prepare-assets.py "$natural" "$out/assets"
"$tools/aapt2" compile --dir res -o "$out/res.zip"
"$tools/aapt2" link --manifest AndroidManifest.xml -I "$jar" -A "$out/assets" -o "$out/unsigned.apk" "$out/res.zip"
mapfile -t sources < <(find src -name '*.java' | sort)
if [[ -n "${ECJ_JAR:-}" ]]; then
  java -jar "$ECJ_JAR" -source 1.8 -target 1.8 -encoding UTF-8 -proc:none -classpath "$jar" -d "$out/classes" "${sources[@]}"
else
  javac --release 8 -encoding UTF-8 -classpath "$jar" -d "$out/classes" "${sources[@]}"
fi
mapfile -t classes < <(find "$out/classes" -name '*.class' | sort)
"$tools/d8" --min-api 23 --lib "$jar" --output "$out/dex" "${classes[@]}"
(cd "$out/dex" && zip -q -u "$out/unsigned.apk" classes.dex)
"$tools/zipalign" -f 4 "$out/unsigned.apk" "$out/aligned.apk"
apk="$out/SMNM-Android-Piloto-0.1.1.apk"
"$tools/apksigner" sign --ks "$SMNM_SIGNING_KEY" --ks-key-alias smnm-pilot --ks-pass env:SMNM_SIGNING_PASSWORD --out "$apk" "$out/aligned.apk"
"$tools/apksigner" verify --verbose --print-certs "$apk"
"$tools/zipalign" -c 4 "$apk"
"$tools/aapt2" dump badging "$apk" | head -15
(cd "$out" && sha256sum "$(basename "$apk")" > SHA256.txt)
