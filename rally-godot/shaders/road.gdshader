// The road: photographed gravel, asphalt or concrete with wheel ruts, painted lines, kerbs and puddles. style: 0 gravel
// rally stage, 1 city street, 2 race circuit, 3 drift park.
shader_type spatial;
render_mode blend_mix, depth_draw_opaque;
#include "common.gdshaderinc"
uniform sampler2D photo : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D photo_nrm : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D road_map : filter_linear_mipmap_anisotropic, repeat_enable;
uniform float tile = 0.4;
uniform float style = 0.0;
varying vec3 wpos;
varying vec3 wnrm;

void vertex() {
	wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	wnrm = NORMAL;
}

float puddles(vec2 uv) {
	float c = 0.0;
	for (int k = 0; k < 2; k++) {
		vec2 q = vec2(uv.x * 7.0, uv.y * 2.2 + float(k) * 9.0);
		c = max(c, smoothstep(0.62, 0.74, noise3(vec3(q, 3.0))));
	}
	float rut = exp(-pow((uv.x - 0.3) / 0.12, 2.0)) + exp(-pow((uv.x - 0.7) / 0.12, 2.0));
	return c * clamp(rut, 0.0, 1.0);
}

void fragment() {
	vec4 t = texture(road_map, UV);
	vec2 p = wpos.xz, gx = dFdx(p), gy = dFdy(p);
	float dist = length(CAMERA_POSITION_WORLD - wpos);
	vec3 n = normalize(wnrm);
	vec4 dt;
	vec4 ph = surface(photo, photo_nrm, p, tile, gx, gy, noise3(vec3(p * 0.15, 1.0)), dt);
	vec3 base = photo_colour(COLOR.rgb, ph.rgb, photo_mean(photo), 0.25) * mix(1.0, t.r * 1.2, 0.35);
	float rough = clamp(dt.z, 0.45, 1.0), spec = 0.4;
	vec3 grad = vec3(dt.x, 0.0, dt.y) * (style > 0.5 ? 0.6 : 1.0);
	float u = UV.x, v = UV.y;
	if (style > 0.5) {
		base *= 0.9 + 0.2 * noise3(vec3(p * 3.1, 0.0)) + 0.08 * noise3(vec3(p * 0.35, 4.0));
		float lane = exp(-pow((u - 0.32) / 0.08, 2.0)) + exp(-pow((u - 0.68) / 0.08, 2.0));
		base *= 1.0 - 0.12 * lane;
		rough -= 0.10 * lane;
		// sealed cracks and old repairs
		float crack = smoothstep(0.012, 0.0, abs(noise3(vec3(p * 0.32, 6.0)) - 0.5)) * smoothstep(0.5, 0.62, noise3(vec3(p * 0.07, 9.0)));
		base *= 1.0 - 0.45 * crack * (1.0 - smoothstep(20.0, 60.0, dist));
		vec3 paint = vec3(0.86, 0.86, 0.84);
		float wear = 0.62 + 0.38 * smoothstep(0.25, 0.6, noise3(vec3(p * 5.0, 1.0)));
		float fu = fwidth(u);
		float edge = 2.0 - smoothstep(0.004, 0.008 + fu, abs(u - 0.115)) - smoothstep(0.004, 0.008 + fu, abs(u - 0.885));
		if (style < 1.5) {
			float dash = step(fract(v * 0.55), 0.45) * (1.0 - smoothstep(0.006, 0.010 + fu, abs(u - 0.5)));
			base = mix(base, paint, clamp(edge, 0.0, 1.0) * 0.85 * wear);
			base = mix(base, vec3(0.86, 0.68, 0.18), dash * 0.9 * wear);
		} else if (style < 2.5) {
			base = mix(base, paint, clamp(edge, 0.0, 1.0) * 0.9 * wear);
			float kerb = step(u, 0.1) + step(0.9, u);
			vec3 kc = fract(v * 0.9) < 0.5 ? vec3(0.72, 0.1, 0.08) : vec3(0.86, 0.86, 0.84);
			base = mix(base, kc * (0.82 + 0.18 * wear), kerb);
		} else {
			vec2 slab = fract(p / 6.0);
			float joint = 1.0 - smoothstep(0.0, 0.012, min(slab.x, slab.y)) + smoothstep(0.988, 1.0, max(slab.x, slab.y));
			base *= 1.0 - 0.25 * clamp(joint, 0.0, 1.0);
			float marks = smoothstep(0.55, 0.85, noise3(vec3(p * 0.6, 2.0) + vec3(sin(p.y * 0.2), 0.0, 0.0)));
			base *= 1.0 - 0.35 * marks * smoothstep(0.1, 0.3, u) * smoothstep(0.9, 0.7, u);
		}
	} else {
		float wob = sin(v * 0.9) * 0.02 + sin(v * 2.3 + 1.7) * 0.01;
		float a = (u - 0.3 - wob) / 0.07, b = (u - 0.7 - wob) / 0.07;
		float ga = exp(-a * a), gb = exp(-b * b);
		base *= (1.0 - 0.2 * (ga + gb)) * (1.0 + 0.07 * exp(-pow((u - 0.5 - wob) / 0.06, 2.0)));
		vec3 T = dFdx(wpos) * dFdy(UV).y - dFdy(wpos) * dFdx(UV).y;
		if (dot(T, T) > 1e-12) {
			T = normalize(T - n * dot(n, T)) * sign(dFdx(UV).x * dFdy(UV).y - dFdy(UV).x * dFdx(UV).y);
			n = normalize(n - T * (-2.0 * a * ga - 2.0 * b * gb) * 0.18);
		}
	}
	float fade = 1.0 - smoothstep(40.0, 120.0, dist);
	float pud = dl_wet > 0.0 ? puddles(UV) * dl_wet : 0.0;
	vec3 nn = normalize(mix(normalize(n - (grad - n * dot(grad, n)) * fade), vec3(0.0, 1.0, 0.0), pud));
	NORMAL = normalize((VIEW_MATRIX * vec4(nn, 0.0)).xyz);
	ALBEDO = to_lin(base) * mix(1.0, 0.6, dl_wet) * (1.0 - 0.5 * pud);
	ROUGHNESS = clamp(mix(rough - dl_wet * 0.45, 0.04, pud), 0.04, 1.0);
	SPECULAR = mix(spec, 0.5, pud);
	AO = mix(1.0, dt.w, 0.7);
	ALPHA = clamp(t.a * COLOR.a, 0.0, 1.0);
}
