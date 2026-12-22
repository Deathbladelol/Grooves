#!/usr/bin/env bash
# Builds a signed, installable Dustline Rally APK without Gradle.
#
# Needs: Android SDK with build-tools, a platform (android-24+), an NDK and a JDK (javac),
#        CMake 3.18+, Java (keytool), zip.
# Usage: android/build_apk.sh [abi ...]       (default: arm64-v8a armeabi-v7a x86_64)
# Env:   ANDROID_HOME / ANDROID_SDK_ROOT, ANDROID_NDK_HOME (optional overrides)
#        BUILD_NUMBER          release build number: becomes versionCode and the in-game update check (default 0 = local)
#        KEYSTORE, KEYSTORE_PASSWORD, KEY_ALIAS   signing key (default: android/debug.keystore, created if missing)
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"
OUT="$ROOT/build-android"
APK="$HERE/dustline-rally.apk"
MIN_SDK=24
TARGET_SDK=34
BUILD_NUMBER="${BUILD_NUMBER:-0}"
VERSION_CODE=$(( BUILD_NUMBER > 0 ? BUILD_NUMBER : 1 ))
VERSION_NAME="1.$BUILD_NUMBER"

SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
if [[ -z "$SDK" ]]; then
  for c in /opt/android-sdk "$HOME/Android/Sdk" "$HOME/Library/Android/sdk"; do
    [[ -d "$c" ]] && SDK="$c" && break
  done
fi
[[ -d "$SDK" ]] || { echo "Android SDK not found; set ANDROID_HOME" >&2; exit 1; }

NDK="${ANDROID_NDK_HOME:-}"
[[ -n "$NDK" ]] || NDK="$(ls -d "$SDK"/ndk/* 2>/dev/null | sort -V | tail -n1)"
[[ -f "$NDK/build/cmake/android.toolchain.cmake" ]] || { echo "NDK not found" >&2; exit 1; }

BT="$(ls -d "$SDK"/build-tools/* | sort -V | tail -n1)"
PLATFORM_JAR="$(ls -d "$SDK"/platforms/android-*/android.jar | sort -V | tail -n1)"
echo "SDK:   $SDK"
echo "NDK:   $NDK"
echo "Tools: $BT"
echo "JAR:   $PLATFORM_JAR"

ABIS=("$@")
[[ ${#ABIS[@]} -gt 0 ]] || ABIS=(arm64-v8a armeabi-v7a x86_64)
JOBS="$(nproc 2>/dev/null || echo 4)"

# 1) native library per ABI
for abi in "${ABIS[@]}"; do
  echo "== building libmain.so for $abi"
  cmake -S "$ROOT" -B "$OUT/$abi" \
    -DCMAKE_TOOLCHAIN_FILE="$NDK/build/cmake/android.toolchain.cmake" \
    -DANDROID_ABI="$abi" -DANDROID_PLATFORM="android-$MIN_SDK" \
    -DANDROID_STL=c++_static -DCMAKE_BUILD_TYPE=Release -DDUSTLINE_BUILD="$BUILD_NUMBER" >/dev/null
  cmake --build "$OUT/$abi" -j "$JOBS"
done

# 2) resources + manifest + assets
STAGE="$OUT/apk"
rm -rf "$STAGE"; mkdir -p "$STAGE/assets" "$STAGE/res"
cp "$ROOT/assets/font.ttf" "$ROOT/assets/ui.ttf" "$ROOT/assets/display.ttf" "$ROOT"/assets/engine_*.wav "$STAGE/assets/"
mkdir -p "$STAGE/assets/tex" "$STAGE/assets/models" "$STAGE/assets/people"; cp "$ROOT"/assets/people/*.hum "$STAGE/assets/people/"; cp "$ROOT"/assets/tex/*.jpg "$STAGE/assets/tex/"; cp "$ROOT"/assets/models/*.dlm "$STAGE/assets/models/"
"$BT/aapt2" compile --dir "$HERE/res" -o "$STAGE/res.zip"
"$BT/aapt2" link -o "$STAGE/unsigned.apk" -I "$PLATFORM_JAR" \
  --manifest "$HERE/AndroidManifest.xml" -A "$STAGE/assets" \
  --min-sdk-version $MIN_SDK --target-sdk-version $TARGET_SDK \
  --version-code "$VERSION_CODE" --version-name "$VERSION_NAME" --replace-version \
  "$STAGE/res.zip"

# Java side: the activity (NativeActivity + in-game updater), compiled to classes.dex
mkdir -p "$STAGE/classes"
javac -nowarn -Xlint:-options -source 8 -target 8 -bootclasspath "$PLATFORM_JAR" -classpath "$PLATFORM_JAR" \
  -d "$STAGE/classes" $(find "$HERE/java" -name '*.java')
rm -f "$STAGE/classes.jar"; (cd "$STAGE/classes" && zip -q -r ../classes.jar .)
"$BT/d8" --release --min-api $MIN_SDK --lib "$PLATFORM_JAR" --output "$STAGE" "$STAGE/classes.jar"
(cd "$STAGE" && zip -q unsigned.apk classes.dex)

STRIP="$(ls "$NDK"/toolchains/llvm/prebuilt/*/bin/llvm-strip | head -n1)"
# 3) native libs (stored uncompressed so they can be mapped in place)
for abi in "${ABIS[@]}"; do
  mkdir -p "$STAGE/lib/$abi"
  "$STRIP" --strip-unneeded -o "$STAGE/lib/$abi/libmain.so" "$OUT/$abi/libmain.so"
done
(cd "$STAGE" && zip -q -0 -r unsigned.apk lib)

# 4) align + sign
"$BT/zipalign" -p -f 4 "$STAGE/unsigned.apk" "$STAGE/aligned.apk"
KS="${KEYSTORE:-$HERE/debug.keystore}"
KS_PASS="${KEYSTORE_PASSWORD:-android}"
KS_ALIAS="${KEY_ALIAS:-dustline}"
if [[ ! -f "$KS" ]]; then
  keytool -genkeypair -keystore "$KS" -storepass "$KS_PASS" -keypass "$KS_PASS" \
    -alias "$KS_ALIAS" -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=Dustline Rally" >/dev/null 2>&1
fi
KS_PASS="$KS_PASS" "$BT/apksigner" sign --ks "$KS" --ks-pass env:KS_PASS --key-pass env:KS_PASS \
  --ks-key-alias "$KS_ALIAS" --out "$APK" "$STAGE/aligned.apk"
"$BT/apksigner" verify "$APK"
echo "APK: $APK ($(du -h "$APK" | cut -f1))"
