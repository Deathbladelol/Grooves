// The sky of a stage: its own zenith and horizon colours, the sun, drifting layered clouds, and stars after dark.
shader_type sky;
render_mode use_quarter_res_pass;
uniform vec3 zenith : source_color = vec3(0.2, 0.4, 0.8);
uniform vec3 horizon : source_color = vec3(0.7, 0.8, 0.9);
uniform vec3 ground : source_color = vec3(0.3, 0.3, 0.28);
uniform vec3 sun_tint : source_color = vec3(1.0, 0.95, 0.85);
uniform vec3 sun_dir = vec3(0.4, 0.6, 0.3);
uniform float cloud_cover = 0.4;
uniform float night = 0.0;
uniform float energy = 1.0;

float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n2(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
	float s = 0.0, a = 0.5;
	for (int i = 0; i < 6; i++) { s += a * n2(p); p = mat2(vec2(1.6, 1.2), vec2(-1.2, 1.6)) * p + 3.1; a *= 0.5; }
	return s;
}
// thickness of the cloud layer over a point of the plane it lies in
float cloud(vec2 p) {
	float base = fbm(p * 0.9 + vec2(TIME * 0.004, TIME * 0.002));
	float edge = 0.66 - cloud_cover * 0.36;
	return smoothstep(edge, edge + 0.22, base + (fbm(p * 3.7) - 0.5) * 0.16);
}

void sky() {
	vec3 d = EYEDIR;
	if (AT_QUARTER_RES_PASS) {
		vec4 c = vec4(0.0);
		if (d.y > 0.01) {
			vec2 p = d.xz / (d.y + 0.12) * 1.5;
			float k = cloud(p);
			if (k > 0.001) {
				// light creeps through the thin rims towards the sun, the thick undersides stay grey
				float s = cloud(p + normalize(sun_dir.xz + 1e-4) * 0.09);
				float lit = exp(-s * 1.5) * 0.65 + 0.35;
				float rim = pow(max(dot(d, normalize(sun_dir)), 0.0), 12.0) * (1.0 - k) * 1.5;
				vec3 shade = mix(horizon, zenith, 0.35) * 0.75 + 0.06 * (1.0 - night);
				c = vec4(mix(shade, sun_tint * mix(1.25, 0.10, night), lit) + sun_tint * rim * (1.0 - night), k * smoothstep(0.01, 0.16, d.y) * 0.95);
			}
		}
		COLOR = c.rgb;
		ALPHA = c.a;
	} else {
		float up = max(d.y, 0.0);
		vec3 c = mix(horizon, zenith, 1.0 - pow(1.0 - up, 3.2));
		c = mix(c, ground, smoothstep(0.0, -0.12, d.y));
		float mu = max(dot(d, normalize(sun_dir)), 0.0);
		c += sun_tint * (pow(mu, 6.0) * 0.10 + pow(mu, 90.0) * 0.35) * (1.0 - night) * smoothstep(-0.05, 0.05, d.y);
		if (night > 0.5 && d.y > 0.0) {
			vec2 sp = d.xz / (d.y + 0.4) * 90.0;
			float st = h2(floor(sp));
			c += vec3(0.8, 0.85, 1.0) * step(0.985, st) * smoothstep(0.35, 0.0, length(fract(sp) - 0.5)) * d.y * 0.8;
		}
		vec4 q = QUARTER_RES_COLOR;
		if (!AT_CUBEMAP_PASS) c += sun_tint * smoothstep(0.99985, 0.99993, mu) * 60.0 * (1.0 - night) * (1.0 - q.a);
		COLOR = mix(c, q.rgb, q.a) * energy;
	}
}
