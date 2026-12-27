shader_type spatial;
render_mode unshaded, cull_disabled, shadows_disabled;
// Lumps of mud and drops of water: ragged little blobs.
varying float odd;
void vertex() { odd = float(INSTANCE_ID) * 1.7; }
void fragment() {
	vec2 p = UV * 2.0 - 1.0;
	float a = atan(p.y, p.x);
	float r = length(p) + 0.09 * sin(a * 3.0 + odd) + 0.05 * sin(a * 5.0 - odd * 2.0);
	if (r > 0.86) { discard; }
	ALBEDO = COLOR.rgb * (1.25 - 0.5 * UV.y);
	ALPHA = min(COLOR.a * 1.6, 1.0);
}
