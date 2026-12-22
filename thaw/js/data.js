// Balance tables. Most tuning happens here.
const WEAPONS = {
  pistol: { name: 'Watchman pistol', desc: 'Reliable. Quick to reload.', dmg: 15, rate: 5, mag: 12, reload: .95, spread: .035, speed: 27, life: .8, kick: .1 },
  nailgun: { name: 'Nail gun', desc: 'Very fast, short on punch.', dmg: 8.5, rate: 12, mag: 40, reload: 1.35, spread: .1, speed: 28, life: .6, kick: .07 },
  shotgun: { name: 'Bear shotgun', desc: 'Seven pellets. Best up close.', dmg: 10, rate: 1.5, mag: 6, reload: 1.5, spread: .2, pellets: 7, speed: 25, life: .36, kick: .32, knock: 5 },
  rifle: { name: 'Hunting rifle', desc: 'One heavy round through four bodies.', dmg: 62, rate: 1.7, mag: 6, reload: 1.5, spread: .005, pierce: 3, speed: 44, life: .8, kick: .3, knock: 4 },
  firework: { name: 'Festival rockets', desc: 'Fireworks that burst on impact.', dmg: 48, rate: 1.35, mag: 4, reload: 1.7, spread: .03, blast: 2.5, speed: 16, life: 1.2, kick: .25 },
  flamer: { name: 'Kerosene sprayer', desc: 'Short range. Everything burns.', dmg: 4.2, rate: 20, mag: 90, reload: 1.7, spread: .22, speed: 11, life: .44, pierce: 5, flame: true, kick: .02 },
};
const PERKS = {
  powder: { name: 'Heavy powder', desc: '+20% damage', icon: 'gun', max: 6 },
  hands: { name: 'Warm hands', desc: '+18% fire rate', icon: 'bolt', max: 5 },
  fingers: { name: 'Quick fingers', desc: 'Reload 25% faster', icon: 'bolt', max: 3 },
  mag: { name: 'Deep pockets', desc: '+35% magazine size', icon: 'gun', max: 3 },
  eye: { name: 'Keen eye', desc: '+10% chance of a double-damage hit', icon: 'star', max: 5 },
  drill: { name: 'Driller', desc: 'Shots pass through one more body', icon: 'gun', max: 3 },
  bounce: { name: 'Ricochet', desc: 'Shots bounce off one more wall', icon: 'gun', max: 3 },
  steady: { name: 'Steady aim', desc: '+30% damage while standing still', icon: 'star', max: 3 },
  boots: { name: 'Winter boots', desc: '+9% movement speed', icon: 'boot', max: 4 },
  coat: { name: 'Thick coat', desc: '+25 maximum health, and heals 25', icon: 'heart', max: 5 },
  lining: { name: 'Padded lining', desc: 'Take 12% less damage', icon: 'shield', max: 4 },
  tea: { name: 'Hot tea', desc: 'Every 8 kills heals 3', icon: 'heart', max: 4 },
  slip: { name: 'Slipstream', desc: 'Dash recovers 25% faster', icon: 'boot', max: 3 },
  heels: { name: 'Hot heels', desc: 'Dashing leaves a trail of fire', icon: 'flame', max: 3 },
  kerosene: { name: 'Kerosene rounds', desc: '20% chance to set the target alight', icon: 'flame', max: 4 },
  ice: { name: 'Black ice', desc: '18% chance to chill, halving speed', icon: 'flake', max: 4 },
  magnet: { name: 'Magnet pocket', desc: '+70% pickup range and +20% scrap', icon: 'coin', max: 3 },
  split: { name: 'Split shot', desc: 'Fire one extra projectile. −15% damage', icon: 'gun', max: 3, rare: true },
  keg: { name: 'Powder keg', desc: '15% of kills explode', icon: 'flame', max: 4, rare: true },
  wind: { name: 'Second wind', desc: 'One more dash charge', icon: 'boot', max: 2, rare: true },
  lantern: { name: 'Paper lantern', desc: 'A burning lantern circles you', icon: 'lantern', max: 5, rare: true },
  ember: { name: 'Last ember', desc: 'Survive one killing blow with half health', icon: 'flame', max: 1, rare: true },
};
const REWARDS = {
  weapon: { name: 'Weapon', desc: 'Pick a new weapon when it is clear', icon: 'gun', col: '#f7c65a' },
  supply: { name: 'Supplies', desc: 'Heals 40 and adds 10 maximum health', icon: 'heart', col: '#ff6f7d' },
  scrap: { name: 'Scrap cache', desc: '70 scrap for the vending machines', icon: 'coin', col: '#ffd98a' },
  danger: { name: 'Danger', desc: 'A bigger horde. A second, better perk', icon: 'skull', col: '#c79bff' },
};
const ZOMBIES = {
  walker: { hp: 30, spd: 1.9, dmg: 10, cost: 1, scale: 1, r: .42 },
  farmer: { hp: 44, spd: 1.6, dmg: 12, cost: 1.3, scale: 1.05, r: .44 },
  runner: { hp: 20, spd: 4, dmg: 8, cost: 1.5, scale: .92, r: .38 },
  spitter: { hp: 36, spd: 1.7, dmg: 9, cost: 2, scale: 1, r: .42, ranged: true },
  bloater: { hp: 58, spd: 1.55, dmg: 22, cost: 2.2, scale: 1.1, r: .55, burst: true },
  brute: { hp: 190, spd: 1.7, dmg: 20, cost: 5, scale: 1.45, r: .68, heavy: true },
  foreman: { hp: 1000, spd: 2.1, dmg: 20, scale: 2.1, r: 1, heavy: true, boss: 'The Foreman', moves: ['charge', 'slam', 'summon', 'charge'] },
  widow: { hp: 2200, spd: 2.3, dmg: 18, scale: 1.8, r: .8, heavy: true, boss: 'The Widow', moves: ['blink', 'fan', 'rain', 'ring', 'blink', 'fan', 'summon'] },
  thaw: { hp: 3400, spd: 2.2, dmg: 24, scale: 2.7, r: 1.2, heavy: true, boss: 'The Thaw', moves: ['slam', 'spiral', 'charge', 'rain', 'summon', 'ring'] },
};
const STOVE = {
  coat: { name: 'Mended coat', desc: '+10 starting health', icon: 'heart', max: 5 },
  powder: { name: 'Dry powder', desc: '+5% damage', icon: 'gun', max: 5 },
  soup: { name: 'Soup thermos', desc: 'Heal 6 on entering each area', icon: 'lantern', max: 3 },
  pockets: { name: 'Saved scrap', desc: 'Start with 25 more scrap', icon: 'coin', max: 3 },
  luck: { name: 'Lucky charm', desc: 'Rare perks turn up more often', icon: 'star', max: 3 },
  spare: { name: 'Gun cabinet', desc: 'Start with a random second weapon', icon: 'box', max: 1 },
};
const STAGES = 9;
