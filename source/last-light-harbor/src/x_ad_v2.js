// ================= v2 character sprites: 8-direction sheets with real animation frames =================
// Rows top to bottom: S, SE, E, NE, N, NW, W, SW. Columns are frames. Each sheet's pivot is the feet.
// The art has twice the pixels of the world art, so each sprite pixel is half a world unit. The main canvas
// is drawn at RS (2) canvas pixels per world unit, so the new characters keep their detail at the old size.
const V2META = { // every sheet from the sprite handoff (v1-v9), then the bosses and new dead sculpted for this game
  'mother_float': { file: 'mother_float_sheet.png', fw: 112, fh: 128, n: 4, fps: 5, once: false, px: 56, py: 112 },
  'mother_cast': { file: 'mother_cast_sheet.png', fw: 112, fh: 128, n: 5, fps: 8, once: true, px: 56, py: 112 },
  'warden_idle': { file: 'warden_idle_sheet.png', fw: 96, fh: 96, n: 2, fps: 2, once: false, px: 48, py: 80 },
  'warden_walk': { file: 'warden_walk_sheet.png', fw: 96, fh: 96, n: 4, fps: 6, once: false, px: 48, py: 80 },
  'warden_attack': { file: 'warden_attack_sheet.png', fw: 96, fh: 96, n: 6, fps: 10, once: true, px: 48, py: 80 },
'lurker_idle': { file: 'lurker_idle_sheet.png', fw: 48, fh: 40, n: 2, fps: 2, once: false, px: 24, py: 27 },
  'lurker_walk': { file: 'lurker_walk_sheet.png', fw: 48, fh: 40, n: 4, fps: 14, once: false, px: 24, py: 27 },
  'lurker_attack': { file: 'lurker_attack_sheet.png', fw: 48, fh: 40, n: 4, fps: 12, once: true, px: 24, py: 27, combat: {"active_frames": [3], "reach_px": 22} },
  'geode_idle': { file: 'geode_idle_sheet.png', fw: 72, fh: 72, n: 2, fps: 2, once: false, px: 36, py: 58 },
  'geode_walk': { file: 'geode_walk_sheet.png', fw: 72, fh: 72, n: 4, fps: 5, once: false, px: 36, py: 58 },
  'geode_attack': { file: 'geode_attack_sheet.png', fw: 72, fh: 72, n: 6, fps: 13, once: true, px: 36, py: 58, combat: {"active_frames": [4], "reach_px": 30} },
  'glowslime_idle': { file: 'glowslime_idle_sheet.png', fw: 40, fh: 40, n: 2, fps: 2, once: false, px: 20, py: 31 },
  'glowslime_walk': { file: 'glowslime_walk_sheet.png', fw: 40, fh: 40, n: 4, fps: 6, once: false, px: 20, py: 31 },
  'glowslime_attack': { file: 'glowslime_attack_sheet.png', fw: 40, fh: 40, n: 4, fps: 12, once: true, px: 20, py: 31, combat: {"active_frames": [3], "reach_px": 22} },
  'miner_idle': { file: 'miner_idle_sheet.png', fw: 56, fh: 56, n: 2, fps: 2, once: false, px: 28, py: 46 },
  'miner_walk': { file: 'miner_walk_sheet.png', fw: 56, fh: 56, n: 4, fps: 7, once: false, px: 28, py: 46 },
  'miner_attack': { file: 'miner_attack_sheet.png', fw: 56, fh: 56, n: 6, fps: 13, once: true, px: 28, py: 46, combat: {"active_frames": [4], "reach_px": 22} },
  'geode_rest': { file: 'geode_rest_sheet.png', fw: 72, fh: 72, n: 1, fps: 1, once: false, px: 36, py: 58 },
  'gloombat_idle': { file: 'gloombat_idle_sheet.png', fw: 48, fh: 56, n: 4, fps: 11, once: false, px: 24, py: 46 },
  'gloombat_attack': { file: 'gloombat_attack_sheet.png', fw: 48, fh: 56, n: 4, fps: 14, once: true, px: 24, py: 46, combat: {"active_frames": [3], "reach_px": 20} },
'an_cow': { file: 'an_cow_sheet.png', fw: 64, fh: 60, n: 13, fps: 1, once: false, px: 32, py: 42 },
  'an_cow2': { file: 'an_cow2_sheet.png', fw: 64, fh: 60, n: 13, fps: 1, once: false, px: 32, py: 42 },
  'an_sheep': { file: 'an_sheep_sheet.png', fw: 52, fh: 48, n: 13, fps: 1, once: false, px: 26, py: 34 },
  'an_sheep2': { file: 'an_sheep2_sheet.png', fw: 52, fh: 48, n: 13, fps: 1, once: false, px: 26, py: 34 },
  'an_shorn': { file: 'an_shorn_sheet.png', fw: 52, fh: 48, n: 8, fps: 1, once: false, px: 26, py: 34 },
  'an_pig': { file: 'an_pig_sheet.png', fw: 52, fh: 48, n: 13, fps: 1, once: false, px: 26, py: 34 },
  'an_pig2': { file: 'an_pig2_sheet.png', fw: 52, fh: 48, n: 13, fps: 1, once: false, px: 26, py: 34 },
  'an_boar': { file: 'an_boar_sheet.png', fw: 52, fh: 48, n: 13, fps: 1, once: false, px: 26, py: 34 },
  'an_deer': { file: 'an_deer_sheet.png', fw: 56, fh: 64, n: 13, fps: 1, once: false, px: 28, py: 46 },
  'an_rabbit': { file: 'an_rabbit_sheet.png', fw: 32, fh: 32, n: 13, fps: 1, once: false, px: 16, py: 22 },
  'an_rabbit2': { file: 'an_rabbit2_sheet.png', fw: 32, fh: 32, n: 13, fps: 1, once: false, px: 16, py: 22 },
  'an_pony': { file: 'an_pony_sheet.png', fw: 72, fh: 72, n: 13, fps: 1, once: false, px: 36, py: 50 },
  'an_pony2': { file: 'an_pony2_sheet.png', fw: 72, fh: 72, n: 13, fps: 1, once: false, px: 36, py: 50 },
  'an_goat': { file: 'an_goat_sheet.png', fw: 52, fh: 48, n: 5, fps: 1, once: false, px: 26, py: 34 },
  'an_duck': { file: 'an_duck_sheet.png', fw: 32, fh: 36, n: 13, fps: 1, once: false, px: 16, py: 26 },
  'an_duck2': { file: 'an_duck2_sheet.png', fw: 32, fh: 36, n: 13, fps: 1, once: false, px: 16, py: 26 },
  'an_hen': { file: 'an_hen_sheet.png', fw: 24, fh: 24, n: 5, fps: 1, once: false, px: 12, py: 17 },
  'finback_idle': { file: 'finback_idle_sheet.png', fw: 72, fh: 72, n: 4, fps: 6, once: false, px: 36, py: 42 },
  'finback_attack': { file: 'finback_attack_sheet.png', fw: 72, fh: 72, n: 4, fps: 5, once: true, px: 36, py: 42, combat: {"active_frames": [3], "reach_px": 40} },
  'stinger_idle': { file: 'stinger_idle_sheet.png', fw: 44, fh: 48, n: 4, fps: 4, once: false, px: 22, py: 26 },
  'stinger_attack': { file: 'stinger_attack_sheet.png', fw: 44, fh: 48, n: 4, fps: 3.4, once: true, px: 22, py: 26, combat: {"active_frames": [3], "reach_px": 40} },
  'shellback_idle': { file: 'shellback_idle_sheet.png', fw: 72, fh: 68, n: 4, fps: 3, once: false, px: 36, py: 42 },
  'shellback_walk': { file: 'shellback_walk_sheet.png', fw: 72, fh: 68, n: 4, fps: 7, once: false, px: 36, py: 42 },
  'shellback_attack': { file: 'shellback_attack_sheet.png', fw: 72, fh: 68, n: 4, fps: 7, once: true, px: 36, py: 42, combat: {"active_frames": [3], "reach_px": 40} },
  'shellback_rest': { file: 'shellback_rest_sheet.png', fw: 72, fh: 68, n: 1, fps: 1, once: false, px: 36, py: 42 },
  'reacher_idle': { file: 'reacher_idle_sheet.png', fw: 148, fh: 148, n: 4, fps: 4, once: false, px: 74, py: 90 },
  'reacher_attack': { file: 'reacher_attack_sheet.png', fw: 148, fh: 148, n: 5, fps: 2.6, once: true, px: 74, py: 90, combat: {"active_frames": [3], "reach_px": 68} },
  'falselight_idle': { file: 'falselight_idle_sheet.png', fw: 156, fh: 156, n: 4, fps: 4, once: false, px: 78, py: 96 },
  'falselight_attack': { file: 'falselight_attack_sheet.png', fw: 156, fh: 156, n: 4, fps: 6, once: true, px: 78, py: 96, combat: {"active_frames": [3], "reach_px": 60} },
  'hound_idle': { file: 'hound_idle_sheet.png', fw: 56, fh: 48, n: 2, fps: 2, once: false, px: 28, py: 36 },
  'hound_walk': { file: 'hound_walk_sheet.png', fw: 56, fh: 48, n: 4, fps: 11, once: false, px: 28, py: 36 },
  'hound_attack': { file: 'hound_attack_sheet.png', fw: 56, fh: 48, n: 4, fps: 14, once: true, px: 28, py: 36, combat: {"active_frames": [3], "reach_px": 20} },
  'runner_idle': { file: 'runner_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 40 },
  'runner_walk': { file: 'runner_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 11, once: false, px: 24, py: 40 },
  'runner_attack': { file: 'runner_attack_sheet.png', fw: 48, fh: 48, n: 6, fps: 15, once: true, px: 24, py: 40, combat: {"active_frames": [4], "reach_px": 24} },
  'breaker_idle': { file: 'breaker_idle_sheet.png', fw: 80, fh: 80, n: 2, fps: 2, once: false, px: 40, py: 66 },
  'breaker_walk': { file: 'breaker_walk_sheet.png', fw: 80, fh: 80, n: 4, fps: 6, once: false, px: 40, py: 66 },
  'breaker_attack': { file: 'breaker_attack_sheet.png', fw: 80, fh: 80, n: 6, fps: 15, once: true, px: 40, py: 66, combat: {"active_frames": [4], "reach_px": 30} },
  'bomber_idle': { file: 'bomber_idle_sheet.png', fw: 56, fh: 56, n: 2, fps: 2, once: false, px: 28, py: 46 },
  'bomber_walk': { file: 'bomber_walk_sheet.png', fw: 56, fh: 56, n: 4, fps: 7, once: false, px: 28, py: 46 },
  'bomber_attack': { file: 'bomber_attack_sheet.png', fw: 56, fh: 56, n: 6, fps: 15, once: true, px: 28, py: 46, combat: {"active_frames": [4], "reach_px": 23} },
  'shield_idle': { file: 'shield_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 40 },
  'shield_walk': { file: 'shield_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 7, once: false, px: 24, py: 40 },
  'shield_attack': { file: 'shield_attack_sheet.png', fw: 48, fh: 48, n: 6, fps: 15, once: true, px: 24, py: 40, combat: {"active_frames": [4], "reach_px": 22} },
  'shieldless_idle': { file: 'shieldless_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 40 },
  'shieldless_walk': { file: 'shieldless_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 7, once: false, px: 24, py: 40 },
  'shieldless_attack': { file: 'shieldless_attack_sheet.png', fw: 48, fh: 48, n: 6, fps: 15, once: true, px: 24, py: 40, combat: {"active_frames": [4], "reach_px": 22} },
  'hero_idle': { file: 'hero_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 38 },
  'hero_walk': { file: 'hero_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 8, once: false, px: 24, py: 38 },
  'hero_armedidle': { file: 'hero_armedidle_sheet.png', fw: 64, fh: 64, n: 2, fps: 2, once: false, px: 32, py: 46 },
  'hero_armedwalk': { file: 'hero_armedwalk_sheet.png', fw: 64, fh: 64, n: 4, fps: 8, once: false, px: 32, py: 46 },
  'hero_thrust': { file: 'hero_thrust_sheet.png', fw: 96, fh: 96, n: 6, fps: 12, once: true, px: 48, py: 62, combat: {"active_frames": [3, 4], "shape": "line from pivot along facing", "reach_px": 35, "width_px": 10} },
  'hero_sweep': { file: 'hero_sweep_sheet.png', fw: 96, fh: 96, n: 7, fps: 14, once: true, px: 48, py: 62, combat: {"active_frames": [3, 4], "shape": "half-circle in front of facing", "radius_px": 34} },
  'hero_spin': { file: 'hero_spin_sheet.png', fw: 96, fh: 96, n: 8, fps: 14, once: true, px: 48, py: 62, combat: {"active_frames": [3, 4, 5, 6], "shape": "full circle around pivot", "radius_px": 34} },
  'hero_throw': { file: 'hero_throw_sheet.png', fw: 96, fh: 96, n: 6, fps: 12, once: true, px: 48, py: 62, combat: {"spawn_projectile_on_frame": 4, "spawn_offset_px": {"forward": 14, "up": 24}, "projectile": "spearfly_fly_sheet.png", "suggested_speed_px_per_s": 240} },
  'spearfly_fly': { file: 'spearfly_fly_sheet.png', fw: 64, fh: 64, n: 2, fps: 10, once: false, px: 32, py: 32, combat: {"note": "pivot is the spear's middle; draw it ~20 px above its ground shadow"} },
  'elder_idle': { file: 'elder_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 38 },
  'elder_walk': { file: 'elder_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 6, once: false, px: 24, py: 38 },
  'chicken_walk': { file: 'chicken_walk_sheet.png', fw: 24, fh: 24, n: 4, fps: 8, once: false, px: 12, py: 17 },
  'chicken_peck': { file: 'chicken_peck_sheet.png', fw: 24, fh: 24, n: 3, fps: 8, once: true, px: 12, py: 17 },
  'stalker_float': { file: 'stalker_float_sheet.png', fw: 64, fh: 64, n: 4, fps: 6, once: false, px: 32, py: 51 },
  'stalker_lunge': { file: 'stalker_lunge_sheet.png', fw: 64, fh: 64, n: 4, fps: 10, once: true, px: 32, py: 51 },
  'hero_machete-slash': { file: 'hero_machete-slash_sheet.png', fw: 128, fh: 128, n: 5, fps: 16, once: true, px: 64, py: 78 },
  'hero_machete-backslash': { file: 'hero_machete-backslash_sheet.png', fw: 128, fh: 128, n: 5, fps: 16, once: true, px: 64, py: 78 },
  'hero_baxe-chop': { file: 'hero_baxe-chop_sheet.png', fw: 128, fh: 128, n: 6, fps: 12, once: true, px: 64, py: 78 },
  'hero_club-smash': { file: 'hero_club-smash_sheet.png', fw: 128, fh: 128, n: 7, fps: 10, once: true, px: 64, py: 78 },
  'hero_katana-slash': { file: 'hero_katana-slash_sheet.png', fw: 128, fh: 128, n: 5, fps: 18, once: true, px: 64, py: 78 },
  'hero_katana-upslash': { file: 'hero_katana-upslash_sheet.png', fw: 128, fh: 128, n: 5, fps: 18, once: true, px: 64, py: 78 },
  'hero_trident-lunge': { file: 'hero_trident-lunge_sheet.png', fw: 128, fh: 128, n: 6, fps: 14, once: true, px: 64, py: 78 },
  'hero_staff-cast': { file: 'hero_staff-cast_sheet.png', fw: 128, fh: 128, n: 6, fps: 10, once: true, px: 64, py: 78 },
  'hero_sling-shoot': { file: 'hero_sling-shoot_sheet.png', fw: 128, fh: 128, n: 5, fps: 12, once: true, px: 64, py: 78 },
  'hero_bow-shoot': { file: 'hero_bow-shoot_sheet.png', fw: 128, fh: 128, n: 5, fps: 10, once: true, px: 64, py: 78 },
  'hero_xbow-shoot': { file: 'hero_xbow-shoot_sheet.png', fw: 128, fh: 128, n: 5, fps: 10, once: true, px: 64, py: 78 },
  'hero_pistol-fire': { file: 'hero_pistol-fire_sheet.png', fw: 128, fh: 128, n: 5, fps: 10, once: true, px: 64, py: 78 },
  'hero_knife-throw': { file: 'hero_knife-throw_sheet.png', fw: 128, fh: 128, n: 4, fps: 14, once: true, px: 64, py: 78 },
  'hero_bomb-lob': { file: 'hero_bomb-lob_sheet.png', fw: 128, fh: 128, n: 6, fps: 10, once: true, px: 64, py: 78 },
  'walker_idle': { file: 'walker_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 38 },
  'walker_walk': { file: 'walker_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 8, once: false, px: 24, py: 38 },
  'walker_attack': { file: 'walker_attack_sheet.png', fw: 64, fh: 64, n: 4, fps: 10, once: true, px: 32, py: 46, combat: {"active_frames": [3], "shape": "arc in front of facing", "reach_px": 18} },
  'drowned_idle': { file: 'drowned_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 38 },
  'drowned_walk': { file: 'drowned_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 8, once: false, px: 24, py: 38 },
  'drowned_attack': { file: 'drowned_attack_sheet.png', fw: 64, fh: 64, n: 4, fps: 10, once: true, px: 32, py: 46, combat: {"active_frames": [3], "shape": "arc in front of facing", "reach_px": 18} },
  'bloater_idle': { file: 'bloater_idle_sheet.png', fw: 64, fh: 64, n: 2, fps: 2, once: false, px: 32, py: 44 },
  'bloater_walk': { file: 'bloater_walk_sheet.png', fw: 64, fh: 64, n: 4, fps: 8, once: false, px: 32, py: 44 },
  'bloater_attack': { file: 'bloater_attack_sheet.png', fw: 64, fh: 64, n: 4, fps: 8, once: true, px: 32, py: 44, combat: {"active_frames": [3], "shape": "full circle around pivot", "radius_px": 23, "note": "gas burst; can also leave a poison cloud"} },
  'climber_idle': { file: 'climber_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 38 },
  'climber_walk': { file: 'climber_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 8, once: false, px: 24, py: 38 },
  'climber_attack': { file: 'climber_attack_sheet.png', fw: 64, fh: 64, n: 4, fps: 10, once: true, px: 32, py: 46, combat: {"active_frames": [3], "shape": "arc in front of facing", "reach_px": 24, "note": "pounce: moves ~12 px forward on 2-3"} },
  'burrower_idle': { file: 'burrower_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 38 },
  'burrower_walk': { file: 'burrower_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 8, once: false, px: 24, py: 38 },
  'burrower_attack': { file: 'burrower_attack_sheet.png', fw: 64, fh: 64, n: 4, fps: 10, once: true, px: 32, py: 46, combat: {"active_frames": [3], "shape": "arc in front of facing", "reach_px": 18} },
  'spitter_idle': { file: 'spitter_idle_sheet.png', fw: 64, fh: 64, n: 2, fps: 2, once: false, px: 32, py: 45 },
  'spitter_walk': { file: 'spitter_walk_sheet.png', fw: 64, fh: 64, n: 4, fps: 8, once: false, px: 32, py: 45 },
  'spitter_attack': { file: 'spitter_attack_sheet.png', fw: 64, fh: 64, n: 4, fps: 8, once: true, px: 32, py: 45, combat: {"spawn_projectile_on_frame": 4, "spawn_offset_px": {"forward": 14, "up": 16}, "projectile": "spit_fly_sheet.png", "suggested_speed_px_per_s": 140} },
  'frost_idle': { file: 'frost_idle_sheet.png', fw: 64, fh: 64, n: 2, fps: 2, once: false, px: 32, py: 50 },
  'frost_walk': { file: 'frost_walk_sheet.png', fw: 64, fh: 64, n: 4, fps: 8, once: false, px: 32, py: 50 },
  'frost_attack': { file: 'frost_attack_sheet.png', fw: 96, fh: 96, n: 4, fps: 10, once: true, px: 48, py: 66, combat: {"active_frames": [3, 4], "shape": "line of ice spikes along facing", "reach_px": 34, "width_px": 16, "note": "frozen-fist ground smash; spikes travel out on 3-4: good place to apply a slow or freeze"} },
  'magma_idle': { file: 'magma_idle_sheet.png', fw: 64, fh: 64, n: 2, fps: 2, once: false, px: 32, py: 50 },
  'magma_walk': { file: 'magma_walk_sheet.png', fw: 64, fh: 64, n: 4, fps: 8, once: false, px: 32, py: 50 },
  'magma_attack': { file: 'magma_attack_sheet.png', fw: 96, fh: 96, n: 4, fps: 10, once: true, px: 48, py: 66, combat: {"active_frames": [3], "shape": "full circle in front of facing", "radius_px": 17, "forward_px": 16, "note": "double-fist ground slam, lava eruption: good place to apply burn"} },
  'creeper_idle': { file: 'creeper_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 38 },
  'creeper_walk': { file: 'creeper_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 8, once: false, px: 24, py: 38 },
  'creeper_attack': { file: 'creeper_attack_sheet.png', fw: 64, fh: 64, n: 4, fps: 10, once: true, px: 32, py: 46, combat: {"active_frames": [3], "shape": "arc in front of facing", "reach_px": 30, "note": "vine whip: long thin reach"} },
  'sailor_idle': { file: 'sailor_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 38 },
  'sailor_walk': { file: 'sailor_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 8, once: false, px: 24, py: 38 },
  'sailor_attack': { file: 'sailor_attack_sheet.png', fw: 64, fh: 64, n: 4, fps: 10, once: true, px: 32, py: 46, combat: {"active_frames": [3], "shape": "arc in front of facing", "reach_px": 22} },
  'ghost_float': { file: 'ghost_float_sheet.png', fw: 48, fh: 48, n: 4, fps: 6, once: false, px: 24, py: 41 },
  'ghost_attack': { file: 'ghost_attack_sheet.png', fw: 64, fh: 64, n: 4, fps: 10, once: true, px: 32, py: 49, combat: {"active_frames": [3], "shape": "arc in front of facing", "reach_px": 20} },
  'crab_idle': { file: 'crab_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 38 },
  'crab_walk': { file: 'crab_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 8, once: false, px: 24, py: 38 },
  'crab_attack': { file: 'crab_attack_sheet.png', fw: 64, fh: 64, n: 4, fps: 10, once: true, px: 32, py: 46, combat: {"active_frames": [3], "shape": "arc in front of facing", "reach_px": 20, "note": "pincer snap"} },
  'king_idle': { file: 'king_idle_sheet.png', fw: 96, fh: 96, n: 2, fps: 2, once: false, px: 48, py: 71 },
  'king_walk': { file: 'king_walk_sheet.png', fw: 96, fh: 96, n: 4, fps: 8, once: false, px: 48, py: 71 },
  'king_attack': { file: 'king_attack_sheet.png', fw: 96, fh: 96, n: 6, fps: 10, once: true, px: 48, py: 71, combat: {"active_frames": [4], "shape": "full circle around the trident tip, in front", "radius_px": 34, "forward_px": 36, "note": "slam, ice rings: good place to apply a slow"} },
  'hive_idle': { file: 'hive_idle_sheet.png', fw: 96, fh: 96, n: 2, fps: 2, once: false, px: 48, py: 60 },
  'hive_walk': { file: 'hive_walk_sheet.png', fw: 96, fh: 96, n: 4, fps: 8, once: false, px: 48, py: 60 },
  'hive_attack': { file: 'hive_attack_sheet.png', fw: 96, fh: 96, n: 6, fps: 10, once: true, px: 48, py: 60, combat: {"active_frames": [3, 4], "shape": "full circle around pivot", "radius_px": 30, "note": "spore burst"} },
  'captain_idle': { file: 'captain_idle_sheet.png', fw: 96, fh: 96, n: 2, fps: 2, once: false, px: 48, py: 70 },
  'captain_walk': { file: 'captain_walk_sheet.png', fw: 96, fh: 96, n: 4, fps: 8, once: false, px: 48, py: 70 },
  'captain_attack': { file: 'captain_attack_sheet.png', fw: 96, fh: 96, n: 6, fps: 12, once: true, px: 48, py: 70, combat: {"active_frames": [3, 4], "shape": "half-circle in front of facing", "radius_px": 40} },
  'farmer_idle': { file: 'farmer_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 38 },
  'farmer_walk': { file: 'farmer_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 8, once: false, px: 24, py: 38 },
  'builder_idle': { file: 'builder_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 38 },
  'builder_walk': { file: 'builder_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 8, once: false, px: 24, py: 38 },
  'guard_idle': { file: 'guard_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 38 },
  'guard_walk': { file: 'guard_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 8, once: false, px: 24, py: 38 },
  'scav_idle': { file: 'scav_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 38 },
  'scav_walk': { file: 'scav_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 8, once: false, px: 24, py: 38 },
  'medic_idle': { file: 'medic_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 38 },
  'medic_walk': { file: 'medic_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 8, once: false, px: 24, py: 38 },
  'trader_idle': { file: 'trader_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 38 },
  'trader_walk': { file: 'trader_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 8, once: false, px: 24, py: 38 },
  'hurt_idle': { file: 'hurt_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 38 },
  'hurt_walk': { file: 'hurt_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 8, once: false, px: 24, py: 38 },
  'goat_idle': { file: 'goat_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 34 },
  'goat_walk': { file: 'goat_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 8, once: false, px: 24, py: 34 },
  'goat_graze': { file: 'goat_graze_sheet.png', fw: 48, fh: 48, n: 3, fps: 6, once: true, px: 24, py: 34 },
  'dog_idle': { file: 'dog_idle_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 31 },
  'dog_walk': { file: 'dog_walk_sheet.png', fw: 48, fh: 48, n: 4, fps: 8, once: false, px: 24, py: 31 },
  'dog_sit': { file: 'dog_sit_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 31 },
  'dog_dig': { file: 'dog_dig_sheet.png', fw: 48, fh: 48, n: 2, fps: 8, once: false, px: 24, py: 31 },
  'dog_lie': { file: 'dog_lie_sheet.png', fw: 48, fh: 48, n: 2, fps: 2, once: false, px: 24, py: 31 },
  'hero_axe-chop': { file: 'hero_axe-chop_sheet.png', fw: 128, fh: 128, n: 6, fps: 14, once: true, px: 64, py: 78 },
  'hero_pick-mine': { file: 'hero_pick-mine_sheet.png', fw: 128, fh: 128, n: 6, fps: 12, once: true, px: 64, py: 78 },
  'hero_shovel-dig': { file: 'hero_shovel-dig_sheet.png', fw: 128, fh: 128, n: 7, fps: 12, once: true, px: 64, py: 78 },
  'hero_rod-cast': { file: 'hero_rod-cast_sheet.png', fw: 128, fh: 128, n: 5, fps: 12, once: true, px: 64, py: 78 },
  'hero_rod-wait': { file: 'hero_rod-wait_sheet.png', fw: 128, fh: 128, n: 2, fps: 3, once: false, px: 64, py: 78 },
  'hero_rod-reel': { file: 'hero_rod-reel_sheet.png', fw: 128, fh: 128, n: 4, fps: 12, once: true, px: 64, py: 78 },
  'hero_hammer-build': { file: 'hero_hammer-build_sheet.png', fw: 128, fh: 128, n: 6, fps: 16, once: true, px: 64, py: 78 },
  'spit_fly': { file: 'spit_fly_sheet.png', fw: 24, fh: 24, n: 2, fps: 10, once: false, px: 12, py: 12, combat: {"note": "pivot is the glob's middle; draw it ~16 px above its ground shadow"} },
};
const V2 = {}; let V2READY = 0;
const V2PX = .5; // world units per sprite pixel
{
  let left = 0; const done = () => { if (--left === 0) { V2READY = 1; v2Derived(); } };
  for (const k in V2META) { left++; const im = new Image(); im.onload = done; im.onerror = () => { console.warn('sprite sheet failed to load', V2META[k].file); }; im.src = 'sprites/' + V2META[k].file; V2[k] = { ...V2META[k], img: im }; }
}
// white copies for hit flashes, and a recoloured hero for the co-op friend (blue jacket to red, like before)
function v2Derived() {
  V2.gloombat_walk = V2.gloombat_idle; for (const k of ['idle', 'walk', 'attack']) V2['brood_' + k] = V2['lurker_' + k];
  for (const k of ['stalker_float', 'stalker_lunge']) { const s = V2[k]; s.white = whiteOf(s.img); }
  for (const k of ['hero_idle', 'hero_walk']) try { const s = V2[k], c = mk(s.img.width, s.img.height, g => g.drawImage(s.img, 0, 0)), g = c.getContext('2d'), im = g.getImageData(0, 0, c.width, c.height), d = im.data;
    for (let i = 0; i < d.length; i += 4) { const r = d[i], gg = d[i + 1], b = d[i + 2]; if (d[i + 3] && b > r + 30 && b > gg) { d[i] = b; d[i + 1] = Math.round(gg * .75); d[i + 2] = Math.round(r * .7); } }
    g.putImageData(im, 0, 0); V2['mate' + k.slice(4)] = { ...s, img: c }; } catch (e) { V2['mate' + k.slice(4)] = V2[k]; }
}
// facing row from a screen-space vector (x right, y down); keeps the last row when there is no movement
function v2row(o, dx, dy) {
  if (Math.abs(dx) > 1e-4 || Math.abs(dy) > 1e-4) o._r = ((Math.round(Math.atan2(dx, dy) / (Math.PI / 4)) % 8) + 8) % 8;
  return o._r || 0;
}
// row from how far something moved since it was last drawn (for things whose code only keeps x and y)
function v2move(o) {
  if (o._vx == null) { o._vx = o.x; o._vy = o.y; }
  const dx = o.x - o._vx, dy = o.y - o._vy, d = Math.hypot(dx, dy); o._vx = o.x; o._vy = o.y;
  o._mv = d > .02 && d < 30 ? .15 : Math.max(0, (o._mv || 0) - .016); // still "walking" for a moment between steps
  return d > .02 && d < 30 ? v2row(o, dx, dy) : (o._r || 0);
}
// animation state: loops run on; a one-shot plays through once, then falls back to the base loop
function v2play(o, name) { o._an = name; o._at = time; }
function v2frame(o, base) {
  if (o._an) { const s = V2[o._an], f = Math.floor((time - o._at) * s.fps); if (f >= 0 && f < s.n) return [o._an, f]; o._an = null; }
  if (o._base !== base) { o._base = base; o._bt = time; }
  const s = V2[base]; return [base, Math.floor(Math.max(0, time - o._bt) * s.fps) % s.n];
}
// draw one frame with its pivot on (x, y), snapped to whole canvas pixels, nearest-neighbour only
function v2draw(k, f, row, x, y, white) {
  const s = V2[k]; if (!s || !V2READY) return false;
  const w = s.fw * V2PX, h = s.fh * V2PX, dx = Math.round((x - s.px * V2PX) * RS) / RS, dy = Math.round((y - s.py * V2PX) * RS) / RS;
  ctx.drawImage(white ? (s.white || (s.white = whiteOf(s.img))) : s.img, f * s.fw, row * s.fh, s.fw, s.fh, dx, dy, w, h);
  if (!white) { if (ALH[k]) alDraw(k, f, row, dx, dy); else if (SHLOOK && k.startsWith('mate')) alDraw('hero' + k.slice(4), f, row, dx, dy, SHLOOK, SHAL); }
  return true;
}
// soft dark ellipse on the ground at the pivot (the sheets have no shadow of their own)
function v2shadow(x, y, rx, ry, a = .3) {
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(18,12,28,${a})`); g.addColorStop(.7, `rgba(18,12,28,${a * .7})`); g.addColorStop(1, 'rgba(18,12,28,0)');
  ctx.save(); ctx.translate(x, y); ctx.scale(rx, ry); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, 6.283); ctx.fill(); ctx.restore();
}
// ---- the characters ----
function drawHero(p, y, opts = {}) {
  const x = opts.x ?? p.x, row = v2row(p, opts.fx ?? p.fx, opts.fy ?? p.fy), walking = (opts.moving ?? p.moving) > 0;
  if (!opts.noShadow) v2shadow(x, y, 4.5, 1.6);
  if (!opts.mate && p === G.p && rolling(p)) { const q = (time - p.rollT) / .26; ctx.save(); ctx.translate(x, y - 7); ctx.rotate((p.face || 1) * q * 6.283); ctx.scale(.92, .82); const r = v2draw('hero_walk', 1, row, 0, 7); ctx.restore(); return r; }
  if (!opts.mate && p === G.p && heroAnimOn(p)) { const a = p._wa, s = V2[a.k]; return v2draw(a.k, Math.min(s.n - 1, Math.floor((time - a.t0) * (a.fps || s.fps))), row, x, y); } // the weapon's own attack sheet
  if (!opts.mate && p === G.p && p.fish > 0 && !p.boat && V2['hero_rod-wait']) return v2draw('hero_rod-wait', Math.floor(time * V2['hero_rod-wait'].fps) % 2, row, x, y); // line and bobber are in the sheet
  const armed = !opts.mate && p === G.p && !opts.noShadow && heroHasWeapon(p), base = (opts.mate ? 'mate' : armed ? 'hero_armed' : 'hero') + (walking ? (armed ? 'walk' : '_walk') : (armed ? 'idle' : '_idle'));
  const [k, f] = v2frame(p, base); return v2draw(k, f, row, x, y);
}
function drawElder(n) {
  const row = v2move(n), [k, f] = v2frame(n, n._mv > 0 ? 'elder_walk' : 'elder_idle');
  v2shadow(n.x, n.y, 4.5, 1.6); return v2draw(k, f, row, n.x, n.y);
}
function drawChicken(a) {
  const row = v2move(a);
  // peck now and then while the game's peck timer runs (a one-shot, replayed after a short pause)
  if (a.peck > 0 && !a._an && (!a._pk || time - a._pk > .75)) { a._pk = time; v2play(a, 'chicken_peck'); }
  v2shadow(a.x, a.y, 3, 1.1, .25);
  const walking = a.moving > 0 || a._mv > 0, [k, f] = v2frame(a, 'chicken_walk');
  // no idle sheet: hold walk frame 1 when standing
  return v2draw(k, k === 'chicken_walk' && !walking ? 0 : f, row, a.x, a.y);
}
function drawStalker(z) {
  const lunging = z._an === 'stalker_lunge', row = lunging && z.ldx != null ? v2row(z, z.ldx, z.ldy) : v2move(z);
  const bob = Math.sin(time * 3 + (z.wob || 0)); v2shadow(z.x, z.y, 6 - bob * .6, 1.8 - bob * .2, .32);
  const [k, f] = v2frame(z, 'stalker_float');
  if (z.type === 'stalker' && G.phase !== 'day' && z.layer === 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, z.x, z.y - 14, 9, [[0, 'rgba(120,60,200,.18)'], [1, 'rgba(120,60,200,0)']]); ctx.restore(); }
  v2draw(k, f, row, z.x, z.y, z.flash > 0);
  return { dx: z.x, dy: z.y, img: { eyes: [] } };
}
XT.v2 = { V2, ready: () => V2READY, row: (dx, dy) => v2row({}, dx, dy), addZ: (t, x, y) => addZombie(t, x, y, false, 0, true), wild: () => WILD, rs: () => RS };
// test/export hooks: the art of a sprite in a facing, and the animals' frames, as data URLs
XT.art = { dir: (k, d) => { const [key, f] = spr8(k, d), sp = S[key]; return sp ? (f ? sp.flip : sp.img).toDataURL() : null; }, animals: () => ({ goat: ['goat', 'goat2', 'graze'].map(n => RANI[n][0].toDataURL()), dog: ['a', 'b', 'sit', 'dig', 'lie'].map(n => DOGI[n][0].toDataURL()) }) };
