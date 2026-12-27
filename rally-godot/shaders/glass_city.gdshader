// Building windows with a room behind each pane, shop fronts, the paint and glass of city traffic, and open water.
// A pane's coordinates run 0..1 across it, offset by 4 + 2 * its id (ids from 900 are shops).
shader_type spatial;
render_mode cull_disabled;
#include "common.gdshaderinc"
instance uniform vec4 tint : source_color = vec4(1.0);
varying vec3 wpos;
varying vec3 wnrm;

void vertex() {
	wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	wnrm = normalize(MODEL_NORMAL_MATRIX * NORMAL);
}

vec3 shop(float id, vec3 hp, bool lay, bool bk, float ry, vec3 day, float day_k) {
	float kind = fract(id * 0.137), tone = hash3(vec3(id, 1.7, 4.4));
	vec3 g, wall = mix(vec3(0.72, 0.68, 0.6), mix(vec3(0.24, 0.32, 0.3), vec3(0.5, 0.3, 0.22), tone), step(0.45, hash3(vec3(id, 6.1, 2.2))));
	if (kind < 0.36) {
		vec2 sp = bk ? hp.xy * vec2(21.0, 5.0) : hp.zy * vec2(18.0, 5.0);
		vec2 cell = floor(sp), fs = fract(sp);
		float pk = hash3(vec3(cell, id));
		vec3 ha = mix(vec3(0.62, 0.3, 0.2), vec3(0.24, 0.4, 0.5), tone), hb = mix(vec3(0.78, 0.7, 0.5), vec3(0.5, 0.56, 0.42), tone);
		g = mix(ha, hb, pk) * (0.7 + 0.5 * hash3(vec3(cell.yx, id + 3.0)));
		g *= mix(0.12, 1.0, step(fs.y, 0.35 + 0.45 * pk) * step(0.12, fs.x) * step(0.12, pk));
		g = mix(g, vec3(0.34, 0.24, 0.15), step(0.9, fs.y));
	} else if (kind < 0.7) {
		g = mix(wall, vec3(0.26, 0.18, 0.12) * (0.8 + 0.2 * step(0.08, fract((bk ? hp.x : hp.z) * 9.0))), step(hp.y, 0.36));
		if (bk) {
			g = mix(g, vec3(0.05, 0.055, 0.06) + 0.35 * step(0.6, fract(hp.y * 26.0)) * step(0.45, noise3(vec3(hp.x * 60.0, floor(hp.y * 26.0), id))), step(abs(hp.x - 0.5), 0.28) * step(abs(hp.y - 0.66), 0.13));
			g = mix(g, vec3(0.2, 0.14, 0.1), step(hp.y, 0.3) * step(0.25, hp.x));
			g = mix(g, vec3(0.8, 0.78, 0.72), step(abs(hp.y - 0.31), 0.012) * step(0.25, hp.x));
		}
	} else {
		g = mix(vec3(0.82, 0.8, 0.76), wall, 0.3);
		float u = bk ? hp.x : hp.z, cl = floor(u * 34.0), hc = hash3(vec3(cl, id, 1.0));
		float rail = step(abs(hp.y - 0.40), 0.16 + 0.03 * hc) * step(0.15, u) * step(u, 0.85);
		g = mix(g, mix(vec3(0.12, 0.13, 0.16), mix(vec3(0.55, 0.42, 0.32), vec3(0.3, 0.36, 0.44), tone), hc) * (0.7 + 0.3 * fract(u * 34.0)), rail);
	}
	vec3 c = g;
	if (lay) c = ry < 0.0 ? mix(vec3(0.36, 0.26, 0.17), vec3(0.5), step(0.7, kind)) : vec3(0.7) + vec3(3.0) * smoothstep(0.07, 0.03, length(fract(hp.xz * vec2(3.0, 2.0)) - 0.5) * 0.33);
	return c * (vec3(1.0, 0.84, 0.62) * mix(0.42, 0.75, 1.0 - day_k) + day * 0.18) * (0.6 + 0.4 * hp.y);
}

vec3 room(vec2 wuv, float id, vec3 n, vec3 rd, vec3 gu, vec3 gv, float time) {
	vec3 r = vec3(dot(rd, gu), dot(rd, gv), dot(rd, -n) / 3.8), o = vec3(wuv, 0.0);
	r = mix(vec3(-1.0), vec3(1.0), step(vec3(0.0), r)) * max(abs(r), vec3(1e-5));
	vec3 tw = (step(vec3(0.0), r) - o) / r;
	float t = min(tw.x, min(tw.y, tw.z));
	vec3 hp = o + r * t;
	bool lay = t == tw.y, bk = !lay && t == tw.z;
	float h1 = hash3(vec3(id, 3.1, 7.7)), h2 = hash3(vec3(id, 9.4, 1.3)), h3 = hash3(vec3(id, 5.5, 2.9));
	float day_k = 1.0 - dl_night;
	vec3 day = (dl_sky_amb * 1.2 + dl_sun_col * 0.12) * mix(1.0, 0.35, hp.z) * (0.7 + 0.3 * (1.0 - hp.y));
	if (id > 899.5) return shop(id, hp, lay, bk, r.y, day, day_k);
	vec3 wall = mix(vec3(0.78, 0.74, 0.66), mix(vec3(0.62, 0.7, 0.72), vec3(0.8, 0.66, 0.56), h2), h1 * 0.8), c;
	if (lay && r.y < 0.0) c = h3 > 0.5 ? vec3(0.42, 0.3, 0.2) * (0.85 + 0.15 * step(0.5, fract(hp.x * 6.0))) : vec3(0.32, 0.33, 0.36);
	else if (lay) c = vec3(0.86) + vec3(1.4, 1.2, 0.9) * smoothstep(0.08, 0.04, length(hp.xz - vec2(0.5, 0.55)));
	else if (bk) {
		c = wall;
		float furn = step(hp.y, 0.28 + 0.1 * h2) * step(0.18 + 0.2 * h1, hp.x) * step(hp.x, 0.62 + 0.3 * h3);
		c = mix(c, mix(vec3(0.25, 0.22, 0.2), vec3(0.45, 0.2, 0.16), h3), furn);
		c = mix(c, mix(vec3(0.2, 0.3, 0.4), vec3(0.6, 0.5, 0.3), h1), step(abs(hp.x - 0.3 - 0.4 * h2), 0.12) * step(abs(hp.y - 0.62), 0.1));
		c = mix(c, c * 0.7, step(abs(hp.x - (h1 > 0.5 ? 0.88 : 0.12)), 0.08) * step(hp.y, 0.72));
	} else c = mix(wall * 0.82, vec3(0.3, 0.24, 0.18), step(abs(hp.y - 0.45), 0.04) * step(0.3, hp.z) * step(h2, 0.6));
	float lit = step(h1 * 0.7 + h3 * 0.3, mix(0.12, 0.52, dl_night));
	vec3 lamp = mix(vec3(1.0, 0.76, 0.48), vec3(0.95, 0.88, 0.78), step(0.6, h2)) * (0.55 + 0.5 * h3) * (1.0 - 0.4 * hp.z);
	vec3 tv = vec3(0.35, 0.5, 0.9) * 0.25 * (0.7 + 0.3 * sin(time * 7.0 + id));
	c *= mix(lamp * lit + tv * step(0.85, h2) * (1.0 - lit) + vec3(0.015), day * 0.55, day_k) * mix(1.0, 0.42, day_k);
	vec3 inl = day * 0.55 + lamp * lit * 0.6 * dl_night + vec3(0.02);
	float cur = smoothstep(0.14 + 0.08 * h3, 0.11 + 0.08 * h3, min(wuv.x, 1.0 - wuv.x)) * step(0.55, h2);
	c = mix(c, mix(vec3(0.7, 0.66, 0.6), vec3(0.5, 0.36, 0.3), h3) * inl * (0.8 + 0.2 * sin(wuv.x * 90.0)), cur);
	vec3 bc = mix(vec3(0.72, 0.69, 0.62), vec3(0.5, 0.52, 0.54), step(0.5, h1)) * (h1 > 0.75 ? 0.72 + 0.28 * step(0.3, fract(wuv.y * 34.0)) : 1.0);
	return mix(c, bc * inl, step(1.0 - (h2 < 0.45 ? h3 * 0.75 : 0.0), wuv.y));
}

void fragment() {
	vec3 n = normalize(wnrm);
	vec3 rd = normalize(wpos - CAMERA_POSITION_WORLD);
	if (dot(n, rd) > 0.0) n = -n;
	vec3 dpx = dFdx(wpos), dpy = dFdy(wpos);
	vec2 dux = dFdx(UV), duy = dFdy(UV);
	float dist = length(wpos - CAMERA_POSITION_WORLD);
	NORMAL = normalize((VIEW_MATRIX * vec4(n, 0.0)).xyz);
	METALLIC = 0.0;
	if (UV.x > 3.5) {
		vec2 wuv = vec2(fract(UV.x), UV.y - 4.0);
		float id = floor((UV.x - 4.0) * 0.5), is_shop = step(899.5, id);
		vec3 d2 = cross(dpy, n), d1 = cross(n, dpx);
		float det = dot(dpx, d2);
		vec3 gu = vec3(1.0, 0.0, 0.0), gv = vec3(0.0, 1.0, 0.0), c = vec3(0.02);
		vec2 size = vec2(1.0);
		if (abs(det) > 1e-14) {
			gu = (d2 * dux.x + d1 * duy.x) / det;
			gv = (d2 * dux.y + d1 * duy.y) / det;
			size = clamp(1.0 / max(vec2(length(gu), length(gv)), vec2(1e-4)), vec2(0.3), vec2(12.0));
			c = room(wuv, id, n, rd, gu, gv, TIME);
		}
		float wpx = length(vec2(length(dpx), length(dpy)));
		vec2 em = min(wuv, 1.0 - wuv) * size;
		float fr = 1.0 - smoothstep(0.05, 0.05 + wpx, min(em.x, em.y));
		if (is_shop < 0.5) {
			if (size.x > 1.1) fr = max(fr, 1.0 - smoothstep(0.03, 0.03 + wpx, abs(wuv.x - 0.5) * size.x));
			fr = max(fr, 1.0 - smoothstep(0.025, 0.025 + wpx, abs(wuv.y - 0.7) * size.y));
		}
		vec3 fc = mix(vec3(0.05, 0.052, 0.056), vec3(0.42, 0.41, 0.38), step(0.55, hash3(vec3(floor(id / 40.0), 2.0, 8.0))) * (1.0 - is_shop));
		float k = 1.0 - pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 5.0);
		EMISSION = to_lin(clamp(c, 0.0, 4.0)) * (1.0 - fr) * k * mix(mix(1.3, 2.6, is_shop), 0.9, dl_night);
		ALBEDO = to_lin(fc) * fr;
		ROUGHNESS = mix(0.04, 0.55, fr);
		SPECULAR = mix(0.9, 0.4, fr);
	} else if (luma(COLOR.rgb) > 0.1 && dl_city > 0.5) {
		// the painted bodies of city cars
		ALBEDO = to_lin(COLOR.rgb) * tint.rgb;
		METALLIC = 0.3;
		ROUGHNESS = 0.36;
		CLEARCOAT = 1.0;
		CLEARCOAT_ROUGHNESS = 0.03;
	} else if (n.y > 0.85) {
		// open water: travelling wave slopes under a Fresnel mirror
		vec2 q = wpos.xz, g = vec2(0.0);
		float t = TIME;
		g += 0.07 * cos(dot(q, vec2(0.8, 0.6)) * 1.7 + t * 2.1) * vec2(0.8, 0.6);
		g += 0.05 * cos(dot(q, vec2(-0.5, 0.85)) * 2.6 + t * 2.7) * vec2(-0.5, 0.85);
		g += 0.035 * cos(dot(q, vec2(0.95, -0.3)) * 4.3 + t * 3.6) * vec2(0.95, -0.3);
		g += (vec2(noise3(vec3(q * 3.1, t * 0.9)), noise3(vec3(q * 3.1 + 7.7, t * 0.9))) - 0.5) * 0.08;
		g *= 1.0 - smoothstep(30.0, 160.0, dist);
		NORMAL = normalize((VIEW_MATRIX * vec4(normalize(vec3(-g.x, 1.0, -g.y)), 0.0)).xyz);
		ALBEDO = mix(to_lin(COLOR.rgb), vec3(0.004, 0.012, 0.010), 0.7);
		ROUGHNESS = 0.05;
		SPECULAR = 0.5;
	} else {
		ALBEDO = to_lin(COLOR.rgb) * 0.6;
		ROUGHNESS = 0.05;
		SPECULAR = 0.7;
	}
}
