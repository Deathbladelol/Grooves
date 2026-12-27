// Car windows: tinted, see-through head on and mirror-like at a slant.
shader_type spatial;
render_mode blend_mix, cull_back, depth_draw_never;
#include "common.gdshaderinc"
instance uniform vec4 tint : source_color = vec4(1.0);
instance uniform vec4 dirt = vec4(0.4, 0.35, 0.28, 0.0);
varying vec3 lpos;
void vertex() { lpos = VERTEX; }
void fragment() {
	float fr = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 5.0);
	float wiped = 1.0 - smoothstep(0.5, 0.62, length(vec2(abs(lpos.x) - 0.32, (lpos.y - 0.42) * 1.5)));
	float d = clamp(dirt.a * (0.35 + noise3(vec3(lpos.x * 30.0, lpos.yz * 3.0)) * 0.7) * (1.0 - wiped * step(0.3, lpos.z)), 0.0, 0.8);
	ALBEDO = mix(vec3(0.010, 0.013, 0.014), to_lin(dirt.rgb), d);
	ROUGHNESS = mix(0.03, 0.9, d);
	SPECULAR = 0.6;
	ALPHA = clamp(0.42 + 0.55 * fr + d, 0.0, 1.0);
}
