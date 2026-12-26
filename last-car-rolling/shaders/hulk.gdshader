shader_type spatial;
// Crushed cars: instance colour is the old paint, rust eats the rest.
render_mode cull_disabled;
uniform sampler2D rust_tex : source_color, filter_linear_mipmap;
uniform sampler2D noise_tex : filter_linear_mipmap;
uniform float rusting = 0.5;
varying vec3 p;
varying vec3 paint;

void vertex() {
	p = VERTEX + INSTANCE_CUSTOM.xyz * 9.0;
	paint = COLOR.rgb;
}

void fragment() {
	vec2 uv = p.zy * 0.4 + p.x * vec2(0.3, 0.17);
	vec3 n = texture(noise_tex, uv).rgb;
	vec3 rust = texture(rust_tex, uv * 1.3).rgb * vec3(0.75, 0.55, 0.45) * (0.5 + n.b);
	float k = smoothstep(rusting - 0.05, rusting + 0.05, n.r * 0.65 + n.g * 0.4);
	ALBEDO = mix(paint * (0.65 + n.g * 0.4), rust, k) * (0.55 + 0.45 * smoothstep(0.2, 1.0, p.y - floor(p.y / 9.0) * 0.0));
	ROUGHNESS = mix(0.42, 0.92, k);
	METALLIC = 0.1;
}
