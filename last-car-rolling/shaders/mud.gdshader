shader_type spatial;
// Junkyard ground: churned dirt with standing water in the low spots.
uniform sampler2D albedo_tex : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D rough_tex : filter_linear_mipmap_anisotropic;
uniform sampler2D height_tex : filter_linear_mipmap_anisotropic;
uniform sampler2D normal_tex : hint_normal, filter_linear_mipmap_anisotropic;
uniform sampler2D noise_tex : filter_linear_mipmap;
uniform sampler2D skid_tex : filter_linear_mipmap;
uniform sampler2D cover_tex : filter_linear, repeat_enable; // same map the tyres feel: R water, G mud
uniform float lap = 700.0;
uniform float half_width = 13.0;
uniform float on_track = 1.0;
varying vec3 wp;
varying vec2 sd;

void vertex() {
	wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	sd = UV2;
}

void fragment() {
	vec2 uv = wp.xz * 0.19;
	vec3 a = texture(albedo_tex, uv).rgb * vec3(0.92, 0.78, 0.66);
	vec3 big = texture(noise_tex, wp.xz * 0.021).rgb;
	vec3 mid = texture(noise_tex, wp.xz * 0.11).rgb;
	a *= 0.6 + big.g * 0.8;
	a = mix(a, a * vec3(1.25, 0.82, 0.6), smoothstep(0.5, 0.7, big.b)); // rust in the soil
	float skid = texture(skid_tex, vec2(sd.x / lap, (sd.y + half_width) / (2.0 * half_width))).r * on_track;
	float rut = exp(-pow((abs(sd.y + 2.5) - 1.6) / 1.1, 2.0)) * on_track;
	a *= 1.0 - 0.35 * rut * mid.g - 0.45 * skid;
	float level = big.r * 0.75 + rut * 0.05 - texture(height_tex, uv).r * 0.16 + mid.r * 0.10;
	float high = texture(height_tex, uv).r;
	float wet = smoothstep(0.43, 0.49, level);
	float damp = smoothstep(0.30, 0.45, level);
	if (on_track > 0.5) {
		vec2 c = texture(cover_tex, vec2(sd.x / lap, clamp((sd.y + half_width) / (2.0 * half_width), 0.008, 0.992))).rg;
		wet = smoothstep(0.40, 0.58, c.r + (0.5 - high) * 0.35);
		damp = max(smoothstep(0.02, 0.4, c.r), smoothstep(0.6, 0.95, c.g) * 0.7);
		wet *= 1.0 - 0.25 * skid * smoothstep(0.9, 0.5, c.r);
	}
	// wind and passing cars keep the water moving
	vec2 rip = texture(noise_tex, wp.xz * 0.35 + vec2(TIME * 0.05, TIME * 0.03)).rg + texture(noise_tex, wp.xz * 0.52 - vec2(TIME * 0.04, -TIME * 0.05)).gr - 1.0;
	a *= 1.0 - damp * 0.35;
	ALBEDO = mix(a, vec3(0.030, 0.024, 0.018), wet * 0.75);
	ROUGHNESS = mix(mix(texture(rough_tex, uv).r, 0.5, damp * 0.6), 0.035, wet);
	SPECULAR = mix(0.4, 0.75, wet);
	NORMAL_MAP = mix(texture(normal_tex, uv).rgb, vec3(0.5 + rip * 0.10, 1.0), wet);
	NORMAL_MAP_DEPTH = 1.1;
}
