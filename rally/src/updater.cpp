#include "updater.hpp"

#include <algorithm>
#include <atomic>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <mutex>
#include <thread>

#ifndef DUSTLINE_BUILD
#define DUSTLINE_BUILD 0
#endif

#if defined(__ANDROID__)
#include <android/native_activity.h>
#include <android_native_app_glue.h>
#include <jni.h>
extern "C" struct android_app* GetAndroidApp(void);
#endif

namespace rally {

namespace {
std::atomic<int> gLatest{0};
std::atomic<int> gCheck{0};
std::mutex gErrMu;
std::string gCheckErr;
void SetErr(const std::string& e) {
    std::lock_guard<std::mutex> lk(gErrMu);
    gCheckErr = e;
}

#if defined(__ANDROID__)
// The repo also hosts other projects' releases, so look through the recent ones for our own "build-N" tags
// instead of trusting GitHub's single "latest" release.
const char* kReleasesApi = "https://api.github.com/repos/Deathbladelol/Grooves/releases?per_page=50";
const char* kApkUrlFmt = "https://github.com/Deathbladelol/Grooves/releases/download/build-%d/dustline-rally.apk";
bool Clear(JNIEnv* env) {
    if (env->ExceptionCheck()) {
        env->ExceptionClear();
        return true;
    }
    return false;
}

// GET a small text resource with java.net.HttpURLConnection; *status gets the HTTP status (0 = no connection)
std::string HttpGet(JNIEnv* env, const char* url, int* status = nullptr) {
    std::string out;
    if (status) *status = 0;
    jclass cUrl = env->FindClass("java/net/URL");
    if (Clear(env) || !cUrl) return out;
    jobject u = env->NewObject(cUrl, env->GetMethodID(cUrl, "<init>", "(Ljava/lang/String;)V"), env->NewStringUTF(url));
    if (Clear(env) || !u) return out;
    jobject conn = env->CallObjectMethod(u, env->GetMethodID(cUrl, "openConnection", "()Ljava/net/URLConnection;"));
    if (Clear(env) || !conn) return out;
    jclass cConn = env->FindClass("java/net/URLConnection");
    env->CallVoidMethod(conn, env->GetMethodID(cConn, "setConnectTimeout", "(I)V"), 8000);
    env->CallVoidMethod(conn, env->GetMethodID(cConn, "setReadTimeout", "(I)V"), 8000);
    env->CallVoidMethod(conn, env->GetMethodID(cConn, "setRequestProperty", "(Ljava/lang/String;Ljava/lang/String;)V"),
                        env->NewStringUTF("User-Agent"), env->NewStringUTF("DustlineRally"));
    if (Clear(env)) return out;
    jclass cHttp = env->FindClass("java/net/HttpURLConnection");
    if (Clear(env) || !cHttp) return out;
    jint code = env->CallIntMethod(conn, env->GetMethodID(cHttp, "getResponseCode", "()I"));
    if (Clear(env)) return out;
    if (status) *status = (int)code;
    if (code != 200) return out;
    jobject in = env->CallObjectMethod(conn, env->GetMethodID(cConn, "getInputStream", "()Ljava/io/InputStream;"));
    if (Clear(env) || !in) return out;
    jclass cIn = env->FindClass("java/io/InputStream");
    jmethodID read = env->GetMethodID(cIn, "read", "([B)I");
    jbyteArray buf = env->NewByteArray(4096);
    for (;;) {
        jint n = env->CallIntMethod(in, read, buf);
        if (Clear(env) || n <= 0 || out.size() > 256 * 1024) break;
        std::string chunk((size_t)n, '\0');
        env->GetByteArrayRegion(buf, 0, n, reinterpret_cast<jbyte*>(&chunk[0]));
        out += chunk;
    }
    env->CallVoidMethod(in, env->GetMethodID(cIn, "close", "()V"));
    Clear(env);
    return out;
}

// HEAD request: does this release's APK exist? Returns the HTTP status (200 yes, 404 no, 0 no connection).
int Probe(JNIEnv* env, const char* url) {
    jclass cUrl = env->FindClass("java/net/URL");
    if (Clear(env) || !cUrl) return 0;
    jobject u = env->NewObject(cUrl, env->GetMethodID(cUrl, "<init>", "(Ljava/lang/String;)V"), env->NewStringUTF(url));
    if (Clear(env) || !u) return 0;
    jobject conn = env->CallObjectMethod(u, env->GetMethodID(cUrl, "openConnection", "()Ljava/net/URLConnection;"));
    if (Clear(env) || !conn) return 0;
    jclass cConn = env->FindClass("java/net/URLConnection");
    jclass cHttp = env->FindClass("java/net/HttpURLConnection");
    if (Clear(env) || !cHttp) return 0;
    env->CallVoidMethod(conn, env->GetMethodID(cConn, "setConnectTimeout", "(I)V"), 8000);
    env->CallVoidMethod(conn, env->GetMethodID(cConn, "setReadTimeout", "(I)V"), 8000);
    env->CallVoidMethod(conn, env->GetMethodID(cHttp, "setRequestMethod", "(Ljava/lang/String;)V"), env->NewStringUTF("HEAD"));
    env->CallVoidMethod(conn, env->GetMethodID(cConn, "setRequestProperty", "(Ljava/lang/String;Ljava/lang/String;)V"),
                        env->NewStringUTF("User-Agent"), env->NewStringUTF("DustlineRally"));
    if (Clear(env)) return 0;
    jint code = env->CallIntMethod(conn, env->GetMethodID(cHttp, "getResponseCode", "()I"));
    if (Clear(env)) return 0;
    env->CallVoidMethod(conn, env->GetMethodID(cHttp, "disconnect", "()V"));
    Clear(env);
    return (int)code;
}

template <typename F>
void WithEnv(F f) {
    struct android_app* app = GetAndroidApp();
    if (!app || !app->activity || !app->activity->vm) return;
    JavaVM* vm = app->activity->vm;
    JNIEnv* env = nullptr;
    bool attached = false;
    if (vm->GetEnv(reinterpret_cast<void**>(&env), JNI_VERSION_1_6) != JNI_OK) {
        if (vm->AttachCurrentThread(&env, nullptr) != JNI_OK) return;
        attached = true;
    }
    env->PushLocalFrame(64);
    f(env, app->activity->clazz);
    env->PopLocalFrame(nullptr);
    if (attached) vm->DetachCurrentThread();
}
#endif
}  // namespace

int Updater::ThisBuild() { return DUSTLINE_BUILD; }
bool Updater::Available() const { return ThisBuild() > 0 && gLatest.load() > ThisBuild(); }
int Updater::LatestBuild() const { return gLatest.load(); }

bool Updater::Supported() {
#if defined(__ANDROID__)
    return ThisBuild() > 0;
#else
    return std::getenv("DL_SHOW_UPDATER") != nullptr;  // desktop: only to check the layout
#endif
}

Updater::CheckState Updater::Checking() const { return (CheckState)gCheck.load(); }
std::string Updater::CheckError() const {
    std::lock_guard<std::mutex> lk(gErrMu);
    return gCheckErr;
}

void Updater::Start() {
#if defined(__ANDROID__)
    if (ThisBuild() <= 0) return;  // local builds never nag
    int expected = gCheck.load();
    if (expected == (int)CheckState::Checking) return;
    if (!gCheck.compare_exchange_strong(expected, (int)CheckState::Checking)) return;
    SetErr("");
    std::thread([] {
        bool ran = false;
        WithEnv([&](JNIEnv* env, jobject) {
            ran = true;
            int status = 0;
            std::string body = HttpGet(env, kReleasesApi, &status);
            // our releases are tagged build-<number>; take the highest
            int best = 0;
            for (const char* p = body.c_str(); (p = std::strstr(p, "\"tag_name\"")) != nullptr; p += 10) {
                const char* v = std::strchr(p + 10, '"');
                if (v && std::strncmp(v + 1, "build-", 6) == 0) {
                    int n = std::atoi(v + 7);
                    if (n > best) best = n;
                }
            }
            if (best == 0) {
                // the GitHub API refused (it allows 60 requests an hour per network) or could not be reached:
                // ask for the download files of the next builds directly instead
                int found = 0, misses = 0, last = 0;
                char url[160];
                for (int k = ThisBuild() + 1; k <= ThisBuild() + 60 && misses < 6; ++k) {
                    std::snprintf(url, sizeof url, kApkUrlFmt, k);
                    last = Probe(env, url);
                    if (last == 200) { found = k; misses = 0; }
                    else if (last == 404) ++misses;
                    else break;
                }
                if (found > 0) best = found;
                else if (last == 404 || misses > 0) best = ThisBuild();  // the server answered: nothing newer
                else {
                    SetErr(status == 0 && last == 0 ? "NO CONNECTION" : ("GITHUB ERROR " + std::to_string(status ? status : last)));
                    gCheck.store((int)CheckState::Failed);
                    return;
                }
            }
            gLatest.store(std::max(best, gLatest.load()));
            gCheck.store(gLatest.load() > ThisBuild() ? (int)CheckState::Found : (int)CheckState::UpToDate);
        });
        if (!ran) {
            SetErr("NO JAVA VM");
            gCheck.store((int)CheckState::Failed);
        }
    }).detach();
#endif
}

#if defined(__ANDROID__)
namespace {
// DustlineActivity (android/java) does the download and install; these call its methods.
template <typename R, typename F>
R CallActivity(const char* name, const char* sig, R fallback, F call) {
    R out = fallback;
    WithEnv([&](JNIEnv* env, jobject activity) {
        jclass c = env->GetObjectClass(activity);
        jmethodID m = env->GetMethodID(c, name, sig);
        if (Clear(env) || !m) return;
        out = call(env, activity, m);
        if (Clear(env)) out = fallback;
    });
    return out;
}
}  // namespace
#endif

void Updater::StartInstall() {
#if defined(__ANDROID__)
    int build = gLatest.load();
    if (build <= 0) return;
    char url[160];
    std::snprintf(url, sizeof url, kApkUrlFmt, build);
    CallActivity("startUpdate", "(Ljava/lang/String;)V", 0, [&](JNIEnv* env, jobject a, jmethodID m) {
        env->CallVoidMethod(a, m, env->NewStringUTF(url));
        return 0;
    });
#endif
}

Updater::Install Updater::State() const {
#if defined(__ANDROID__)
    int st = CallActivity("updateState", "()I", 0, [](JNIEnv* env, jobject a, jmethodID m) { return (int)env->CallIntMethod(a, m); });
    return (Install)std::clamp(st, 0, 4);
#else
    return Install::Idle;
#endif
}

float Updater::Progress() const {
#if defined(__ANDROID__)
    return CallActivity("updateProgress", "()F", 0.0f, [](JNIEnv* env, jobject a, jmethodID m) { return (float)env->CallFloatMethod(a, m); });
#else
    return 0.0f;
#endif
}

std::string Updater::Error() const {
#if defined(__ANDROID__)
    return CallActivity("updateError", "()Ljava/lang/String;", std::string(), [](JNIEnv* env, jobject a, jmethodID m) {
        std::string out;
        jstring js = (jstring)env->CallObjectMethod(a, m);
        if (!js || env->ExceptionCheck()) return out;
        const char* c = env->GetStringUTFChars(js, nullptr);
        if (c) { out = c; env->ReleaseStringUTFChars(js, c); }
        return out;
    });
#else
    return std::string();
#endif
}

}  // namespace rally
