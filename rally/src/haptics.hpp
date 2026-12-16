// Dustline Rally - rumble: gamepad motors on desktop, the phone's vibrator on Android, navigator.vibrate in browsers.
#pragma once

#include "raylib.h"

#if defined(__ANDROID__)
#include <android_native_app_glue.h>
#include <jni.h>
extern "C" struct android_app* GetAndroidApp(void);
#endif
#if defined(__EMSCRIPTEN__)
#include <emscripten/emscripten.h>
#endif

namespace rally {

class Haptics {
public:
    // A short buzz for an event (impact, landing, bang). strength 0..1.
    void Pulse(float strength, float seconds, bool pad, bool phone) {
        if (strength <= 0.02f) return;
        if (pad) SetGamepadVibration(0, strength, strength * 0.7f, seconds);
        if (phone && GetTime() - lastPhone > 0.12) {
            lastPhone = GetTime();
            PhoneVibrate((int)(seconds * 1000.0f * (0.4f + 0.6f * strength)));
        }
    }
    // Continuous texture from the road and the engine (gamepads only; phones would just buzz constantly).
    void Rumble(float low, float high, bool pad) {
        if (!pad || GetTime() - lastPad < 0.09) return;
        lastPad = GetTime();
        if (low > 0.02f || high > 0.02f) SetGamepadVibration(0, low, high, 0.12f);
    }

private:
    double lastPhone = -1, lastPad = -1;

    void PhoneVibrate(int ms) {
        if (ms <= 0) return;
#if defined(__ANDROID__)
        struct android_app* app = GetAndroidApp();
        if (!app || !app->activity) return;
        JavaVM* vm = app->activity->vm;
        JNIEnv* env = nullptr;
        if (vm->GetEnv((void**)&env, JNI_VERSION_1_6) != JNI_OK && vm->AttachCurrentThread(&env, nullptr) != JNI_OK) return;
        if (!vibrator && !failed) {
            jobject act = app->activity->clazz;
            jclass ctx = env->FindClass("android/content/Context");
            jfieldID fid = ctx ? env->GetStaticFieldID(ctx, "VIBRATOR_SERVICE", "Ljava/lang/String;") : nullptr;
            jobject name = fid ? env->GetStaticObjectField(ctx, fid) : nullptr;
            jclass actCls = env->GetObjectClass(act);
            jmethodID gss = env->GetMethodID(actCls, "getSystemService", "(Ljava/lang/String;)Ljava/lang/Object;");
            jobject v = (name && gss) ? env->CallObjectMethod(act, gss, name) : nullptr;
            if (env->ExceptionCheck()) env->ExceptionClear();
            if (v) {
                vibrator = env->NewGlobalRef(v);
                jclass vc = env->GetObjectClass(v);
                vibrate = env->GetMethodID(vc, "vibrate", "(J)V");
                if (env->ExceptionCheck()) { env->ExceptionClear(); vibrate = nullptr; }
            }
            if (!vibrator) { failed = true; }
        }
        if (vibrator && vibrate) {
            env->CallVoidMethod(vibrator, vibrate, (jlong)ms);
            if (env->ExceptionCheck()) env->ExceptionClear();
        }
#elif defined(__EMSCRIPTEN__)
        EM_ASM({ if (navigator.vibrate) navigator.vibrate($0); }, ms);
#else
        (void)ms;
#endif
    }
#if defined(__ANDROID__)
    jobject vibrator = nullptr;
    jmethodID vibrate = nullptr;
    bool failed = false;
#endif
};

}  // namespace rally
