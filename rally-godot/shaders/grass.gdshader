// Dense grass round the camera: each tuft keeps its place in the world and reappears on the far side as the camera
// moves on. It stands on the terrain, takes the ground's colour, and leaves roads, rock and bare earth alone.
shader_type spatial;
render_mode cull_disabled, shadows_disabled;
#include "common.gdshaderinc"
uniform sampler2D atlas : filter_linear_mipmap, repeat_disable;
uniform sampler2D ground : filter_linear, repeat_disable;       // height, distance to the road, grass amount
uniform sampler2D ground_col : filter_linear, repeat_disable;
uniform float half_size = 800.0;
uniform float area = 60.0;
uniform vec3 eye;
varying vec3 tone;
varying float alive;

void vertex() {
	vec3 o = MODEL_MATRIX[3].xyz;
	vec2 at = eye.xz + mod(o.xz - eye.xz + area * 0.5, area) - area * 0.5;
	vec2 res = vec2(textureSize(ground, 0));
	vec2 uv = ((at + half_size) / (2.0 * half_size) * (res - 1.0) + 0.5) / res;
	vec4 g = textureLod(ground, uv, 0.0);
	float r = hash3(vec3(floor(o.xz * 53.0), 1.0));
	float d = distance(at, eye.xz);
	float size = step(r, g.b) * smoothstep(0.9, 2.2, g.g) * (1.0 - smoothstep(area * 0.32, area * 0.5, d));
	alive = size;
	float a = r * 6.2832, ca = cos(a), sa = sin(a);
	vec3 v = VERTEX;
	v.xz = vec2(v.x * ca - v.z * sa, v.x * sa + v.z * ca) * (0.8 + 0.5 * r);
	v.y *= (0.6 + 0.7 * fract(r * 7.3)) * size;
	float sway = sin(TIME * 1.7 + dot(at, vec2(0.35, 0.27))) * 0.05 + sin(TIME * 4.1 + r * 20.0) * 0.015;
	v.xz += vec2(sway, sway * 0.6) * VERTEX.y * 2.0;
	VERTEX = (inverse(MODEL_MATRIX) * vec4(at.x + v.x, g.r - 0.03 + v.y, at.y + v.z, 1.0)).xyz;
	NORMAL = vec3(0.0, 1.0, 0.0);
	tone = textureLod(ground_col, uv, 0.0).rgb * (0.82 + 0.4 * fract(r * 13.7));
	UV2.x = clamp(VERTEX.y, 0.0, 1.0);
	COLOR.r = v.y;
}

void fragment() {
	vec4 t = texture(atlas, UV);
	if (alive < 0.05 || t.a < 0.4) discard;
	vec3 g = tone * t.rgb * 1.5;
	vec3 c = to_lin(mix(g, vec3(luma(g)) * vec3(1.04, 1.0, 0.8), 0.35));
	ALBEDO = c * mix(0.55, 1.1, clamp(COLOR.r * 3.0, 0.0, 1.0));
	NORMAL = normalize((VIEW_MATRIX * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
	BACKLIGHT = c * 0.5;
	ROUGHNESS = 0.85;
	SPECULAR = 0.15;
}
