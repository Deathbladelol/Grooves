shader_type spatial;
uniform sampler2D albedo_tex : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D rough_tex : filter_linear_mipmap_anisotropic;
uniform sampler2D normal_tex : hint_normal, filter_linear_mipmap_anisotropic;
uniform sampler2D noise_tex : filter_linear_mipmap;
uniform sampler2D skid_tex : filter_linear_mipmap;   // painted live by the race
uniform float lap = 1005.0;
uniform float half_width = 11.0;
varying vec2 sd;

void vertex() { sd = UV2; }

float band(float d, float c, float w) { float a = fwidth(d) + 0.01; return 1.0 - smoothstep(w - a, w + a, abs(d - c)); }

void fragment() {
	vec3 a = texture(albedo_tex, UV).rgb;
	vec3 big = texture(noise_tex, sd * vec2(0.012, 0.03)).rgb;
	vec3 fine = texture(noise_tex, sd * vec2(0.01, 0.6)).rgb;
	a *= 0.75 + big.r * 0.55;
	float groove = exp(-pow((sd.y + 2.0 + big.g * 2.0) / 4.2, 2.0)); // rubbered-in line
	a = mix(a, a * 0.55, groove * (0.55 + fine.r * 0.4));
	float skid = texture(skid_tex, vec2(sd.x / lap, (sd.y + half_width) / (2.0 * half_width))).r;
	a = mix(a, vec3(0.012), skid * 0.85);
	float wear = smoothstep(0.36, 0.5, fine.g * 0.6 + big.b * 0.45);
	float white = band(sd.y, half_width - 0.9, 0.09);
	float yellow = band(sd.y, -half_width + 2.2, 0.10) + band(sd.y, -half_width + 1.85, 0.10);
	float s = mod(sd.x + 1.0, lap);
	float check = s < 2.0 ? 1.0 : 0.0;
	float cell = mod(floor(s * 1.5) + floor((sd.y + 20.0) * 1.5), 2.0);
	a = mix(a, vec3(0.75), white * wear);
	a = mix(a, vec3(0.80, 0.50, 0.03), clamp(yellow, 0.0, 1.0) * wear);
	a = mix(a, mix(vec3(0.02), vec3(0.8), cell), check * (0.4 + 0.6 * wear));
	ALBEDO = a;
	ROUGHNESS = clamp(texture(rough_tex, UV).r * 0.9 - groove * 0.14, 0.2, 1.0);
	NORMAL_MAP = texture(normal_tex, UV).rgb;
	NORMAL_MAP_DEPTH = 0.8;
	SPECULAR = 0.45;
}
