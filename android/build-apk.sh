#!/usr/bin/env bash
set -euo pipefail
base="$(cd "$(dirname "$0")/.." && pwd)"
: "${ANDROID_PLATFORM_JAR:?Set the path to Android SDK android.jar}"
: "${ANDROID_BUILD_TOOLS:?Set the Android SDK build tools folder}"
: "${GRAVIDADE_KEYSTORE:?Set the APK signing key store}"
: "${GRAVIDADE_KEY_PASSWORD:?Set the signing password in the environment}"
out="${1:-$base/Gravidade-2.0.apk}"
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/classes" "$tmp/dex" "$tmp/assets/dist"
cp "$base"/dist/{index.html,app.css,app.js,ui.js,catalog.js,progress.js,sky.js,skills.js,skills.css,emom.css,emom.js,marca.svg,sora.woff2,sora-license.txt} "$tmp/assets/dist/"
javac --release 8 -classpath "$ANDROID_PLATFORM_JAR" -d "$tmp/classes" $(find "$base/android/src" -name '*.java')
"$ANDROID_BUILD_TOOLS/d8" --release --min-api 26 --lib "$ANDROID_PLATFORM_JAR" --output "$tmp/dex" $(find "$tmp/classes" -name '*.class')
"$ANDROID_BUILD_TOOLS/aapt2" compile --dir "$base/android/res" -o "$tmp/res.zip"
"$ANDROID_BUILD_TOOLS/aapt2" link -I "$ANDROID_PLATFORM_JAR" --manifest "$base/android/AndroidManifest.xml" -A "$tmp/assets" -o "$tmp/raw.apk" "$tmp/res.zip"
(cd "$tmp/dex" && zip -q "$tmp/raw.apk" classes.dex)
"$ANDROID_BUILD_TOOLS/zipalign" -f -p 4 "$tmp/raw.apk" "$tmp/aligned.apk"
"$ANDROID_BUILD_TOOLS/apksigner" sign --ks "$GRAVIDADE_KEYSTORE" --ks-key-alias gravidade --ks-pass env:GRAVIDADE_KEY_PASSWORD --out "$out" "$tmp/aligned.apk"
"$ANDROID_BUILD_TOOLS/apksigner" verify --verbose "$out"
"$ANDROID_BUILD_TOOLS/zipalign" -c -p 4 "$out"
