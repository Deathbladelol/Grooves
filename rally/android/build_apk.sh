#!/usr/bin/env bash
# Builds a signed, installable Dustline Rally APK without Gradle.
#
# Needs: Android SDK with build-tools, a platform (android-24+) and an NDK,
#        CMake 3.18+, Java (keytool), zip.
# Usage: android/build_apk.sh [abi ...]       (default: arm64-v8a armeabi-v7a x86_64)
# Env:   ANDROID_HOME / ANDROID_SDK_ROOT, ANDROID_NDK_HOME (optional overrides)
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"
OUT="$ROOT/build-android"
APK="$HERE/dustline-rally.apk"
MIN_SDK=24
TARGET_SDK=34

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
    -DANDROID_STL=c++_static -DCMAKE_BUILD_TYPE=Release >/dev/null
  cmake --build "$OUT/$abi" -j "$JOBS"
done

# 2) resources + manifest + assets
STAGE="$OUT/apk"
rm -rf "$STAGE"; mkdir -p "$STAGE/assets" "$STAGE/res"
cp "$ROOT/assets/font.ttf" "$ROOT"/assets/engine_*.wav "$STAGE/assets/"
"$BT/aapt2" compile --dir "$HERE/res" -o "$STAGE/res.zip"
"$BT/aapt2" link -o "$STAGE/unsigned.apk" -I "$PLATFORM_JAR" \
  --manifest "$HERE/AndroidManifest.xml" -A "$STAGE/assets" \
  --min-sdk-version $MIN_SDK --target-sdk-version $TARGET_SDK \
  "$STAGE/res.zip"

STRIP="$(ls "$NDK"/toolchains/llvm/prebuilt/*/bin/llvm-strip | head -n1)"
# 3) native libs (stored uncompressed so they can be mapped in place)
for abi in "${ABIS[@]}"; do
  mkdir -p "$STAGE/lib/$abi"
  "$STRIP" --strip-unneeded -o "$STAGE/lib/$abi/libmain.so" "$OUT/$abi/libmain.so"
done
(cd "$STAGE" && zip -q -0 -r unsigned.apk lib)

# 4) align + sign
"$BT/zipalign" -p -f 4 "$STAGE/unsigned.apk" "$STAGE/aligned.apk"
KS="$HERE/debug.keystore"
if [[ ! -f "$KS" ]]; then
  keytool -genkeypair -keystore "$KS" -storepass android -keypass android \
    -alias dustline -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=Dustline Rally Debug" >/dev/null 2>&1
fi
"$BT/apksigner" sign --ks "$KS" --ks-pass pass:android --key-pass pass:android \
  --ks-key-alias dustline --out "$APK" "$STAGE/aligned.apk"
"$BT/apksigner" verify "$APK"
echo "APK: $APK ($(du -h "$APK" | cut -f1))"
