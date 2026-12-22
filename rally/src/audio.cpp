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
    // stretches of the owner's recording, each at the engine speed it was flattened to (tools/make_engine_loops.py)
    static const float kRpm[kBands] = {1624.0f, 2480.0f, 3800.0f, 4950.0f, 5600.0f};
    samples = true;
    for (int i = 0; i < kBands; ++i) {
        float rate = 32000.0f;
        std::string name = "engine_" + std::to_string(i + 1) + ".wav";
        if (!LoadLoop(name.c_str(), band[i].data, rate)) { samples = false; break; }
        band[i].per = (int)std::lround(rate * 120.0f / kRpm[i]);
        band[i].nativeRpm = rate * 120.0f / band[i].per;
        band[i].cycles = std::max(1, (int)band[i].data.size() / band[i].per);
        band[i].data.resize((size_t)band[i].cycles * band[i].per);
    }
    float rate = 32000.0f;
    if (!LoadLoop("engine_start.wav", startWav, rate)) startWav.clear();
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
    aMaterial.store(p.material);
    aRain.store(p.rain);
    aEngine.store(p.engine);
    aLoose.store(p.loose);
    aHeli.store(p.heli);
}

void AudioEngine::Pop(float strength) {
    unsigned h = popHead.load(std::memory_order_relaxed);
    if (h - popTail.load(std::memory_order_acquire) >= (unsigned)kPopQueue) return;  // full: drop
    popQueue[h % kPopQueue].store(Sat(strength), std::memory_order_relaxed);
    popHead.store(h + 1, std::memory_order_release);
}

void AudioEngine::Impact(float strength, HitSound kind) {
    float cur = pendingImpact.load();
    if (strength > cur) {
        pendingImpact.store(strength);
        pendingKind.store((int)kind);
    }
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
    float tLoose = aLoose.load();
    float tSurf = aSurface.load(), tBoost = aBoost.load(), tCrowd = aCrowd.load(), tScrape = aScrape.load();
    bool lim = aLimiter.load(), air = aAir.load();
    bool isPaused = paused.load();
    bool lofiOn = lofi.load();
    float vol = master.load();
    if (pendingStart.exchange(false) && !startWav.empty()) { startPos = 0.0f; sEngine = 1.0f; }
    float imp = pendingImpact.exchange(0.0f);
    if (imp > 0.5f) {
        impactEnv = 1.0f;
        impactAmp = Sat(imp / 15.0f);
        impactT = 0;
        impactKind = pendingKind.load();
        // big crashes break glass
        if (imp > 12.0f && impactKind != (int)HitSound::Hay && impactKind != (int)HitSound::Landing) { glassT = 0; glassAmp = Sat(imp / 22.0f); }
    }
    float thn = pendingThunder.exchange(0.0f);
    if (thn > 0.01f) { thunderT = 0; thunderAmp = Sat(thn); thunderCrack = thn > 0.6f ? 1.0f : 0.0f; }
    float tHeli = aHeli.load();
    tEngineCache = aEngine.load();
    int mat = aMaterial.load();
    float tRain = aRain.load(), tMusic = musicTarget.load();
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
        sEngine += (tEngineCache - sEngine) * 0.0004f;
        sSpeed += (tSpeed - sSpeed) * 0.001f;
        sSkid += (tSkid - sSkid) * 0.002f;
        sSurf += (tSurf - sSurf) * 0.001f;
        sLoose += (tLoose - sLoose) * 0.002f;
        sBoost += (tBoost - sBoost) * 0.002f;
        sCrowd += (tCrowd - sCrowd) * 0.0005f;
        sScrape += (tScrape - sScrape) * 0.004f;
        sRain += (tRain - sRain) * 0.0005f;
        for (int m = 0; m < 3; ++m) sMat[m] += ((m == mat ? 1.0f : 0.0f) - sMat[m]) * 0.002f;
        musicLevel += (tMusic - musicLevel) * 0.00005f;

        float mix = 0.0f, bangBus = 0.0f;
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
                // the recording, band by band: the game's 950-7800 rpm is laid over the range the clip covers, from
                // its idle to its redline, so the pitch is the recording's own at both ends
                float real = 1450.0f + (sRpm - 950.0f) * (6050.0f - 1450.0f) / (7800.0f - 950.0f);
                bandPh += real / 120.0f * dt;
                if (bandPh >= 1.0f) {
                    bandPh -= 1.0f;
                    for (Band& b : band) {
                        bandRnd = bandRnd * 1664525u + 1013904223u;
                        b.Turn(bandRnd >> 4);
                    }
                }
                float e = 0;
                static const float kFrom[kBands] = {0.0f, 1850.0f, 2850.0f, 4150.0f, 5100.0f};  // crossfades between bands
                static const float kTo[kBands] = {0.0f, 2300.0f, 3400.0f, 4600.0f, 5450.0f};
                static const float kLevel[kBands] = {1.0f, 1.12f, 1.12f, 1.05f, 1.0f};
                for (int b = 0; b < kBands; ++b) {
                    float in = b == 0 ? 1.0f : Sat((real - kFrom[b]) / (kTo[b] - kFrom[b]));
                    float out = b == kBands - 1 ? 0.0f : Sat((real - kFrom[b + 1]) / (kTo[b + 1] - kFrom[b + 1]));
                    if (in <= 0.0f || out >= 1.0f) continue;
                    e += band[b].Sample(bandPh) * std::sqrt(in * (1.0f - out)) * kLevel[b];
                }
                // foot off: the same engine, quieter and with the top rolled off
                float fcs = std::min(15000.0f, 1500.0f + 16000.0f * sThr + sRpm * 0.2f);
                float as = 1.0f - std::exp(-kTwoPi * fcs / kRate);
                smpLp1 += as * (e - smpLp1);
                smpLp2 = sThr > 0.8f ? smpLp1 + (e - smpLp1) * (sThr - 0.8f) * 5.0f : smpLp1;
                engine = smpLp2 * (0.55f + 0.45f * sThr) * 2.3f;
                if (startPos >= 0.0f) {
                    size_t k = (size_t)startPos;
                    if (k + 1 < startWav.size()) {
                        float f = startPos - k, y = startWav[k] + (startWav[k + 1] - startWav[k]) * f;
                        float left = (startWav.size() - startPos) / 32000.0f;
                        float mixIn = 1.0f - Sat(left / 1.0f);  // the running engine takes over during the last second
                        engine = y * 2.3f + engine * mixIn;
                        startPos += 32000.0f / kRate;
                    } else startPos = -1.0f;
                }
            }
            if (lim) {
                limiterTimer += dt;
                if (limiterTimer > 0.045f) { limiterTimer = 0; limiterCut = limiterCut > 0.5f ? 0.0f : 1.0f; }
                engine *= 1.0f - 0.75f * limiterCut;
            }
            mix += engine * sEngine;

            // ---- supercharger whine, locked to engine speed (faint, rises with throttle and revs)
            turboPhase += (sRpm * 0.42) * dt;
            if (turboPhase >= 1.0) turboPhase -= 1.0;
            float whine = std::sin(kTwoPi * (float)turboPhase) + 0.3f * std::sin(kTwoPi * 2.0f * (float)turboPhase);
            if (!samples) mix += whine * (0.004f + 0.016f * sThr) * Sat(sRpm / 7800.0f);

            // ---- exhaust bangs: a gunshot-like crack (sub-millisecond noise spike), a low punch with a falling
            // pitch, a short metallic ring from the pipe, then a slap-back echo off the scenery
            popTimer -= dt;
            unsigned tail = popTail.load(std::memory_order_relaxed);
            if (popTimer <= 0 && tail != popHead.load(std::memory_order_acquire)) {
                float st = popQueue[tail % kPopQueue].load(std::memory_order_relaxed);
                popTail.store(tail + 1, std::memory_order_release);
                PopVoice& v = popVoice[popNext];
                popNext = (popNext + 1) % kPopVoices;
                float r = Noise() * 0.5f + 0.5f;
                v.t = 0;
                v.amp = st * (0.85f + 0.3f * r);
                v.pitch = 52.0f + 30.0f * (Noise() * 0.5f + 0.5f);
                v.ringF = 900.0f + 900.0f * r;
                v.bpL = v.bpB = 0;
                duck = std::max(duck, v.amp);
                popTimer = 0.035f + (Noise() * 0.5f + 0.5f) * 0.07f;
            }
            float bang = 0;
            for (PopVoice& v : popVoice) {
                if (v.t > 0.6f) continue;
                float t = v.t;
                float n = Noise();
                float crack = n * std::exp(-t * 1100.0f) * 1.6f;
                float f = v.pitch * (1.0f + 1.6f * std::exp(-t * 70.0f));
                float body = std::sin(kTwoPi * f * t) * std::exp(-t * 40.0f) * 1.1f;
                float fc = 2.0f * std::sin(kPi * v.ringF / kRate);
                v.bpL += fc * v.bpB;
                v.bpB += fc * (n - v.bpL - 0.25f * v.bpB);
                float ring = v.bpB * std::exp(-t * 22.0f) * 0.45f;
                float hiss = n * std::exp(-t * 60.0f) * 0.35f;
                bang += std::tanh((crack + body + ring + hiss) * 2.2f) * v.amp;
                v.t += dt;
            }
            size_t dly = (size_t)(0.072f * kRate);
            float echoed = echo[(echoPos + echo.size() - dly) % echo.size()];
            popHp += 0.08f * (echoed - popHp);  // the echo comes back darker
            echo[echoPos] = bang + popHp * 0.3f;
            echoPos = (echoPos + 1) % echo.size();
            bangBus = bang + popHp * 0.4f;

            // ---- gravel rumble / pinging
            float sp = Sat(sSpeed / 35.0f);
            rumbleLp += 0.015f * (Noise() - rumbleLp);
            float onGround = air ? 0.0f : 1.0f;
            float gravel = onGround * sLoose;  // stones, crunch and slide hiss only on loose ground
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

            // ---- tarmac: a smooth, low road roar, and rubber squeal when the tyres slide
            float tar = onGround * (1.0f - sLoose);
            if (tar > 0.01f) {
                roadLp += 0.04f * (Noise() - roadLp);
                roadLp2 += 0.01f * (roadLp - roadLp2);
                mix += (roadLp - roadLp2 * 0.6f) * sp * 0.9f * tar;
                // squeal: two narrow resonators on noise, the pitch rising and wavering with the slide
                float want = Sat((sSkid - 0.12f) / 0.6f) * Sat(sSpeed / 4.0f);
                sqEnv += (want - sqEnv) * (want > sqEnv ? 0.004f : 0.0015f);
                if (sqEnv > 0.002f) {
                    sqPhase += dt * (5.0f + 4.0f * sSkid);
                    float wob = std::sin(sqPhase * kTwoPi) * 0.04f + std::sin(sqPhase * 2.7f) * 0.025f;
                    float base = 780.0f + 380.0f * sSkid;
                    float n = Noise();
                    float sq = 0;
                    for (int k = 0; k < 2; ++k) {
                        float fc = base * (k ? 1.52f : 1.0f) * (1.0f + wob);
                        float f = 2.0f * std::sin(kPi * fc / kRate);
                        sqLp[k] += f * sqBp[k];
                        float hp = n - sqLp[k] - 0.03f * sqBp[k];
                        sqBp[k] += f * hp;
                        sq += sqBp[k] * (k ? 0.5f : 1.0f);
                    }
                    mix += sq * 0.022f * sqEnv * tar;
                }
            }

            // ---- surface character: snow crunches (granular), sand hisses, wet roads splash
            if (sMat[1] > 0.01f && gravel > 0) {
                if ((Noise() * 0.5f + 0.5f) < sp * 0.004f) crunchEnv = 0.6f + 0.4f * (Noise() * 0.5f + 0.5f);
                crunchLp += 0.25f * (Noise() - crunchLp);
                mix += crunchLp * crunchEnv * sMat[1] * (0.25f + sSkid * 0.4f);
                crunchEnv *= std::exp(-dt * 160.0f);
            }
            if (sMat[2] > 0.01f && gravel > 0) {
                float n = Noise();
                sandHp += 0.3f * (n - sandHp);
                mix += (n - sandHp) * sMat[2] * sp * (0.06f + sSkid * 0.12f);
            }
            if (sRain > 0.01f) {
                rainLp += 0.5f * (Noise() - rainLp);
                mix += (Noise() - rainLp) * sRain * 0.035f;  // rain drumming on the roof
                if ((Noise() * 0.5f + 0.5f) < sRain * 0.002f) impactPhase = std::max(impactPhase, 0.25f);  // heavy drops
                splashLp += 0.12f * (Noise() - splashLp);
                mix += splashLp * sRain * sp * 0.35f * gravel;  // water hiss from the tyres
            }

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
                float n = Noise();
                float v = 0.0f, decay = 11.0f;
                switch ((HitSound)impactKind) {
                    case HitSound::Wood: {  // sharp crack and a hollow knock
                        float fc = 2.0f * std::sin(kPi * 1900.0f / kRate);
                        woodL += fc * woodB;
                        woodB += fc * (n - woodL - 0.3f * woodB);
                        v = woodB * 1.6f * std::exp(-impactT * 30.0f) + std::sin(kTwoPi * 160.0f * impactT) * 0.6f + thud * 0.3f;
                        decay = 14.0f;
                        break;
                    }
                    case HitSound::Hay:  // soft, muffled, a rustle of straw
                        v = thud * 0.6f + n * 0.25f * std::exp(-impactT * 6.0f);
                        decay = 7.0f;
                        break;
                    case HitSound::Metal: {  // panel clang: inharmonic partials plus scrape
                        static const float kF[4] = {310.0f, 517.0f, 829.0f, 1263.0f};
                        static const float kA[4] = {0.5f, 0.4f, 0.3f, 0.22f};
                        for (int m = 0; m < 4; ++m) {
                            metalPh[m] += kF[m] * dt;
                            if (metalPh[m] > 1.0f) metalPh[m] -= 1.0f;
                            v += std::sin(kTwoPi * metalPh[m]) * kA[m] * std::exp(-impactT * (5.0f + m * 3.0f));
                        }
                        v += thud * 0.5f + n * 0.3f * std::exp(-impactT * 20.0f);
                        decay = 5.0f;
                        break;
                    }
                    case HitSound::Landing:  // suspension bottoming out, underbody slap
                        v = std::sin(kTwoPi * (38.0f + 50.0f * impactEnv) * impactT) * 1.1f + n * 0.35f * std::exp(-impactT * 35.0f);
                        decay = 9.0f;
                        break;
                    default:
                        v = thud * 0.7f + n * 0.6f;
                        break;
                }
                impactT += dt;
                mix += v * impactEnv * impactAmp;
                impactEnv *= std::exp(-dt * decay);
            }
            if (thunderT < 7.0f) {
                // thunder: brown noise through two low-pass stages, a sharp crack when the strike was close,
                // then a long uneven roll that swells and fades
                thunderT += dt;
                thunderLp += 0.02f * (Noise() - thunderLp);
                thunderLp2 += 0.05f * (thunderLp - thunderLp2);
                float roll = std::exp(-thunderT * 0.55f) * (0.6f + 0.4f * std::sin(thunderT * 3.1f + std::sin(thunderT * 7.3f)));
                float attack = Sat(thunderT * (thunderCrack > 0 ? 40.0f : 2.5f));
                float v = thunderLp2 * 9.0f * roll * attack;
                if (thunderCrack > 0) v += Noise() * thunderCrack * std::exp(-thunderT * 9.0f) * 0.5f;
                mix += v * thunderAmp * 1.4f;
            }
            sHeli += 0.0005f * (tHeli - sHeli);
            if (sHeli > 0.002f) {
                // helicopter: blade slap at ~17 Hz over a muffled turbine whine
                heliPh += 17.0f * dt;
                if (heliPh > 1.0f) heliPh -= 1.0f;
                float slap = std::pow(std::max(0.0f, std::sin(kTwoPi * heliPh)), 8.0f);
                heliLp += 0.08f * (Noise() - heliLp);
                mix += heliLp * slap * 2.2f * sHeli * 0.5f;
            }
            if (glassT < 0.6f) {  // shattering glass: a shower of tiny high pings
                glassT += dt;
                if ((Noise() * 0.5f + 0.5f) < 0.012f * std::exp(-glassT * 6.0f)) impactPhase = 1.0f;
                mix += Noise() * glassAmp * 0.25f * std::exp(-glassT * 14.0f);
            }
        }

        // ---- music: 96 bpm, A minor / F / C / G, eighth-note arpeggio over warm pad chords
        if (musicLevel > 0.002f) {
            static const float kRoots[4] = {220.0f, 174.61f, 261.63f, 196.0f};
            static const float kThird[4] = {1.18921f, 1.25992f, 1.25992f, 1.25992f};
            const double stepLen = 60.0 / 96.0 / 2.0;
            musicClock += dt;
            int step = (int)(musicClock / stepLen);
            int bar = (step / 8) % 4;
            float root = kRoots[bar];
            if (step != musicStep) {
                musicStep = step;
                int s8 = step % 8;
                static const int kArp[8] = {0, 1, 2, 3, 2, 1, 2, 3};
                float notes[4] = {root * 2.0f, root * 2.0f * kThird[bar], root * 3.0f, root * 4.0f};
                arpF = notes[kArp[s8]];
                arpEnv = 1.0f;
                if (s8 == 0 || s8 == 3 || s8 == 6) bassEnv = 1.0f;
                if (s8 == 0 || s8 == 4) { kickEnv = 1.0f; kickPh = 0; }
                if (s8 % 2 == 1) hatEnv = 1.0f;
            }
            float m = 0.0f;
            float chord[3] = {root, root * kThird[bar], root * 1.49831f};
            float pad = 0.0f;
            for (int c = 0; c < 3; ++c) {
                padPh[c] += chord[c] * dt;
                if (padPh[c] > 1.0f) padPh[c] -= 1.0f;
                pad += (padPh[c] * 2.0f - 1.0f);  // saw
            }
            padLp += 0.02f * (pad - padLp);
            m += padLp * 0.11f;
            bassPh += root * 0.5f * dt;
            if (bassPh > 1.0f) bassPh -= 1.0f;
            m += std::sin(kTwoPi * bassPh) * bassEnv * 0.32f;
            bassEnv *= std::exp(-dt * 3.0f);
            arpPh += arpF * dt;
            if (arpPh > 1.0f) arpPh -= 1.0f;
            float sq = arpPh < 0.5f ? 1.0f : -1.0f;
            musLp += 0.18f * (sq - musLp);
            m += musLp * arpEnv * 0.07f;
            arpEnv *= std::exp(-dt * 7.0f);
            kickPh += (50.0f + 90.0f * kickEnv * kickEnv) * dt;
            m += std::sin(kTwoPi * kickPh) * kickEnv * 0.45f;
            kickEnv *= std::exp(-dt * 9.0f);
            m += Noise() * hatEnv * 0.04f;
            hatEnv *= std::exp(-dt * 40.0f);
            mix += m * musicLevel * 1.7f;
        }

        // ---- UI beeps (also while paused)
        if (beepLeft > 0) {
            beepPhase += beepF * dt;
            if (beepPhase >= 1.0) beepPhase -= 1.0;
            float env = Sat(beepLeft * 30.0f);
            mix += std::sin(kTwoPi * (float)beepPhase) * beepA * env;
            beepLeft -= dt;
        }

        // bangs bypass the mix's soft clipper (which would flatten them) and briefly duck everything else
        float o = std::tanh(mix * vol * 1.1f) * 0.9f * (1.0f - 0.6f * Sat(duck));
        duck *= std::exp(-dt * 9.0f);
        o += std::tanh(bangBus * vol * 1.4f) * 0.98f;
        o = Clampf(o, -1.0f, 1.0f);
        if (lofiOn) {
            lofiLp += (o - lofiLp) * 0.55f;
            if ((lofiCount++ & 1) == 0) lofiHold = std::round(lofiLp * 512.0f) / 512.0f;
            o = lofiHold;
        }
        out[i] = o;
    }
}

}  // namespace rally
