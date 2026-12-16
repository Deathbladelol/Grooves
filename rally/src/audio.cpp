// Dustline Rally - procedural audio synthesis.
#include "audio.hpp"
#include "common.hpp"

namespace rally {

static AudioEngine* gAudio = nullptr;
static AudioStream gStream{};
static const float kRate = 44100.0f;

bool AudioEngine::Init() {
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
            // ---- engine: 4 cylinder firing pulses + crank harmonics
            float fire = sRpm / 60.0f * 2.0f;
            phase += fire * dt;
            if (phase >= 1.0) phase -= 1.0;
            float ph = (float)phase;
            double crank = std::fmod(phase * 0.5 + 0.0, 1.0);
            float pulse = std::exp(-ph * 7.0f);
            float grit = Noise() * (0.25f + 0.6f * sThr);
            float s = 0.5f * pulse * (1.0f + grit) + 0.22f * std::sin(kTwoPi * (float)crank) + 0.2f * std::sin(kTwoPi * ph) +
                      0.1f * std::sin(kTwoPi * ph * 3.0f) + 0.1f * (2.0f * ph - 1.0f);
            float fc = 500.0f + sThr * 2600.0f + sRpm * 0.25f;
            float a = 1.0f - std::exp(-kTwoPi * fc / kRate);
            lp1 += a * (s - lp1);
            lp2 += a * (lp1 - lp2);
            float engine = lp2 * (0.38f + 0.62f * sThr) * 0.9f;
            if (lim) {
                limiterTimer += dt;
                if (limiterTimer > 0.045f) { limiterTimer = 0; limiterCut = limiterCut > 0.5f ? 0.0f : 1.0f; }
                engine *= 1.0f - 0.75f * limiterCut;
            }
            mix += engine;

            // ---- turbo whistle
            turboPhase += (2200.0 + sBoost * 5200.0) * dt;
            if (turboPhase >= 1.0) turboPhase -= 1.0;
            mix += std::sin(kTwoPi * (float)turboPhase) * sBoost * sBoost * 0.035f;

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

        out[i] = std::tanh(mix * vol * 1.1f) * 0.9f;
    }
}

}  // namespace rally
