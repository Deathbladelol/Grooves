shader_type spatial;
// Scanned mud with real depth: clods stand up, water fills the hollows between them.
uniform sampler2D albedo_tex : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D rough_tex : filter_linear_mipmap_anisotropic; // AO, roughness, height
uniform sampler2D noise_tex : filter_linear_mipmap;
uniform int march = 5;          // steps into the height map; more = deeper looking clods
uniform float march_far = 18.0; // metres; flat beyond this
uniform sampler2D normal_tex : hint_normal, filter_linear_mipmap_anisotropic;
uniform sampler2D skid_tex : filter_linear_mipmap;
uniform sampler2D cover_tex : filter_linear, repeat_enable;
#include "pbr.gdshaderinc"
uniform float lap = 700.0;
uniform float half_width = 13.0;
uniform float on_track = 1.0;
varying vec3 wp;
varying vec3 wn;
varying vec2 sd;

void vertex() {
	wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	wn = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);
	sd = UV2;
}

void fragment() {
	vec3 eye = normalize(CAMERA_POSITION_WORLD - wp);
	vec2 uv = wp.xz * 0.27;
	float dist = length(CAMERA_POSITION_WORLD - wp);
	// march into the height map so near clods hide what is behind them
	if (dist < march_far) {
		float lod = max(0.0, log2(dist * 0.35));
		vec2 stepv = -eye.xz / max(eye.y, 0.22) * 0.075 * 0.27 * (1.0 - dist / march_far) * 1.6 / float(march);
		float lay = 1.0;
		float h = textureLod(rough_tex, uv, lod).b;
		for (int i = 0; i < march; i++) {
			if (h >= lay) { break; }
			uv += stepv;
			lay -= 1.0 / float(march);
			h = textureLod(rough_tex, uv, lod).b;
		}
	}
	vec2 uv2 = alt(uv);
	vec3 a1 = texture(rough_tex, uv).rgb, a2 = texture(rough_tex, uv2).rgb;
	float pk = pick2(noise_tex, uv, a1.b, a2.b);
	vec3 arm = mix(a1, a2, pk);
	float high = arm.b;
	vec3 a = mix(texture(albedo_tex, uv).rgb, texture(albedo_tex, uv2).rgb, pk);
	vec3 nm = mix(texture(normal_tex, uv).rgb, alt_n(texture(normal_tex, uv2).rgb), pk) * 2.0 - 1.0;
	nm.z = sqrt(max(0.05, 1.0 - dot(nm.xy, nm.xy))); // compressed normal maps only keep x and y
	vec3 big = texture(noise_tex, wp.xz * 0.021).rgb;
	vec3 mid = texture(noise_tex, wp.xz * 0.11).rgb;
	a *= (0.75 + big.g * 0.6) * vec3(0.60, 0.45, 0.34);
	a = mix(a, a * vec3(1.18, 0.88, 0.70), smoothstep(0.5, 0.7, big.b));
	float skid = texture(skid_tex, vec2(sd.x / lap, (sd.y + half_width) / (2.0 * half_width))).r * on_track;
	float rut = exp(-pow((abs(sd.y + 2.5) - 1.6) / 1.1, 2.0)) * on_track;
	float press = clamp(rut * 0.45 + skid, 0.0, 1.0); // tyres squash the clods flat
	nm.xy *= 1.35 * (1.0 - press * 0.6);
	// tread bars in the ruts
	float bars = sin(sd.x * 34.0 + sign(fract(sd.y * 1.6) - 0.5) * sd.y * 14.0) * press * smoothstep(18.0, 6.0, dist);
	nm.x += bars * 0.22;
	a *= 1.0 - 0.30 * rut * mid.g - 0.35 * skid;
	float level = big.r * 0.75 + rut * 0.05 - high * 0.16 + mid.r * 0.10;
	float wet = smoothstep(0.43, 0.47, level);
	float damp = smoothstep(0.28, 0.45, level);
	if (on_track > 0.5) {
		vec2 c = texture(cover_tex, vec2(sd.x / lap, clamp((sd.y + half_width) / (2.0 * half_width), 0.008, 0.992))).rg;
		wet = smoothstep(0.42, 0.52, c.r + (0.5 - high) * 0.75);
		damp = max(smoothstep(0.02, 0.4, c.r), smoothstep(0.45, 0.95, c.g) * 0.8);
	}
	vec2 rip = texture(noise_tex, wp.xz * 0.35 + vec2(TIME * 0.05, TIME * 0.03)).rg + texture(noise_tex, wp.xz * 0.52 - vec2(TIME * 0.04, -TIME * 0.05)).gr - 1.0;
	a *= 1.0 - damp * 0.42;
	nm = mix(nm, vec3(rip * 0.10, 1.0), wet);
	vec3 n = normalize(wn * max(nm.z, 0.15) + vec3(nm.x, 0.0, -nm.y));
	ALBEDO = mix(a, vec3(0.034, 0.026, 0.018), wet * 0.85);
	ROUGHNESS = mix(mix(arm.g * 0.9, 0.30, max(damp, 0.45) * (0.45 + 0.5 * (1.0 - high))), 0.03, wet);
	SPECULAR = mix(0.45, 0.75, wet);
	AO = mix(arm.r, 1.0, wet);
	AO_LIGHT_AFFECT = 0.6;
	NORMAL = normalize((VIEW_MATRIX * vec4(n, 0.0)).xyz);
}
