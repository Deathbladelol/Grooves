// Race numbers and stickers, printed under the car's clear coat.
shader_type spatial;
render_mode blend_mix, depth_draw_never;
#include "common.gdshaderinc"
uniform sampler2D atlas : filter_linear_mipmap_anisotropic, repeat_disable;
instance uniform vec4 tint : source_color = vec4(1.0);
void fragment() {
	vec4 t = texture(atlas, UV);
	ALBEDO = to_lin(t.rgb * COLOR.rgb);
	ALPHA = t.a;
	ROUGHNESS = 0.35;
	CLEARCOAT = 1.0;
	CLEARCOAT_ROUGHNESS = 0.03;
}
