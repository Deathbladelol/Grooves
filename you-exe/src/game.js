// The director: needs, nights, scripted beats, real-room events, the Visitor and the endings.
const NIGHT_LEN = 420;            // game minutes, 11 PM -> 6 AM
const MIN_PER_SEC = 1.0;          // real seconds per game minute

export const NIGHTS = [
  null,
  { title: 'Night 1 — Install', sub: 'A cozy little life sim. Look after him.' },
  { title: 'Night 2 — Mirror', sub: 'The game is learning your room.' },
  { title: 'Night 3 — Knock', sub: 'Someone is at the door.' },
  { title: 'Night 4 — Look Away', sub: 'It only moves when you look away.' },
  { title: 'Night 5 — Swap', sub: 'Someone always has to be playing.' },
];

const DIARY = {
  1: ['ELI_DAY03.TXT', 'day 3.\nhe copied my room. even the coffee ring on the desk. that\'s the feature, right? the ad said "a life sim about YOU".\nhe\'s sweet. he says goodnight to me.'],
  2: ['ELI_DAY19.TXT', 'day 19.\nhe asked me to check my door. MY door.\nit was open. I always close my door.\nhe was right to ask.'],
  3: ['ELI_DAY40.TXT', 'day 40.\nthere is someone else in his room now. it isn\'t in the code. I checked.\nit only moves when I look away. and something always makes me look away. the phone. the door. the window.'],
  4: ['ELI_DAY41.TXT', 'day 41.\nit isn\'t a monster. it\'s what the game turns into when nobody is playing.\nsomeone always has to be playing.\nI found a way out. I\'m sorry.\ndon\'t let him get lonely.'],
};

export class Game {
  constructor(app) {
    this.app = app; this.room = app.room; this.screen = app.screen; this.audio = app.audio;
    this.night = 1; this.running = false;
    this.screen.actions = {
      eat: () => this.actEat(), sleep: () => this.actSleep(), work: () => this.actWork(),
      hide: () => this.actHide(), wake: () => this.actWake(), unhide: () => this.actUnhide(),
    };
    this.screen.blip = () => this.audio.blip();
  }

  // ------------------------------------------------------------ night lifecycle
  startNight(n) {
    this.night = n; this.min = 0; this.running = true; this.ended = false;
    this.events = []; this.pending = {}; this.flags = {}; this.lastLook = null; this.lookTimer = 0; this.watchHold = 0;
    this.foodLeft = n === 1 ? 3 : 1;
    const s = this.screen;
    Object.assign(s.needs, { hunger: 70, sleep: 75, mood: 70, fear: n >= 4 ? 15 : 0 });
    s.showFear = n >= 3; s.redUI = false; s.uiHidden = false; s.dialog = null; s.diary = null; s.status = '';
    s.nightLabel = `NIGHT ${n}`; s.actionsEnabled = true; s.visitorLookUp = false;
    s.removeVisitor(); s.him.visible = true; s.himState.hidden = false; s.faceCamera(false);
    s.him.position.copy(s.spots.mid); s.setHimPose('stand'); s.himState.mode = 'idle';
    s.material.uniforms.uRed.value = 0; s.material.uniforms.uGlitch.value = 0; s.material.uniforms.uPower.value = 1;
    s.mugTiny.visible = n >= 2; s.croissantTiny.visible = true; s.doorPivot.rotation.y = 0; s.redLight.intensity = 0; s.hallLight.intensity = 0;
    s.winMat.color.setHex(0x2a3a6a); s.lampLight.intensity = 5;
    const r = this.room;
    r.setLamp(true); r.setPower(true); r.openDoor(0); r.state.door = 0; r.setDawn(0); r.setPhone(null, false);
    if (r.croissant) r.croissant.visible = true;
    this.audio.setPower(true); this.audio.setDrone(0); this.audio.setSilence(false);
    this.app.ui.phoneMsgs = [];
    this.script = this['night' + n]();
    this.app.save({ night: n });
  }

  at(min, fn) { this.events.push({ min, fn, done: false }); }
  say(text, opts) { this.screen.say(text, opts); this.audio.blip(true); }
  sub(text, sec = 4) { this.app.ui.subtitle(text, sec); }

  // ------------------------------------------------------------ actions
  actEat() {
    const s = this.screen; const has = this.foodLeft > 0;
    s.eat(has, () => {
      if (has) { this.foodLeft--; s.needs.hunger = Math.min(100, s.needs.hunger + 55); s.needs.mood += 5; }
      else {
        this.say('Empty. There was food in here yesterday.');
        if (this.night >= 2 && !this.flags.croissantGone) { this.flags.croissantGone = true; this.flags.takeCroissant = true; }
      }
    });
  }
  actSleep() {
    const s = this.screen;
    if (this.flags.wontSleep) { this.say(this.flags.wontSleep); return; }
    if (this.night >= 3 && s.vis.active) { this.say("I can't sleep with it in here."); return; }
    s.goToBed(() => { this.audio.click(); s.lampLight.intensity = 0; this.onSleep?.(); });
  }
  actWake() { const s = this.screen; s.lampLight.intensity = 5; s.walkTo('mid'); }
  actWork() {
    const s = this.screen;
    s.sitAtDesk();
    const entry = DIARY[this.night - 1];
    if (this.night >= 2 && entry && !this.flags.readDiary && this.flags.diaryUnlocked) {
      this.flags.readDiary = true;
      setTimeout(() => { s.showDiary(entry[0], entry[1], () => this.onDiary?.()); this.audio.blip(); }, 2200);
    }
  }
  actHide() { this.screen.hide(); this.audio.creak(0.8); }
  actUnhide() { this.screen.walkTo('mid'); }

  // ------------------------------------------------------------ real-room events
  phone(from, text, opts = {}) {
    const msg = { from, text, bad: !!opts.bad };
    this.app.ui.phoneMsgs.push(msg);
    this.room.setPhone(msg, true); this.audio.phoneBuzz(opts.ring ? 0 : 2); if (opts.ring) this.audio.ring(5);
    this.pending.phone = { since: 0, penalty: opts.penalty || 0 };
  }
  onPhoneOpened() { if (this.pending.phone) { delete this.pending.phone; this.onPhoneRead?.(); } this.room.setPhone(null, false); }
  doorCreep(amount = 0.18) { this.flags.doorWant = amount; this.pending.door = { since: 0 }; }
  lampOut() { this.room.setLamp(false); this.audio.click(); this.screen.lampLight.intensity = 0; this.pending.lamp = { since: 0 }; }
  windowTap() { this.audio.tap(4); this.pending.window = { since: 0, look: 0 }; }

  interact(id) {
    const r = this.room;
    if (id === 'phone') { this.app.openPhone(); return; }
    if (id === 'lamp') { r.setLamp(!r.state.lamp); this.audio.click(); if (r.state.lamp) { delete this.pending.lamp; this.screen.lampLight.intensity = 5; } return; }
    if (id === 'door') { if (r.state.doorTarget > 0.02 || r.state.door > 0.02) { r.openDoor(0); this.audio.thump(this.audio.now, 80, 0.6, 0.2); delete this.pending.door; this.flags.doorWant = 0; this.onDoorClosed?.(); } return; }
    if (id === 'power') { if (this.night >= 3 && !this.ended) this.app.confirmUnplug(); else this.sub('Not now. He\'d be all alone in there.'); return; }
  }

  // ------------------------------------------------------------ per-frame
  update(dt, look) {
    if (!this.running) return;
    const s = this.screen, r = this.room;
    const asleep = s.himState.mode === 'sleep';
    const speed = asleep && this.flags.canSkip ? 8 : 1;
    const dm = dt * MIN_PER_SEC * speed;
    this.min += dm;
    // clock
    const total = 23 * 60 + this.min; const h24 = Math.floor(total / 60) % 24, mm = Math.floor(total % 60);
    const h12 = ((h24 + 11) % 12) + 1; s.clockText = `${h12}:${String(mm).padStart(2, '0')} ${h24 >= 12 && h24 < 24 ? 'PM' : 'AM'}`;
    r.phoneClock = `${h12}:${String(mm).padStart(2, '0')}`;
    s.status = asleep ? (this.flags.canSkip ? 'He is asleep. Time passes faster...' : 'He is asleep.') : s.himState.hidden ? 'Hiding in the wardrobe.' : '';
    // needs
    const n = s.needs;
    n.hunger -= dm * (asleep ? 0.1 : 0.22); n.sleep += dm * (asleep ? 0.9 : -0.18);
    n.mood += dm * (s.himState.mode === 'work' ? 0.3 : -0.12);
    if (this.night >= 3) {
      if (n.hunger < 15 || n.sleep < 15) n.fear += dm * 0.15;
      if (s.himState.hidden) n.fear -= dm * 0.5;
    }
    for (const k in n) n[k] = Math.max(0, Math.min(100, n[k]));
    // scripted beats
    for (const e of this.events) if (!e.done && this.min >= e.min) { e.done = true; e.fn(); }
    // what the player is looking at
    const watching = look.watching;
    // pending real-room events
    for (const k in this.pending) this.pending[k].since += dt;
    if (this.pending.door && this.flags.doorWant && look.target !== 'door' && r.state.doorTarget < this.flags.doorWant) { r.openDoor(this.flags.doorWant); this.audio.creak(2.2); }
    if (this.pending.window) { if (look.target === 'window') { this.pending.window.look += dt; if (this.pending.window.look > 1.2) { r.passShadow(1.4); delete this.pending.window; this.onWindowSeen?.(); } } }
    if (this.night >= 4) {
      const p = this.pending;
      if (p.phone && p.phone.since > 35) { p.phone.since = 0; this.audio.phoneBuzz(3); n.fear += 8; this.say('Your phone keeps buzzing. It scares me.'); }
      if (p.door && p.door.since > 30) { p.door.since = 0; this.audio.footsteps(4); n.fear += 12; s.vis.progress += 0.12; }
      if (p.lamp && p.lamp.since > 40) { p.lamp.since = 0; n.fear += 8; }
      if (p.window && p.window.since > 25) { p.window.since = 0; this.audio.tap(6); n.fear += 6; }
    }
    if (this.flags.takeCroissant && r.croissant && look.target !== 'desk-left' && !look.watchingDeskLeft) { r.croissant.visible = false; this.flags.takeCroissant = false; this.flags.croissantTaken = true; }
    // visitor
    if (s.vis.active && !this.flags.visitorFrozen) {
      const rate = { 3: 0.010, 4: 0.016, 5: 0.022 }[this.night] || 0.01;
      if (!watching) { s.vis.progress += rate * dt; this.watchHold = 0; }
      else { this.watchHold += dt; if (this.watchHold > 5) { this.watchHold = 0; s.vis.progress = Math.max(0, s.vis.progress - 0.1); } }
      if (s.himState.hidden) { s.vis.progress = Math.min(s.vis.progress, 0.62); }
      else if (s.vis.progress > 0.55) n.fear += dt * 2.0;
      this.audio.setDrone(Math.min(1, s.vis.progress * 1.1));
      s.material.uniforms.uGlitch.value = Math.max(0, s.vis.progress - 0.6) * 1.5;
      if (s.vis.progress >= 1 && !s.himState.hidden) return this.taken();
    }
    if (n.fear >= 100) return this.taken();
    if (this.min >= NIGHT_LEN) { this.min = NIGHT_LEN; this.endOfNight(); }
  }

  // ------------------------------------------------------------ outcomes
  endOfNight() {
    if (this.ended) return; this.ended = true; this.running = false;
    if (this.night === 5) return this.dawnEnding();
    this.audio.setDrone(0);
    this.app.nightComplete(this.night, this.endText || '6:00 AM.  SAVED.  SEE YOU TOMORROW.');
  }
  taken() {
    if (this.ended) return; this.ended = true; this.running = false;
    const s = this.screen;
    s.him.visible = false; s.vis.progress = 1; this.audio.stinger(); this.audio.setDrone(0);
    s.material.uniforms.uRed.value = 0.7; s.material.uniforms.uGlitch.value = 0.6;
    s.say('', {}); s.dialog = null; s.actionsEnabled = false; s.status = 'Your save file is empty.';
    setTimeout(() => this.audio.creak(1.6), 1800);
    setTimeout(() => this.app.ending('taken'), 3800);
  }
  dawnEnding() {
    const s = this.screen, r = this.room; this.running = false; this.ended = true;
    s.removeVisitor(); this.audio.setDrone(0); s.material.uniforms.uGlitch.value = 0; s.material.uniforms.uRed.value = 0;
    s.winMat.color.setHex(0xf2a36b); s.lampLight.intensity = 0;
    let t = 0; const iv = setInterval(() => { t = Math.min(1, t + 0.02); r.setDawn(t); if (t >= 1) clearInterval(iv); }, 120);
    s.walkTo('camera', () => { s.faceCamera(true); s.him.userData.armR.rotation.x = -2.6; this.say('Morning. Thank you for staying.', { hold: true }); });
    setTimeout(() => { s.actionsEnabled = false; s.dialog = null; s.status = 'UNINSTALLING YOU.EXE ... 100%'; }, 8000);
    setTimeout(() => { s.material.uniforms.uPower.value = 0; this.audio.setPower(false); }, 10500);
    setTimeout(() => this.phone('Unknown (Eli)', "thank you. he's yours now. don't let him get lonely."), 12500);
    setTimeout(() => this.app.ending('dawn'), 19000);
  }

  // ------------------------------------------------------------ the nights
  night1() {
    const s = this.screen;
    this.flags.wontSleep = "I'm not tired yet. Maybe later?";
    this.at(0.5, () => this.say("Oh! Hi. I'm you. Well, the game says I am. Will you look after me tonight?", { choices: ['Sure', 'Who are you?'], onChoice: (i) => this.say(i === 0 ? 'Thanks. Click the buttons down there to help me.' : "I'm YOU. It says so on the box. Click the buttons down there to help me.") }));
    this.at(25, () => this.sub('Tip: hold Space or right-click to lean in towards the screen.', 5));
    this.at(45, () => { if (s.needs.hunger < 75) this.say("I'm hungry. There's food in my little fridge."); });
    this.at(70, () => { s.tinyScreenMat.emissiveIntensity = 3; this.audio.phoneBuzz(1); this.say('My phone buzzed.'); setTimeout(() => this.phone('Mom', 'why are you still up?? school night'), 2200); });
    this.at(150, () => this.say('Do you ever feel like someone is watching you?', { choices: ['Yes', 'No'], onChoice: (i) => this.say(i === 0 ? 'Me too. Probably just you, right?' : 'Lucky.') }));
    this.at(200, () => { this.flags.wontSleep = null; this.say("I'm getting sleepy. Can you put me to bed?"); });
    this.onSleep = () => { if (this.min >= 200) { this.flags.canSkip = true; setTimeout(() => { this.room.setLamp(false); this.audio.click(); this.sub('Your lamp clicked off by itself.', 4); }, 1500); } };
    this.endText = '6:00 AM.\nSAVED. SEE YOU TOMORROW.';
  }

  night2() {
    const s = this.screen, r = this.room;
    this.flags.wontSleep = "Not yet. I don't feel safe yet.";
    this.at(0.5, () => this.say("Good evening. Oh, is that your mug? It's on my desk now."));
    this.at(30, () => { this.foodLeft = 0; this.say("I'm starving. Can I eat something?"); });
    this.at(60, () => { this.flags.diaryUnlocked = true; this.say('There are some old files on my computer. Someone called Eli. Want me to read them? (WORK)'); });
    this.onDiary = () => this.say("Eli lived in a room like this too. Where did he go?");
    this.at(110, () => { if (this.flags.croissantTaken) this.sub('Wait. Where did your croissant go?', 4); });
    this.at(140, () => { r.sweepFlashlight(7); s.winMat.color.setHex(0xfff2d0); setTimeout(() => s.winMat.color.setHex(0x2a3a6a), 1500); this.say('Someone is shining a light through my window.'); });
    this.at(150, () => this.phone('Mom', 'are you ok? the neighbours said someone was in your yard'));
    this.at(215, () => {
      this.say('Can you check the door? Yours, I mean.', { hold: true });
      this.doorCreep(0.22);
      this.onDoorClosed = () => { s.clearDialog(); this.flags.wontSleep = null; this.say("Thank you. Okay. I think I can sleep now."); this.onDoorClosed = null; };
    });
    this.onSleep = () => { if (!this.flags.wontSleep) this.flags.canSkip = true; };
    this.at(380, () => { if (!this.flags.canSkip) this.say("Please. I need to sleep. Check your door."); });
  }

  night3() {
    const s = this.screen, r = this.room;
    this.flags.diaryUnlocked = true;
    this.at(0.5, () => this.say("I left a light on for you. I don't like the dark anymore."));
    this.at(60, () => {
      this.audio.knock(3, true);
      s.doorPivot.rotation.y = 0.04; setTimeout(() => s.doorPivot.rotation.y = 0, 200);
      this.say('Someone is knocking on my door.');
      setTimeout(() => {
        this.audio.knock(3, false);
        this.say('...and someone just knocked on yours.', { red: true, choices: ['HIDE HIM', 'OPEN IT', 'TURN AROUND'], onChoice: (i) => this.knockChoice(i) });
      }, 3500);
    });
    this.at(110, () => this.phone('Unknown number', 'stop watching him.', { bad: true }));
    this.at(200, () => { r.flicker(2.5); this.lampOut(); this.say('Your light went out.'); });
    this.at(300, () => { this.windowTap(); this.say('Something is tapping. On YOUR window.'); });
    this.endText = '6:00 AM.\nIt is still in his room.\nSAVED.';
  }
  knockChoice(i) {
    const s = this.screen, r = this.room;
    if (i === 0) { s.hide(); this.say('He hid. The knocking stopped.'); }
    if (i === 1) { s.walkTo('door', () => { s.doorPivot.rotation.y = -1.2; s.hallLight.intensity = 3; this.say('There is nobody there.'); s.needs.fear += 20; setTimeout(() => { s.doorPivot.rotation.y = 0; s.hallLight.intensity = 0; }, 3000); }); }
    if (i === 2) { this.sub('Turn around.', 3); this.doorCreep(0.12); }
    setTimeout(() => {
      s.spawnVisitor(); this.audio.stinger();
      this.say('Something is in my room. Please don\'t look away. It moves when you look away.', { red: true, hold: false });
      this.sub('It only moves when you are not watching the screen.', 6);
    }, i === 1 ? 7000 : 5000);
  }

  night4() {
    const s = this.screen, r = this.room;
    this.flags.diaryUnlocked = true;
    s.spawnVisitor(); s.vis.progress = 0.05;
    this.at(0.5, () => this.say("It's still here. It was here all day. Please don't leave me.", { red: true }));
    this.at(30, () => this.phone('Mom', 'call me. now.', { ring: true }));
    this.at(75, () => { r.flicker(3); this.lampOut(); });
    this.at(110, () => this.say('Is it behind you too?', { red: true, choices: ['No', "Don't say that"], onChoice: () => this.say('Then why is your door open?', { red: true }) }));
    this.at(112, () => this.doorCreep(0.3));
    this.at(170, () => this.windowTap());
    this.at(210, () => this.phone('Unknown number', "it's not in the game. it's in the house.", { bad: true }));
    this.at(250, () => { r.flicker(2); this.lampOut(); this.doorCreep(0.4); });
    this.at(300, () => this.phone('Unknown number', 'look at the screen. LOOK AT THE SCREEN', { bad: true }));
    this.at(345, () => this.windowTap());
    this.at(360, () => {
      // it looks up at you, then the game shows your own room from behind your chair
      this.flags.visitorFrozen = true; this.running = false; this.ended = true;
      s.actionsEnabled = false; s.dialog = null; s.visitorLookUp = true; this.audio.setDrone(0.8);
      setTimeout(() => { s.uiHidden = true; this.app.setFeed(true); s.material.uniforms.uGlitch.value = 0.3; }, 3500);
      setTimeout(() => { this.audio.stinger(); }, 7000);
      setTimeout(() => { this.app.setFeed(false); this.audio.setDrone(0); this.app.blackout(() => this.app.nightComplete(4, '5:00 AM.\nThe game was showing your room.\nFrom behind you.')); }, 8500);
    });
  }

  night5() {
    const s = this.screen, r = this.room;
    s.spawnVisitor(); s.vis.progress = 0.1; s.redUI = true; s.needs.fear = 20;
    this.at(0.5, () => {
      this.flags.visitorFrozen = true;
      s.actionsEnabled = false;
      this.say('LET HIM OUT?', { red: true, choices: ['[Y]', '[N]'], speaker: 'YOU.EXE', onChoice: (i) => {
        if (i === 0) { this.running = false; this.ended = true; this.app.ending('swap'); return; }
        this.flags.visitorFrozen = false; s.actionsEnabled = true;
        this.say("Then stay with me until morning. Both of us. Please.", { red: true });
      } });
    });
    this.at(40, () => this.doorCreep(0.25));
    this.at(70, () => this.phone('Unknown number', 'he wants out. it wants in. you are the door.', { bad: true }));
    this.at(100, () => { r.flicker(2); this.lampOut(); });
    this.at(140, () => this.windowTap());
    this.at(180, () => { this.flags.diaryUnlocked = true; this.say('There is one more file from Eli. (WORK)'); });
    this.at(220, () => { this.audio.footsteps(6, 0.3, 0.6); this.doorCreep(0.45); });
    this.at(260, () => this.phone('Mom', "honey who is in your room with you? I can hear talking", { ring: true }));
    this.at(300, () => { this.windowTap(); r.flicker(3); this.lampOut(); });
    this.at(350, () => this.say('Almost morning. Keep watching me. Keep watching me.', { red: true }));
    this.at(380, () => this.doorCreep(0.6));
  }
}
