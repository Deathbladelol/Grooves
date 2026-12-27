// Ground: photographed grass, soil, rock and snow (or the stage's sand or concrete), mixed by the authored colour and slope.
shader_type spatial;
#include "common.gdshaderinc"
uniform sampler2D photo_a : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D photo_an : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D photo_b : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D photo_bn : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D photo_rock : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D photo_rockn : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D photo_snow : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D photo_snown : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D detail_map : filter_linear_mipmap, repeat_enable;
uniform vec4 tile = vec4(0.5, 0.5, 0.25, 0.333);
varying vec3 wpos;
varying vec3 wnrm;

void vertex() {
	wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	wnrm = NORMAL;
}

void fragment() {
	vec3 base = COLOR.rgb;
	vec3 n = normalize(wnrm);
	vec2 p = wpos.xz;
	float dist = length(CAMERA_POSITION_WORLD - wpos);
	float m = texture(detail_map, p * 0.017 + vec2(0.37, 0.11)).r;
	vec2 gx = dFdx(p), gy = dFdy(p);
	float slope = 1.0 - n.y, lum = luma(base);
	float sat = max(base.r, max(base.g, base.b)) - min(base.r, min(base.g, base.b));
	float green = clamp((base.g - max(base.r, base.b)) * 7.0, 0.0, 1.0);
	float w_rock = smoothstep(0.2, 0.42, slope + (m - 0.5) * 0.12);
	float w_snow = smoothstep(0.62, 0.74, lum) * (1.0 - smoothstep(0.08, 0.16, sat)) * (1.0 - w_rock) * (1.0 - dl_city);
	float w_a = green * (1.0 - w_rock) * (1.0 - w_snow), w_b = (1.0 - green) * (1.0 - w_rock) * (1.0 - w_snow);
	vec3 rel = vec3(0.0), own = vec3(0.0);
	vec4 det = vec4(0.0), dt;
	vec3 grad = vec3(0.0);
	if (w_a > 0.01) { vec4 t = surface(photo_a, photo_an, p, tile.x, gx, gy, m, dt); vec3 mu = photo_mean(photo_a); rel += w_a * t.rgb / mu; own += w_a * t.rgb / luma(mu); det += w_a * dt; grad += w_a * vec3(dt.x, 0.0, dt.y); }
	if (w_b > 0.01) { vec4 t = surface(photo_b, photo_bn, p, tile.y, gx, gy, m, dt); vec3 mu = photo_mean(photo_b); rel += w_b * t.rgb / mu; own += w_b * t.rgb / luma(mu); det += w_b * dt; grad += w_b * vec3(dt.x, 0.0, dt.y); }
	if (w_snow > 0.01) { vec4 t = surface(photo_snow, photo_snown, p, tile.w, gx, gy, m, dt); vec3 mu = photo_mean(photo_snow); rel += w_snow * t.rgb / mu; own += w_snow * t.rgb / luma(mu); det += w_snow * dt; grad += w_snow * vec3(dt.x, 0.0, dt.y); }
	if (w_rock > 0.01) {
		vec3 an = abs(n);
		bool xs = an.x > an.z;
		vec2 rp = xs ? wpos.zy : wpos.xy;
		vec2 rx = xs ? dFdx(wpos.zy) : dFdx(wpos.xy), ry = xs ? dFdy(wpos.zy) : dFdy(wpos.xy);
		vec4 t = surface(photo_rock, photo_rockn, rp, tile.z, rx, ry, m, dt);
		vec3 mu = photo_mean(photo_rock); rel += w_rock * t.rgb / mu; own += w_rock * t.rgb / luma(mu); det += w_rock * dt;
		grad += w_rock * (xs ? vec3(0.0, dt.y, dt.x) : vec3(dt.x, dt.y, 0.0));
	}
	rel = mix(vec3(1.0), rel, 0.82);
	base = mix(base * rel, own * lum, 0.3) * (0.86 + m * 0.28);
	float rough = clamp(det.z, 0.55, 1.0), ao = det.w;
	if (dl_city > 0.5) {
		float jt, wp = clamp(w_b * 1.6 - 0.3, 0.0, 1.0);
		vec3 pv = mix(asphalt(p, vec3(lum), dist), paving(p, vec3(lum) * vec3(1.02, 1.0, 0.96), dist, abs(gx) + abs(gy), jt), smoothstep(0.34, 0.46, lum));
		base = mix(base, pv, wp);
		grad *= 1.0 - wp; ao = mix(ao, 1.0, wp); rough = mix(rough, 0.82, wp);
	}
	float green2 = clamp((base.g - max(base.r, base.b)) * 7.0, 0.0, 1.0);
	float pn = noise3(vec3(p * 0.028, 2.0)) * 0.7 + noise3(vec3(p * 0.09, 7.0)) * 0.3;
	base = mix(base, mix(base * vec3(0.82, 0.98, 0.76), base * vec3(1.22, 1.1, 0.74), smoothstep(0.38, 0.72, pn)), green2 * 0.5);
	float steep = smoothstep(0.86, 0.6, n.y);
	if (steep > 0.0) {
		float strata = noise3(vec3(p * 0.08, wpos.y * 1.6));
		base *= mix(1.0, (0.7 + 0.38 * (0.5 + 0.5 * sin(wpos.y * 2.3 + strata * 5.0))) * (0.85 + 0.3 * noise3(wpos * 1.7)), steep);
	}
	float fade = 1.0 - smoothstep(50.0, 140.0, dist);
	vec3 nn = normalize(n - (grad - n * dot(grad, n)) * fade);
	NORMAL = normalize((VIEW_MATRIX * vec4(nn, 0.0)).xyz);
	base = mix(base, vec3(luma(base)) * vec3(1.04, 1.0, 0.9), 0.38 * green2);
	ALBEDO = to_lin(min(base, vec3(0.86))) * 0.8 * mix(1.0, 0.7, dl_wet);
	ROUGHNESS = clamp(rough - dl_wet * 0.35, 0.2, 1.0);
	SPECULAR = 0.35;
	AO = mix(1.0, ao, 0.85);
	AO_LIGHT_AFFECT = 0.15;
}
