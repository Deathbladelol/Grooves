shader_type canvas_item;
// Final grade: speed blur toward the edges, warm highlights, vignette, film grain.
uniform sampler2D screen : hint_screen_texture, filter_linear, repeat_disable;
uniform float blur = 0.0;
uniform float vignette = 0.32;
uniform float contrast = 1.12;
uniform float saturation = 1.12;
uniform vec3 shadows = vec3(0.93, 0.98, 1.08);
uniform vec3 lights = vec3(1.06, 1.0, 0.92);
uniform int taps = 8;
uniform float hurt = 0.0;

void fragment() {
	vec2 c = SCREEN_UV - vec2(0.5, 0.46);
	float r = length(c * vec2(1.0, 0.75));
	float amt = blur * smoothstep(0.14, 0.62, r);
	vec3 col = vec3(0.0);
	float jitter = fract(sin(dot(FRAGCOORD.xy, vec2(12.9898, 78.233))) * 43758.5);
	for (int i = 0; i < taps; i++) {
		col += texture(screen, SCREEN_UV - c * amt * (float(i) + jitter) / float(taps)).rgb;
	}
	col /= float(taps);
	float l = dot(col, vec3(0.299, 0.587, 0.114));
	col = mix(vec3(l), col, saturation);
	col *= mix(shadows, lights, smoothstep(0.05, 0.75, l));
	col = mix(col, smoothstep(vec3(0.0), vec3(1.0), col), contrast - 1.0 + 0.25);
	col *= 1.0 - vignette * smoothstep(0.32, 0.85, r);
	col = mix(col, vec3(0.55, 0.03, 0.0), hurt * smoothstep(0.30, 0.80, r));
	col += (jitter - 0.5) * 0.022;
	COLOR = vec4(col, 1.0);
}
