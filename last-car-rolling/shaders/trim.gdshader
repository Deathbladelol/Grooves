shader_type spatial;
render_mode cull_disabled;
#include "deform.gdshaderinc"
uniform sampler2D tex : source_color, hint_default_white, filter_linear_mipmap;
uniform vec4 tint : source_color = vec4(1.0);
uniform float metal = 0.0;
uniform float rough = 0.6;
uniform float glow = 0.0;
uniform vec4 glow_color : source_color = vec4(1.0);
uniform float burnt = 0.0;

void vertex() {
	rest_pos = VERTEX;
	float st, ru;
	VERTEX = soften(VERTEX, NORMAL * 0.6, CUSTOM0, CUSTOM1, st, ru);
	bent = st;
	worn = ru;
}

void fragment() {
	vec3 c = texture(tex, UV).rgb * tint.rgb;
	ALBEDO = mix(c, vec3(0.015), burnt * 0.9);
	METALLIC = metal * (1.0 - burnt);
	ROUGHNESS = mix(rough, 0.9, burnt);
	EMISSION = texture(tex, UV).rgb * glow_color.rgb * glow;
	vec3 fn = normalize(cross(dFdx(VERTEX), dFdy(VERTEX)));
	fn *= sign(dot(fn, VIEW));
	NORMAL = normalize(mix(NORMAL, fn, smoothstep(0.03, 0.25, bent) * 0.85));
}
