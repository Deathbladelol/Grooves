shader_type spatial;
render_mode unshaded, cull_disabled, shadows_disabled, depth_draw_never;
uniform sampler2D puff : source_color;
void fragment() {
	vec4 t = texture(puff, UV);
	ALBEDO = COLOR.rgb;
	ALPHA = t.a * COLOR.a;
}
