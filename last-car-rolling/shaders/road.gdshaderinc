// Old, patched, raced-on asphalt. sd = metres (along the lap, across the road; negative = infield side).
uniform sampler2D albedo_tex : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D rough_tex : filter_linear_mipmap_anisotropic;
uniform sampler2D normal_tex : hint_normal, filter_linear_mipmap_anisotropic;
uniform sampler2D noise_tex : filter_linear_mipmap_anisotropic;
uniform sampler2D skid_tex : filter_linear_mipmap;   // painted live by the race
uniform sampler2D cover_tex : filter_linear, repeat_enable; // G = dust and tyre crumbs, same map the tyres feel
uniform float lap = 1005.0;
uniform float half_width = 11.0;
uniform float straight = 220.0;     // length of one straight
uniform float bend = 282.0;         // length of one end
varying vec2 sd;
#ifdef PBR
#include "pbr.gdshaderinc"
#endif

void vertex() { sd = UV2; }

float band(float d, float c, float w) { float a = fwidth(d) + 0.01; return 1.0 - smoothstep(w - a, w + a, abs(d - c)); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

void fragment() {
	vec2 q = sd;
	vec3 big = texture(noise_tex, q * vec2(0.012, 0.03)).rgb;
	vec3 mid = texture(noise_tex, q * vec2(0.055, 0.071)).rgb;
	vec3 streak = texture(noise_tex, q * vec2(0.008, 0.55)).rgb; // stretched along the direction of travel
	float w = (mid.r - 0.5) * 0.35;                              // wobble for hand-poured edges

	// two scales of the same asphalt so it never looks tiled
#ifdef PBR
	// real depth: slide the scan by its height along the line of sight
	vec3 eye = normalize(transpose(mat3(TANGENT, BINORMAL, NORMAL)) * VIEW);
	vec2 uv = UV * 1.25;
	uv += eye.xy / max(eye.z, 0.25) * vec2(1.0, -1.0) * (texture(rough_tex, uv).b - 0.5) * 0.018;
	vec2 uv2 = alt(uv);
	vec3 arh1 = texture(rough_tex, uv).rgb, arh2 = texture(rough_tex, uv2).rgb; // AO, roughness, height
	float pk = pick2(noise_tex, uv, arh1.b, arh2.b);
	vec3 arh = mix(arh1, arh2, pk);
	float hgt = arh.b;
	vec3 t1 = mix(texture(albedo_tex, uv).rgb, texture(albedo_tex, uv2).rgb, pk) * vec3(0.52, 0.51, 0.50);
	vec3 a = t1 * (0.75 + big.r * 0.6) * vec3(1.03, 1.0, 0.96);
	float rough = arh.g;
	float bump = 1.5;
#else
	vec3 t1 = texture(albedo_tex, UV).rgb;
	vec3 t2 = texture(albedo_tex, UV.yx * 0.31 + 0.37).rgb;
	vec3 a = mix(t1, t2, 0.42) * (1.35 + big.r * 0.9) * vec3(1.03, 1.0, 0.96);
	float rough = texture(rough_tex, UV).r * 0.92;
	float bump = 0.9;
#endif

	// paving lanes, each a slightly different batch
	float lane = floor((q.y + 11.0 + w * 0.2) / 5.5);
	a *= 0.86 + 0.26 * hash(vec2(lane, 3.0));
	// repairs: rectangles of newer, darker asphalt with sealed edges
	vec2 cell = vec2(floor(q.x / 11.0), lane);
	float pick = hash(cell);
	vec2 in_cell = vec2(fract(q.x / 11.0) * 11.0, fract((q.y + 11.0) / 5.5) * 5.5);
	vec2 far = vec2(4.0 + 6.0 * hash(cell + 7.0), 2.2 + 2.8 * hash(cell + 9.0));
	vec2 edge = min(in_cell - 0.4, far - in_cell);
	float inside = min(edge.x, edge.y) + w * 0.15;
	float patch_on = step(0.80, pick);
	a = mix(a, t1 * vec3(0.72, 0.74, 0.78) * (0.8 + mid.g * 0.5), patch_on * smoothstep(-0.02, 0.05, inside) * 0.85);
	float tar = patch_on * (1.0 - smoothstep(0.03, 0.10, abs(inside)));
	// joints between lanes, expansion joints across, and wandering sealed cracks
	tar = max(tar, 1.0 - smoothstep(0.02, 0.07, abs(fract((q.y + 11.0) / 5.5 + 0.5) - 0.5) * 5.5 + abs(w) * 0.12));
	tar = max(tar, (1.0 - smoothstep(0.03, 0.09, abs(fract(q.x / 23.0 + 0.5) - 0.5) * 23.0 + abs(w) * 0.2)) * 0.8);
	float vein = abs(texture(noise_tex, q * vec2(0.021, 0.034) + 0.4).b - 0.5);
	tar = max(tar, (1.0 - smoothstep(0.003, 0.010, vein)) * smoothstep(0.45, 0.6, big.g) * 0.9);
	// fine cracking where the road is oldest
	float craze = 1.0 - smoothstep(0.0, 0.035, abs(texture(noise_tex, q * 0.16).r - 0.5));
	a *= 1.0 - 0.38 * craze * smoothstep(0.52, 0.62, big.b);

	// flat apron on the inside: pale concrete slabs
	float apron = smoothstep(-half_width + 2.45, -half_width + 2.35, q.y);
	float slab = min(abs(fract(q.x / 6.0) - 0.5) * 6.0, 9.0);
	vec3 conc = vec3(0.34, 0.325, 0.30) * (0.72 + mid.g * 0.55) * (0.86 + 0.2 * hash(vec2(floor(q.x / 6.0 + 0.5), 1.0)));
	a = mix(a, conc, apron);
	tar *= 1.0 - apron;
	tar = max(tar, apron * (smoothstep(2.95, 2.985, slab)) * 0.7);

	// rubber laid down by thousands of laps: two dark tyre bands on each racing line
	float line = q.y + 2.2 + (big.g - 0.5) * 3.0;
	float groove = exp(-pow(line / 3.9, 2.0)) * 0.55 + exp(-pow((abs(line) - 0.85) / 0.55, 2.0)) * 0.45 + exp(-pow((abs(q.y - 4.6 + (big.r - 0.5) * 2.0) - 0.85) / 0.5, 2.0)) * 0.35;
	groove *= (0.65 + streak.r * 0.6) * (1.0 - apron * 0.7);
	a *= 1.0 - 0.52 * clamp(groove, 0.0, 1.0);
	// oil and coolant
	float oil = smoothstep(0.66, 0.74, mid.b * 0.6 + big.b * 0.5) * exp(-pow((q.y + 1.0) / 6.0, 2.0));
	a *= 1.0 - 0.35 * oil;
	a = mix(a, vec3(0.012, 0.012, 0.014), tar * 0.88);
	rough = mix(rough, 0.62, max(tar * 0.8, oil * 0.6)) - groove * 0.16;
	float skid = texture(skid_tex, vec2(q.x / lap, (q.y + half_width) / (2.0 * half_width))).r;
#ifdef PBR
	a = mix(a, vec3(0.010), skid * 0.88 * smoothstep(0.25, 0.55, hgt + skid * 0.3)); // rubber sticks to the high stones first
#else
	a = mix(a, vec3(0.010), skid * 0.88);
#endif
	// dust and rubber crumbs pushed up to the wall and down to the apron
	float dust = texture(cover_tex, vec2(q.x / lap, (q.y + half_width) / (2.0 * half_width))).g;
#ifdef PBR
	dust *= mix(1.3, 0.75, smoothstep(0.35, 0.65, hgt)); // dust settles in the low spots
#endif
	float crumbs = smoothstep(0.62, 0.70, texture(noise_tex, q * 0.9).g) * dust;
	a = mix(a, vec3(0.40, 0.32, 0.235) * (0.7 + mid.r * 0.5), clamp(dust * (0.5 + streak.g * 0.7), 0.0, 0.75));
	a = mix(a, vec3(0.02), crumbs * 0.7);
	rough = mix(rough, 0.95, dust);

	// paint, worn away where cars run
	float wear = smoothstep(0.30, 0.46, streak.g * 0.55 + mid.b * 0.5) * (1.0 - skid * 0.7);
#ifdef PBR
	wear *= smoothstep(0.30, 0.42, hgt);
#endif
	float white = band(q.y, half_width - 0.9, 0.08);
	float yellow = band(q.y, -half_width + 2.62, 0.09) + band(q.y, -half_width + 2.28, 0.09);
	float s = mod(q.x, lap);
	// corners get a red and white kerb along the inside wall
	float turn = mod(s, straight + bend);
	float kerb = step(straight - 12.0, turn) * step(turn, straight + bend + 12.0) * smoothstep(-half_width + 0.85, -half_width + 0.80, q.y);
	a = mix(a, mix(vec3(0.62, 0.60, 0.56), vec3(0.50, 0.035, 0.025), step(0.5, fract(q.x / 3.0))) * (0.6 + mid.g * 0.5), kerb * (0.45 + 0.55 * wear));
	// start line, four rows of chequers
	float f = mod(s + 1.2, lap);
	float cell2 = mod(floor(f / 0.6) + floor((q.y + 20.0) / 0.6), 2.0);
	float on_line = step(f, 2.4) * (1.0 - apron);
	// starting boxes, two to a row, nine metres apart
	float g = mod(lap - s, lap) - 6.1;                 // metres behind the first nose
	float row = floor(g / 9.0);
	float gy = g - row * 9.0;
	float col = abs(q.y + 4.2) < abs(q.y - 1.2) ? q.y + 4.2 : q.y - 1.2;
	float box = 0.0;
	if (row >= 0.0 && row < 8.0) {
		box = band(gy, 0.12, 0.07) * step(abs(col), 1.35);
		box = max(box, band(abs(col), 1.35, 0.06) * step(gy, 1.7));
	}
	a = mix(a, vec3(0.74, 0.73, 0.70), max(white, box) * wear);
	a = mix(a, vec3(0.78, 0.47, 0.03), clamp(yellow, 0.0, 1.0) * wear);
	a = mix(a, mix(vec3(0.02), vec3(0.78), cell2), on_line * (0.45 + 0.55 * wear));

	ALBEDO = a;
	ROUGHNESS = clamp(rough, 0.18, 1.0);
#ifdef PBR
	AO = arh.r;
	AO_LIGHT_AFFECT = 0.5;
	NORMAL_MAP = mix(mix(texture(normal_tex, uv).rgb, alt_n(texture(normal_tex, uv2).rgb), pk), vec3(0.5, 0.5, 1.0), max(tar * 0.8, apron * 0.4));
#else
	NORMAL_MAP = mix(texture(normal_tex, UV).rgb, vec3(0.5, 0.5, 1.0), max(tar * 0.8, apron * 0.4));
#endif
	NORMAL_MAP_DEPTH = bump;
	SPECULAR = 0.42;
}
