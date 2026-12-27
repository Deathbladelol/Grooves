shader_type spatial;
render_mode cull_disabled;
uniform sampler2D noise_tex;
varying vec3 tint;
void vertex() {
	float t = TIME * 5.0 + MODEL_MATRIX[3].x * 0.7 + MODEL_MATRIX[3].z;
	VERTEX.z += sin(UV.x * 7.0 - t) * 0.16 * UV.x;
	VERTEX.y -= UV.x * UV.x * 0.18;
	tint = COLOR.rgb;
}
void fragment() {
	float chk = mod(floor(UV.x * 6.0) + floor(UV.y * 4.0), 2.0);
	ALBEDO = tint.r + tint.g + tint.b < 0.01 ? vec3(chk * 0.8 + 0.02) : tint * (UV.y > 0.36 && UV.y < 0.64 ? 1.6 : 1.0);
	ROUGHNESS = 0.9;
}
