// Lamps, tail lights, signs, hot metal: gives off its own light.
shader_type spatial;
render_mode cull_disabled, shadows_disabled;
#include "common.gdshaderinc"
uniform float day_power = 1.1;
uniform float night_power = 3.0;
instance uniform vec4 tint : source_color = vec4(1.0);
void fragment() {
	vec3 c = to_lin(COLOR.rgb) * tint.rgb;
	ALBEDO = c * 0.4;
	ROUGHNESS = 0.3;
	EMISSION = c * mix(day_power, night_power, dl_night);
}
