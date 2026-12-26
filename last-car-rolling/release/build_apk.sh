#!/bin/bash
# Builds the signed APK: BUILD_NUMBER=101 GODOT=... KEYSTORE=... KEYSTORE_USER=... KEYSTORE_PASSWORD=... build_apk.sh OUT.apk
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=$(realpath -m "$1"); N=${BUILD_NUMBER:-0}
cp project.godot export_presets.cfg "${TMPDIR:-/tmp}/"
trap 'cp "${TMPDIR:-/tmp}/project.godot" "${TMPDIR:-/tmp}/export_presets.cfg" .' EXIT
if [ "$N" -gt 0 ]; then # stamped so the game knows which build it is
	sed -i "s/^config\/build_number=.*/config\/build_number=$N/" project.godot
	sed -i "s/^version\/code=.*/version\/code=$N/" export_presets.cfg
fi
export GODOT_ANDROID_KEYSTORE_RELEASE_PATH=$KEYSTORE GODOT_ANDROID_KEYSTORE_RELEASE_USER=$KEYSTORE_USER GODOT_ANDROID_KEYSTORE_RELEASE_PASSWORD=$KEYSTORE_PASSWORD
mkdir -p "$(dirname "$OUT")"; rm -f "$OUT"
"$GODOT" --headless --path . --import > /dev/null 2>&1 || true
"$GODOT" --headless --path . --export-release Android "$OUT" 2>&1 | grep -iE 'error|warn' || true
test -s "$OUT"
