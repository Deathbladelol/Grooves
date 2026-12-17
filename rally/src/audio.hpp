// Dustline Rally - fully procedural audio (engine, turbo, gravel, wind, crowd, impacts, UI).
#pragma once

#include <atomic>
#include <vector>

namespace rally {

struct AudioParams {
    float rpm = 900, throttle = 0, load = 0, speed = 0, skid = 0, surface = 1, boost = 0;
    float loose = 1;  // tyres on gravel / dirt / snow (1) or tarmac (0)
    float crowd = 0, scrape = 0;
    int material = 0;   // ground under the tyres: 0 dirt/gravel, 1 snow, 2 sand
    float rain = 0;     // rain falling on the car / splashing from the tyres
    float heli = 0;     // TV helicopter overhead: 0 = out of earshot, 1 = right above
    bool limiter = false, airborne = false;
    float engine = 1;   // 0 = engine switched off (the player is on foot)
};

// what a collision hit: decides the sound
enum class HitSound { Thud, Wood, Hay, Metal, Landing };

class AudioEngine {
public:
    bool Init();
    void Shutdown();
    void Update(const AudioParams& p);
    void SetMaster(float v) { master.store(v); }
    void SetPaused(bool p) { paused.store(p); }
    void SetLofi(bool on) { lofi.store(on); }  // 22 kHz, 10-bit, slightly muffled: old console sound chip flavour
    // Exhaust bang, 0..1 strength (1 = a full gunshot crack). Queued and spaced out by the audio thread.
    void Pop(float strength);
    void Backfire(int pops = 2) {  // a big bang followed by smaller after-pops
        Pop(1.0f);
        for (int i = 1; i < pops; ++i) Pop(0.45f + 0.15f * (float)(i & 1));
    }
    void Impact(float strength, HitSound kind = HitSound::Thud);
    // thunder: a crack when close, a long rolling rumble when far (0..1)
    void Thunder(float strength) { pendingThunder.store(strength); }
    // procedural soundtrack: 0 = silent, 1 = full (menus, podium)
    void SetMusic(float level) { musicTarget.store(level); }
    void Beep(float freq, float dur, float vol = 0.35f);
    bool Ready() const { return ready; }
    // offline rendering for tests (no audio device needed)
    void RenderOffline(float* out, unsigned int frames) { Render(out, frames); }
    // Recorded engine loops (assets/engine_low.wav, assets/engine_high.wav). Without them the V8 is synthesised.
    bool LoadEngineSamples();
    bool HasEngineSamples() const { return samples; }

private:
    static void Callback(void* buffer, unsigned int frames);
    void Render(float* out, unsigned int frames);

    bool ready = false;
    struct Loop {
        std::vector<float> data;
        float rate = 32000.0f;
        float nativeRpm = 1000.0f;  // engine speed the loop was flattened to
        double pos = 0;
        float Next(float rpm) {
            size_t n = data.size();
            pos += rpm / nativeRpm * rate / 44100.0f;
            while (pos >= (double)n) pos -= (double)n;
            size_t i = (size_t)pos;
            float f = (float)(pos - (double)i);
            return data[i] + (data[(i + 1) % n] - data[i]) * f;
        }
    };
    Loop loLoop, hiLoop;
    bool samples = false;
    float smpLp1 = 0, smpLp2 = 0;
    std::atomic<float> aRpm{900}, aThrottle{0}, aSpeed{0}, aSkid{0}, aSurface{1}, aBoost{0}, aCrowd{0}, aScrape{0};
    std::atomic<bool> aLimiter{false}, aAir{false};
    std::atomic<float> master{0.8f};
    std::atomic<bool> paused{false};
    std::atomic<bool> lofi{false};
    float lofiHold = 0, lofiLp = 0;
    int lofiCount = 0;
    // single producer (game) / single consumer (audio) ring of pending pops
    static constexpr int kPopQueue = 32;
    std::atomic<float> popQueue[kPopQueue];
    std::atomic<unsigned> popHead{0}, popTail{0};
    struct PopVoice {
        float t = 1.0f, amp = 0, pitch = 70, ringF = 1300, bpL = 0, bpB = 0;
    };
    static constexpr int kPopVoices = 4;
    PopVoice popVoice[kPopVoices];
    int popNext = 0;
    std::vector<float> echo = std::vector<float>(4096, 0.0f);  // slap-back delay for the bangs
    size_t echoPos = 0;
    float popHp = 0;
    float duck = 0;  // the rest of the mix dips under each bang so it cracks through
    std::atomic<float> pendingImpact{0};
    std::atomic<int> pendingKind{0};
    std::atomic<int> aMaterial{0};
    std::atomic<float> aEngine{1};
    std::atomic<float> aLoose{1};
    std::atomic<float> aRain{0}, musicTarget{0}, aHeli{0}, pendingThunder{0};
    float thunderT = 99.0f, thunderAmp = 0, thunderLp = 0, thunderLp2 = 0, thunderCrack = 0, heliPh = 0, heliLp = 0, sHeli = 0;
    int impactKind = 0;
    float glassT = 1.0f, glassAmp = 0, crunchEnv = 0, crunchLp = 0, sandHp = 0, rainLp = 0, splashLp = 0, sRain = 0;
    float sMat[3] = {1, 0, 0};
    float metalPh[4] = {0, 0, 0, 0};
    float woodL = 0, woodB = 0;
    // music: a small step sequencer (pad chords, bass, arpeggio, soft drums)
    float musicLevel = 0;
    double musicClock = 0;
    int musicStep = -1;
    float padPh[3] = {0, 0, 0}, bassPh = 0, arpPh = 0, arpEnv = 0, arpF = 440, bassEnv = 0, kickEnv = 0, kickPh = 0, hatEnv = 0;
    float padLp = 0, musLp = 0;
    std::atomic<float> beepFreq{0}, beepDur{0}, beepVol{0};
    std::atomic<int> beepSerial{0};

    // audio thread state
    float sEngine = 1, tEngineCache = 1;
    float sRpm = 900, sThr = 0, sSpeed = 0, sSkid = 0, sSurf = 1, sBoost = 0, sCrowd = 0, sScrape = 0;
    float sLoose = 1;
    float roadLp = 0, roadLp2 = 0;                    // tarmac road roar
    float sqLp[2] = {0, 0}, sqBp[2] = {0, 0}, sqPhase = 0, sqEnv = 0;  // tyre squeal resonators
    double turboPhase = 0, beepPhase = 0, cyc = 0;
    float r1l = 0, r1b = 0, r2l = 0, r2b = 0;
    float lp1 = 0, lp2 = 0, noiseLp = 0, rumbleLp = 0, windLp = 0, skidLp = 0, skidHp = 0, crowdLp = 0, crowdLp2 = 0;
    float impactT = 0, popTimer = 0, impactEnv = 0, impactAmp = 0, impactPhase = 0;
    float beepEnv = 0, beepLeft = 0, beepF = 0, beepA = 0;
    int beepSeen = 0;
    float limiterCut = 0, limiterTimer = 0;
    unsigned int rng = 0x1234567u;
    float Noise() {
        rng ^= rng << 13; rng ^= rng >> 17; rng ^= rng << 5;
        return (rng & 0xFFFFFF) / 8388608.0f - 1.0f;
    }
};

}  // namespace rally
