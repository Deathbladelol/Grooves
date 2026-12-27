// Everything built or worn: buildings, street furniture, fences, the garage, people, car interiors. Photographed brick,
// render, concrete and rock are laid onto walls by colour; vertex alpha marks chrome, carbon, metal, rubber, skin, hair
// and cloth (255 minus 1..8) when tagged is on.
shader_type spatial;
render_mode cull_back, diffuse_burley, specular_schlick_ggx;
#include "common.gdshaderinc"
uniform sampler2D photo_brick : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D photo_brickn : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D photo_concrete : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D photo_concreten : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D photo_plaster : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D photo_plastern : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D photo_rock : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D photo_rockn : filter_linear_mipmap_anisotropic, repeat_enable;
uniform vec4 tile = vec4(0.5, 0.37, 0.4545, 0.25);
uniform vec3 rock_tone = vec3(-1.0);
uniform bool photos = true;
uniform bool tagged = false;
instance uniform vec4 tint : source_color = vec4(1.0);
varying vec3 wpos;
varying vec3 wnrm;
varying vec3 lpos;

void vertex() {
	wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	wnrm = normalize(MODEL_NORMAL_MATRIX * NORMAL);
	lpos = VERTEX;
}

void fragment() {
	vec3 base = COLOR.rgb;
	vec3 n = normalize(wnrm);
	vec3 P = wpos, an = abs(n);
	float dist = length(CAMERA_POSITION_WORLD - wpos);
	float rough = 0.75, metal = 0.0, ao = 1.0, spec = 0.4;
	vec3 grad = vec3(0.0);
	float mat = tagged ? floor((1.0 - COLOR.a) * 255.0 + 0.5) : 0.0;
	if (mat > 8.5) mat = 0.0;
	bool top = an.y > 0.7, xs = an.x > an.z;
	vec2 tp = top ? P.xz : (xs ? P.zy : P.xy);
	vec2 gx = dFdx(tp), gy = dFdy(tp);
	float vert = 1.0 - an.y, lum = luma(base);
	if (photos && mat < 0.5) {
		vec3 nb = normalize(base + 1e-4), nr = normalize(rock_tone + 1e-4);
		bool rockish = rock_tone.x > 0.0 && dot(nb, nr) > 0.997 && abs(lum - luma(rock_tone)) < 0.18;
		bool city = dl_city > 0.5, hit = true;
		float chroma = max(base.r, max(base.g, base.b)) - min(base.r, min(base.g, base.b));
		bool brick = vert > 0.5 && base.r > base.g * 1.12 && base.r > base.b * 1.25 && lum < 0.62 && base.r - min(base.g, base.b) < 0.46
			&& (!city || (base.r > base.g * 1.6 && base.r < base.g * 2.04 && lum > 0.26));
		bool level = city && an.y > 0.9;
		if (level) {
			hit = false;
			float jt;
			if (chroma < 0.09 && lum > 0.42 && lum < 0.76) { base = paving(P.xz, base, dist, abs(gx) + abs(gy), jt); rough = 0.8; }
			else if (chroma < 0.06 && lum <= 0.42) { base = asphalt(P.xz, base, dist); rough = 0.85; }
		} else if (city && !brick && (lum <= 0.42 || chroma > 0.16)) hit = false;   // painted joinery, metal, timber, card
		if (hit) {
			vec4 dt, ph;
			vec3 mu;
			float real = 0.15;
			if (rockish) { ph = surface1(photo_rock, photo_rockn, tp, tile.w, gx, gy, dt); mu = photo_mean(photo_rock); }
			else if (brick) { ph = surface1(photo_brick, photo_brickn, tp, tile.x, gx, gy, dt); mu = photo_mean(photo_brick); real = 0.55; }
			else if (vert > 0.5 && lum > 0.42) { ph = surface1(photo_plaster, photo_plastern, tp, tile.z, gx, gy, dt); mu = photo_mean(photo_plaster); }
			else { ph = surface1(photo_concrete, photo_concreten, tp, tile.y, gx, gy, dt); mu = photo_mean(photo_concrete); }
			float fade = 1.0 - smoothstep(60.0, 160.0, dist);
			base = mix(base, photo_colour(base, ph.rgb, mu, real), fade);
			rough = mix(0.8, dt.z, fade);
			ao = mix(1.0, dt.w, fade);
			grad = (top ? vec3(dt.x, 0.0, dt.y) : (xs ? vec3(0.0, dt.y, dt.x) : vec3(dt.x, dt.y, 0.0))) * fade;
		}
		// weather: broad blotches, rain streaks down walls, a little less colour than fresh paint
		float streak = noise3(vec3(P.x * 1.6 + P.z * 1.6, P.y * 0.11, 0.5));
		base *= (0.92 + 0.13 * noise3(P * 0.31)) * (0.96 + 0.07 * noise3(P * 3.1)) * mix(1.0, 0.87 + 0.15 * streak, vert * 0.6);
		base = mix(vec3(luma(base)), base, 0.85);
	}
	vec3 lin = to_lin(base);
	if (mat > 0.5) {
		if (mat < 1.5) { metal = 1.0; rough = 0.06; lin = max(lin, vec3(0.55)); }
		else if (mat < 2.5) {
			vec2 wq = (an.y > 0.6 ? lpos.xz : (xs ? lpos.zy : lpos.xy)) * 190.0;
			float tw = mod(floor(wq.x) + floor(wq.y * 0.5 + floor(wq.x) * 0.5), 2.0);
			lin = vec3(0.012, 0.013, 0.015) * (0.8 + 0.9 * mix(0.5, tw, 1.0 - smoothstep(2.0, 6.0, dist)));
			rough = 0.4; CLEARCOAT = 1.0; CLEARCOAT_ROUGHNESS = 0.05;
		} else if (mat < 3.5) { metal = 0.9; rough = 0.35; }
		else if (mat < 4.5) { lin *= 0.7; rough = 0.88; spec = 0.25; }
		else if (mat < 5.5) { rough = 0.46; spec = 0.4; SSS_STRENGTH = 0.35; RIM = 0.08; }
		else if (mat < 6.5) {
			float strand = noise3(vec3(lpos.x * 420.0 + lpos.z * 380.0, lpos.y * 9.0, 0.0));
			lin *= 0.7 + 0.6 * strand; rough = 0.42; spec = 0.35;
			vec3 down = vec3(0.0, -1.0, 0.0), T = down - n * dot(n, down);
			if (length(T) > 0.15) grad += normalize(cross(n, normalize(T))) * (strand - 0.5) * 0.6;
		} else if (mat < 7.5) {
			vec3 q = lpos * 900.0;
			float weave = mix(0.5, 0.5 + 0.25 * sin(q.x + q.y) + 0.25 * sin(q.y * 1.3 - q.z), clamp(1.6 - dist * 0.5, 0.0, 1.0));
			lin *= (0.8 + 0.4 * weave) * (0.86 + 0.26 * noise3(lpos * 9.0)); rough = 0.95; spec = 0.2; RIM = 0.15; RIM_TINT = 0.8;
		} else {
			float cl = noise3(vec3(P.xz * 0.55, 2.0)) * 0.6 + noise3(vec3(P.xz * 2.7, 5.0)) * 0.4;
			lin *= 0.86 + 0.24 * cl; rough = 0.16 + 0.2 * cl; spec = 0.5;
		}
	}
	vec3 nn = normalize(n - (grad - n * dot(grad, n)));
	NORMAL = normalize((VIEW_MATRIX * vec4(nn, 0.0)).xyz);
	ALBEDO = lin * tint.rgb;
	ROUGHNESS = clamp(rough - dl_wet * 0.3 * n.y, 0.05, 1.0);
	METALLIC = metal;
	SPECULAR = spec;
	AO = mix(1.0, ao, 0.8);
}
