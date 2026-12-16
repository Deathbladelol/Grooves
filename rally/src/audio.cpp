// Dustline Rally - procedural audio synthesis.
#include "audio.hpp"
#include "common.hpp"

#include <string>

namespace rally {

static AudioEngine* gAudio = nullptr;
static AudioStream gStream{};
static const float kRate = 44100.0f;

static bool LoadLoop(const char* name, std::vector<float>& out, float& rate) {
    std::string paths[3] = {name, std::string("assets/") + name, std::string(GetApplicationDirectory()) + "assets/" + name};
    for (const std::string& p : paths) {
#if !defined(__ANDROID__)
        if (!FileExists(p.c_str())) continue;
#endif
        Wave w = LoadWave(p.c_str());
        if (w.frameCount == 0 || !w.data) continue;
        WaveFormat(&w, (int)w.sampleRate, 32, 1);
        float* d = LoadWaveSamples(w);
        out.assign(d, d + w.frameCount);
        rate = (float)w.sampleRate;
        UnloadWaveSamples(d);
        UnloadWave(w);
        return out.size() > 1000;
    }
    return false;
}

bool AudioEngine::LoadEngineSamples() {
    // Both loops were pitch-flattened from the engine recording: the outside exhaust at a steady 1610 rpm
    // and the onboard sound under load at 5325 rpm (see tools/make_engine_loops.py).
    loLoop.nativeRpm = 1612.0f;
    hiLoop.nativeRpm = 5325.0f;
    samples = LoadLoop("engine_low.wav", loLoop.data, loLoop.rate) && LoadLoop("engine_high.wav", hiLoop.data, hiLoop.rate);
    if (!samples) TraceLog(LOG_INFO, "Dustline: engine recordings not found, using the synthesised engine");
    return samples;
}

bool AudioEngine::Init() {
    LoadEngineSamples();
    InitAudioDevice();
    if (!IsAudioDeviceReady()) {
        TraceLog(LOG_WARNING, "Dustline: no audio device, running silent");
        return false;
    }
    SetAudioStreamBufferSizeDefault(1024);
    gStream = LoadAudioStream((unsigned int)kRate, 32, 1);
    gAudio = this;
    SetAudioStreamCallback(gStream, &AudioEngine::Callback);
    PlayAudioStream(gStream);
    ready = true;
    return true;
}

void AudioEngine::Shutdown() {
    if (ready) {
        StopAudioStream(gStream);
        UnloadAudioStream(gStream);
        gAudio = nullptr;
        ready = false;
    }
    if (IsAudioDeviceReady()) CloseAudioDevice();
}

void AudioEngine::Update(const AudioParams& p) {
    aRpm.store(p.rpm);
    aThrottle.store(p.throttle);
    aSpeed.store(p.speed);
    aSkid.store(p.skid);
    aSurface.store(p.surface);
    aBoost.store(p.boost);
    aCrowd.store(p.crowd);
    aScrape.store(p.scrape);
    aLimiter.store(p.limiter);
    aAir.store(p.airborne);
}

void AudioEngine::Impact(float strength) {
    float cur = pendingImpact.load();
    if (strength > cur) pendingImpact.store(strength);
}

void AudioEngine::Beep(float freq, float dur, float vol) {
    beepFreq.store(freq);
    beepDur.store(dur);
    beepVol.store(vol);
    beepSerial.fetch_add(1);
}

void AudioEngine::Callback(void* buffer, unsigned int frames) {
    if (gAudio) gAudio->Render((float*)buffer, frames);
    else for (unsigned int i = 0; i < frames; ++i) ((float*)buffer)[i] = 0;
}

void AudioEngine::Render(float* out, unsigned int frames) {
    const float dt = 1.0f / kRate;
    float tRpm = aRpm.load(), tThr = aThrottle.load(), tSpeed = aSpeed.load(), tSkid = aSkid.load();
    float tSurf = aSurface.load(), tBoost = aBoost.load(), tCrowd = aCrowd.load(), tScrape = aScrape.load();
    bool lim = aLimiter.load(), air = aAir.load();
    bool isPaused = paused.load();
    bool lofiOn = lofi.load();
    float vol = master.load();
    float imp = pendingImpact.exchange(0.0f);
    if (imp > 0.5f) { impactEnv = 1.0f; impactAmp = Sat(imp / 15.0f); impactT = 0; }
    int serial = beepSerial.load();
    if (serial != beepSeen) {
        beepSeen = serial;
        beepF = beepFreq.load();
        beepLeft = beepDur.load();
        beepA = beepVol.load();
        beepEnv = 1.0f;
    }

    for (unsigned int i = 0; i < frames; ++i) {
        // parameter smoothing (per sample, avoids zipper noise)
        sRpm += (tRpm - sRpm) * 0.0016f;
        sThr += (tThr - sThr) * 0.003f;
        sSpeed += (tSpeed - sSpeed) * 0.001f;
        sSkid += (tSkid - sSkid) * 0.002f;
        sSurf += (tSurf - sSurf) * 0.001f;
        sBoost += (tBoost - sBoost) * 0.002f;
        sCrowd += (tCrowd - sCrowd) * 0.0005f;
        sScrape += (tScrape - sScrape) * 0.004f;

        float mix = 0.0f;
        if (!isPaused) {
            // ---- engine: cross-plane V8. Eight firing pulses per 720 degree cycle with uneven strength and
            // timing (the two banks' exhausts don't alternate evenly), which gives the deep burble at 1/4 and
            // 1/2 of the firing frequency; the pulse train rings two resonators (exhaust boom, body) and is
            // kept dark with a throttle dependent low pass.
            static const float kAmp[8] = {1.00f, 0.58f, 0.74f, 0.50f, 0.96f, 0.62f, 0.70f, 0.54f};
            static const float kOff[8] = {0.000f, 0.045f, -0.010f, 0.060f, 0.004f, 0.040f, -0.014f, 0.056f};
            float cycleHz = sRpm / 60.0f * 0.5f;  // one cycle = two crank revolutions
            cyc += cycleHz * dt;
            if (cyc >= 1.0) cyc -= 1.0;
            float slotPos = (float)cyc * 8.0f;
            int k = (int)slotPos;
            float lp = slotPos - k - kOff[k] * 3.0f;
            if (lp < 0) { k = (k + 7) & 7; lp += 1.0f; }
            float pulseW = 4.0f + sThr * 3.0f;
            float pulse = kAmp[k] * std::exp(-lp * pulseW) * (1.0f - std::exp(-lp * 70.0f));
            pulse *= 0.75f + 0.25f * (Noise() * 0.5f + 0.5f) * (0.4f + sThr);  // cycle to cycle combustion variation
            float drive = pulse - 0.18f;
            // resonators (state variable filters)
            auto svf = [&](float in, float f, float q, float& low, float& band) {
                float fc = 2.0f * std::sin(kPi * std::min(f, 3000.0f) / kRate);
                low += fc * band;
                float high = in - low - q * band;
                band += fc * high;
                return band;
            };
            float fire = sRpm / 60.0f * 4.0f;
            float boom = svf(drive, 75.0f + fire * 0.35f, 0.55f, r1l, r1b);
            float body = svf(drive, 260.0f + fire * 0.6f, 0.9f, r2l, r2b);
            float s = drive * 0.45f + boom * 1.0f + body * 0.3f + Noise() * 0.025f * (0.3f + sThr) * pulse;
            float fc = 240.0f + sThr * 650.0f + sRpm * 0.03f;
            float a = 1.0f - std::exp(-kTwoPi * fc / kRate);
            lp1 += a * (s - lp1);
            lp2 += a * (lp1 - lp2);
            float engine = std::tanh(lp2 * 2.2f) * (0.45f + 0.55f * sThr) * 0.85f;
            if (samples) {
                // recorded engine: the game's 950-7800 rpm range is mapped onto what the recording covers, the
                // outside exhaust loop carries the bottom end and hands over to the onboard pull from ~2300 rpm
                float mapped = 1150.0f + (sRpm - 950.0f) * 0.73f;
                float wHi = Sat((mapped - 2300.0f) / 1500.0f);
                wHi = wHi * wHi * (3.0f - 2.0f * wHi);
                float lo = loLoop.Next(mapped), hi = hiLoop.Next(mapped);
                float e = lo * std::sqrt(1.0f - wHi) * 0.95f + hi * std::sqrt(wHi) * 1.0f;
                // lifting off: quieter and darker
                float fcs = 600.0f + 7000.0f * sThr * sThr + sRpm * 0.25f;
                float as = 1.0f - std::exp(-kTwoPi * fcs / kRate);
                smpLp1 += as * (e - smpLp1);
                smpLp2 += as * (smpLp1 - smpLp2);
                engine = smpLp2 * (0.42f + 0.58f * sThr) * 0.95f;
            }
            if (lim) {
                limiterTimer += dt;
                if (limiterTimer > 0.045f) { limiterTimer = 0; limiterCut = limiterCut > 0.5f ? 0.0f : 1.0f; }
                engine *= 1.0f - 0.75f * limiterCut;
            }
            mix += engine;

            // ---- supercharger whine, locked to engine speed (faint, rises with throttle and revs)
            turboPhase += (sRpm * 0.42) * dt;
            if (turboPhase >= 1.0) turboPhase -= 1.0;
            float whine = std::sin(kTwoPi * (float)turboPhase) + 0.3f * std::sin(kTwoPi * 2.0f * (float)turboPhase);
            if (!samples) mix += whine * (0.004f + 0.016f * sThr) * Sat(sRpm / 7800.0f);

            // ---- anti-lag pops
            popTimer -= dt;
            if (popTimer <= 0 && pendingPops.load() > 0) {
                pendingPops.fetch_sub(1);
                popEnv = 1.0f;
                popTimer = 0.05f + (Noise() * 0.5f + 0.5f) * 0.05f;
            }
            if (popEnv > 0.001f) {
                mix += (Noise() * 0.7f + std::sin(kTwoPi * 70.0f * popEnv) * 0.6f) * popEnv * 0.55f;
                popEnv *= std::exp(-dt * 38.0f);
            }

            // ---- gravel rumble / pinging
            float sp = Sat(sSpeed / 35.0f);
            rumbleLp += 0.015f * (Noise() - rumbleLp);
            float gravel = air ? 0.0f : 1.0f;
            mix += rumbleLp * sp * 1.6f * gravel * (0.6f + 0.4f * (1.0f - sSurf));
            noiseLp += 0.35f * (Noise() - noiseLp);
            mix += (Noise() - noiseLp) * sp * 0.05f * gravel;
            if (gravel > 0 && (Noise() * 0.5f + 0.5f) < sp * 0.0016f) impactPhase = 1.0f;  // stone ping
            if (impactPhase > 0.001f) {
                mix += Noise() * impactPhase * 0.18f;
                impactPhase *= std::exp(-dt * 250.0f);
            }

            // ---- tyre slide on loose surface
            skidLp += 0.2f * (Noise() - skidLp);
            skidHp += 0.02f * (skidLp - skidHp);
            mix += (skidLp - skidHp) * sSkid * 0.5f * gravel;

            // ---- wind
            windLp += 0.006f * (Noise() - windLp);
            mix += windLp * (sSpeed / 50.0f) * (sSpeed / 50.0f) * 1.4f;

            // ---- crowd
            crowdLp += 0.08f * (Noise() - crowdLp);
            crowdLp2 += 0.01f * (crowdLp - crowdLp2);
            mix += (crowdLp - crowdLp2) * sCrowd * 0.6f;

            // ---- body scrape
            mix += Noise() * sScrape * 0.12f;

            // ---- impacts
            if (impactEnv > 0.001f) {
                float thud = std::sin(kTwoPi * (48.0f + 30.0f * impactEnv) * impactT);
                impactT += dt;
                mix += (thud * 0.7f + Noise() * 0.6f) * impactEnv * impactAmp;
                impactEnv *= std::exp(-dt * 11.0f);
            }
        }

        // ---- UI beeps (also while paused)
        if (beepLeft > 0) {
            beepPhase += beepF * dt;
            if (beepPhase >= 1.0) beepPhase -= 1.0;
            float env = Sat(beepLeft * 30.0f);
            mix += std::sin(kTwoPi * (float)beepPhase) * beepA * env;
            beepLeft -= dt;
        }

        float o = std::tanh(mix * vol * 1.1f) * 0.9f;
        if (lofiOn) {
            lofiLp += (o - lofiLp) * 0.55f;
            if ((lofiCount++ & 1) == 0) lofiHold = std::round(lofiLp * 512.0f) / 512.0f;
            o = lofiHold;
        }
        out[i] = o;
    }
}

}  // namespace rally
