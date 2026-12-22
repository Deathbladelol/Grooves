// ================= the real light (handoff v16) and what the game has added since =================
// colours of the glow under loot, by tier: red, green, blue, strength
Object.assign(LLCOL, { lt1: [.45, 1, .38, 1.1], lt2: [.35, .68, 1, 1.3], lt3: [.76, .46, 1, 1.5], lt4: [1, .66, .20, 1.9], frost: [.62, .82, 1.05, 1.5] });
// inside a wreck the light comes back off the planks, so chests and crates in a corner can still be made out
function holdGlow() { return wkHold(G.p.x, G.p.y) ? [.42, .36, .34] : null; }
// co-op: a friend carries a light too
function mateLight(l) { const R = REM; if (!R || !COOP.mate || R.layer !== G.p.layer || !vis(R.x, R.y, 70)) return; const cave = R.layer === 1; l.push([R.x, R.y - 6, R.lamp === 2 ? cave ? 56 : 50 : cave ? 30 : 20, R.lamp === 2 ? 'warm' : null, 8, R.lamp === 2 ? 'warm' : 'dim']); }
