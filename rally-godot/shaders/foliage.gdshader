// Trees, bushes, grass tufts and boulders. Leaf cards carry atlas coordinates offset by 2; trunks take scanned bark.
shader_type spatial;
render_mode cull_disabled;
#include "common.gdshaderinc"
uniform sampler2D atlas : filter_linear_mipmap_anisotropic, repeat_disable;
uniform sampler2D photo_bark : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D photo_barkn : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D photo_rock : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D photo_rockn : filter_linear_mipmap_anisotropic, repeat_enable;
uniform vec3 rock_tone = vec3(-1.0);
uniform float wind = 1.0;
varying vec3 wpos;
varying vec3 wnrm;
varying flat float card;

void vertex() {
	card = step(1.5, UV.x);
	wpos = VERTEX;
	wnrm = NORMAL;
	if (card > 0.5) {
		// leaves tremble and boughs swing
		float ph = dot(VERTEX.xz, vec2(0.21, 0.17));
		float g = sin(TIME * 1.1 + ph) * 0.6 + sin(TIME * 2.7 + ph * 2.3) * 0.4;
		VERTEX.xz += vec2(0.035, 0.022) * g * wind;
		VERTEX += NORMAL * sin(TIME * 6.0 + dot(VERTEX, vec3(3.1, 2.3, 2.9))) * 0.007 * wind;
	}
}

void fragment() {
	vec3 base = COLOR.rgb;
	vec3 n = normalize(wnrm);
	float dist = length(CAMERA_POSITION_WORLD - wpos);
	if (card > 0.5) {
		vec4 t = texture(atlas, UV - 2.0);
		if (t.a < 0.42) discard;
		base *= t.rgb * 1.3;
		base = mix(vec3(luma(base)), base, 0.92);
		// the card carries the crown's normal on both sides
		NORMAL = normalize((VIEW_MATRIX * vec4(n, 0.0)).xyz);
		ROUGHNESS = 0.72;
		SPECULAR = 0.25;
		BACKLIGHT = to_lin(base) * vec3(0.75, 0.9, 0.4) * 0.8;
		ALBEDO = to_lin(base);
	} else {
		float lum = luma(base), vert = 1.0 - abs(n.y);
		vec3 an = abs(n);
		bool xs = an.x > an.z, top = an.y > 0.7;
		vec2 tp = top ? wpos.xz : (xs ? wpos.zy : wpos.xy);
		vec2 gx = dFdx(tp), gy = dFdy(tp);
		vec4 dt = vec4(0.0, 0.0, 0.85, 1.0);
		bool trunk = base.r > base.g * 1.05 && base.g > base.b * 1.02 && lum < 0.42 && vert > 0.5;
		bool rockish = rock_tone.x > 0.0 && dot(normalize(base + 1e-4), normalize(rock_tone + 1e-4)) > 0.997 && abs(lum - luma(rock_tone)) < 0.18;
		if (trunk) { vec4 ph = surface1(photo_bark, photo_barkn, tp, 1.0, gx, gy, dt); base = photo_colour(base, ph.rgb, photo_mean(photo_bark), 0.35); }
		else if (rockish) { vec4 ph = surface1(photo_rock, photo_rockn, tp, 0.25, gx, gy, dt); base = photo_colour(base, ph.rgb, photo_mean(photo_rock), 0.15); }
		vec3 grad = (top ? vec3(dt.x, 0.0, dt.y) : (xs ? vec3(0.0, dt.y, dt.x) : vec3(dt.x, dt.y, 0.0))) * (1.0 - smoothstep(20.0, 70.0, dist));
		NORMAL = normalize((VIEW_MATRIX * vec4(normalize(n - (grad - n * dot(grad, n))), 0.0)).xyz);
		ALBEDO = to_lin(base);
		ROUGHNESS = clamp(dt.z, 0.5, 1.0);
		SPECULAR = 0.3;
		AO = dt.w;
	}
}
