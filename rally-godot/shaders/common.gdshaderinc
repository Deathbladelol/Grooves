// Dustline Rally (Godot) - noise and photo-surface helpers shared by the materials.
global uniform vec3 dl_sky_amb;     // light from the sky and from the sun, for things shaded by hand (rooms behind windows)
global uniform vec3 dl_sun_col;
global uniform float dl_night;      // 1 after dark
global uniform float dl_wet;        // wet ground 0..1
global uniform float dl_city;       // 1 on the street map

float hash3(vec3 q) { q = fract(q * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yxz + 33.33); return fract((q.x + q.y) * q.z); }
float noise3(vec3 q) {
	vec3 i = floor(q), f = fract(q);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
		mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
// the shared game code and its shaders mix colours in display space; Godot lights in linear space
vec3 to_lin(vec3 c) { return mix(c / 12.92, pow((max(c, vec3(0.0)) + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c)); }

const mat2 K_ROT = mat2(vec2(0.8, -0.6), vec2(0.6, 0.8));

// one photographed surface at p (metres), without a visible repeat: a second copy, turned and larger, wins where its
// relief is higher. rgb = colour, a = height. det: xy = slope along the plane's axes, z roughness, w occlusion
vec4 surface(sampler2D s, sampler2D sn, vec2 p, float tile, vec2 gx, vec2 gy, float k, out vec4 det) {
	vec4 a = textureGrad(s, p * tile, gx * tile, gy * tile);
	float t2 = tile * 0.43;
	vec2 q = K_ROT * p * t2 + vec2(0.37, 0.71);
	vec2 g2x = K_ROT * gx * t2, g2y = K_ROT * gy * t2;
	vec4 b = textureGrad(s, q, g2x, g2y);
	float w = smoothstep(-0.12, 0.12, b.a - a.a + (k - 0.5) * 0.9);
	vec4 na = textureGrad(sn, p * tile, gx * tile, gy * tile), nb = textureGrad(sn, q, g2x, g2y);
	vec2 sa = na.xy * 2.0 - 1.0, sb = nb.xy * 2.0 - 1.0;
	sa = vec2(-sa.x, sa.y) / sqrt(max(1.0 - dot(sa, sa), 0.05));
	sb = vec2(-sb.x, sb.y) / sqrt(max(1.0 - dot(sb, sb), 0.05));
	sb = sb * K_ROT;
	det = vec4(mix(sa, sb, w), mix(na.zw, nb.zw, w));
	return mix(a, b, w);
}
vec4 surface1(sampler2D s, sampler2D sn, vec2 p, float tile, vec2 gx, vec2 gy, out vec4 det) {
	vec4 n = textureGrad(sn, p * tile, gx * tile, gy * tile);
	vec2 v = n.xy * 2.0 - 1.0;
	det = vec4(vec2(-v.x, v.y) / sqrt(max(1.0 - dot(v, v), 0.05)), n.zw);
	return textureGrad(s, p * tile, gx * tile, gy * tile);
}
vec3 photo_mean(sampler2D s) { return max(textureLod(s, vec2(0.5), 12.0).rgb, vec3(0.02)); }

// authored colour relit by the photo's own variation; real = how much of the photo's true colour shows
vec3 photo_colour(vec3 base, vec3 ph, vec3 mu, float real) {
	return mix(base * ph / mu, ph * luma(base) / luma(mu), real);
}

// laid paving: 60 x 40 cm slabs in running bond, each a slightly different tone, sanded joints, old stains
vec3 paving(vec2 p, vec3 base, float dist, vec2 fw, out float joint) {
	vec2 q = p / vec2(0.6, 0.4);
	float row = floor(q.y);
	q.x += 0.5 * mod(row, 2.0);
	vec2 id = floor(q), f = fract(q);
	vec2 e = min(f, 1.0 - f) * vec2(0.6, 0.4);
	float px = max(max(fw.x, fw.y), 1e-4);
	joint = (1.0 - smoothstep(0.004, 0.006 + px, min(e.x, e.y))) * clamp(0.012 / max(px, 0.012), 0.0, 1.0);
	float tone = hash3(vec3(id, 5.0));
	float near = 1.0 - smoothstep(18.0, 60.0, dist);
	float st = noise3(vec3(p * 0.45, 3.0)) * 0.6 + noise3(vec3(p * 1.9, 8.0)) * 0.4;
	vec3 c = base * mix(1.0, 0.90 + 0.18 * tone, near) * (0.84 + 0.28 * st);
	return c * (1.0 - 0.42 * joint);
}
vec3 asphalt(vec2 p, vec3 base, float dist) {
	float near = 1.0 - smoothstep(8.0, 30.0, dist);
	float st = noise3(vec3(p * 0.3, 11.0)) * 0.6 + noise3(vec3(p * 1.4, 4.0)) * 0.4;
	vec3 c = base * (0.78 + 0.42 * st);
	float g = hash3(vec3(floor(p * 70.0), 2.0));
	return c * mix(1.0, 0.8 + 0.4 * g, near * 0.8);
}
