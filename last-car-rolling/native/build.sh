#!/bin/bash
# Usage: native/build.sh GODOT_CPP_DIR ZIG_PYTHON linux|windows|macos-arm|macos-x86|android
# Cross-compiles the soft-body library with zig (pip install ziglang).
set -e
CPP=$1; PY=$2; T=$3; HERE=$(cd "$(dirname "$0")" && pwd); OUT=$HERE/../addons/softcar; O=$CPP/obj-$T; mkdir -p "$O"
case $T in linux) Z=x86_64-linux-gnu.2.28; L=libsoftcar.linux.x86_64.so;; windows) Z=x86_64-windows-gnu; L=softcar.windows.x86_64.dll;; macos-arm) Z=aarch64-macos.11.0; L=mac-arm.dylib;; macos-x86) Z=x86_64-macos.11.0; L=mac-x86.dylib;;
	android) L=libsoftcar.android.arm64.so;; esac
[ -d "$CPP/gen/src" ] || (cd "$CPP" && python3 - <<'P'
import json, build_profile, binding_generator
json.dump({"enabled_classes": ["RefCounted", "Engine", "OS", "ClassDB", "AudioStream", "AudioStreamPlayback"]}, open("prof.json", "w"))
api = build_profile.generate_trimmed_api("gdextension/extension_api.json", "prof.json") if hasattr(build_profile, "generate_trimmed_api") else json.load(open("gdextension/extension_api.json"))
full = {c["name"]: c for c in json.load(open("gdextension/extension_api.json"))["classes"]}
for c in api["classes"]: # the trimmer wrongly drops the audio callback
    if c["name"] == "AudioStreamPlayback" and not any(m["name"] == "_mix" for m in c["methods"]):
        c["methods"].append(next(m for m in full[c["name"]]["methods"] if m["name"] == "_mix"))
json.dump(api, open("api.json", "w"))
binding_generator.generate_bindings("api.json", True, "64", "single", ".")
P
)
CXX="$PY -m ziglang c++ -target $Z"
# Android needs Google's compiler: set NDK=/path/to/android-ndk
[ $T = android ] && CXX="$NDK/toolchains/llvm/prebuilt/linux-x86_64/bin/aarch64-linux-android24-clang++"
F="-std=c++17 -O3 -ffast-math -fno-exceptions -fvisibility=hidden -fPIC -w -DTHREADS_ENABLED -DNDEBUG -I$CPP/include -I$CPP/gen/include -I$CPP/gdextension"
case $T in linux|windows|macos-x86) F="$F -mcpu=x86_64_v2";; android) F="$F -DANDROID_ENABLED";; esac
find "$CPP/src" "$CPP/gen/src" "$HERE/src" -name '*.cpp' | while read -r f; do o=$O/$(echo "$f" | md5sum | cut -c1-12).o; case $f in "$HERE"*) rm -f "$o";; esac; [ "$o" -nt "$f" ] || echo "$f $o"; done |
	xargs -r -P "${JOBS:-4}" -L1 sh -c "$CXX $F -c \$0 -o \$1"
X=; [ $T = linux ] && X="-z nodelete"   # its exit handlers must outlive dlclose
[ $T = android ] && X="-static-libstdc++ -Wl,-z,max-page-size=16384 -Wl,--no-undefined -llog"
$CXX -shared -s $X -o "$OUT/$L" "$O"/*.o
