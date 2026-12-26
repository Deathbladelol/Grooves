shader_type spatial;
render_mode cull_disabled, depth_draw_always;
#include "deform.gdshaderinc"
uniform sampler2D noise_tex : filter_linear_mipmap;
uniform float crack = 0.0;

void vertex() {
	rest_pos = VERTEX;
	float st, ru;
	VERTEX = soften(VERTEX, NORMAL * 0.0, CUSTOM0, CUSTOM1, st, ru);
	bent = st;
	worn = ru;
}

void fragment() {
	vec2 q = rest_pos.xy * 5.0 + rest_pos.z * vec2(3.0, 4.0);
	float n = abs(texture(noise_tex, q * 0.35).g - 0.5);
	float web = (1.0 - smoothstep(0.0, 0.03, n)) * smoothstep(0.02, 0.2, crack);
	if (crack > 0.55 && texture(noise_tex, q * 0.12).r < (crack - 0.45) * 1.6) discard;
	ALBEDO = mix(vec3(0.012, 0.016, 0.02), vec3(0.75), web);
	ALPHA = clamp(0.62 + web * 0.3 + crack * 0.15, 0.0, 1.0);
	ROUGHNESS = 0.05 + web * 0.5;
	SPECULAR = 0.8;
}
