// Two copies of a scan, turned and offset, swapped by a noise mask so the tiling never shows.
float pick2(sampler2D noise, vec2 uv, float h1, float h2) {
	float m = texture(noise, uv * 0.23).r;
	return smoothstep(0.42, 0.58, m + (h2 - h1) * 0.25);
}
vec2 alt(vec2 uv) { return vec2(-uv.y, uv.x) * 0.83 + vec2(0.37, 0.71); }
vec3 alt_n(vec3 n) { vec2 v = n.xy * 2.0 - 1.0; return vec3(vec2(v.y, -v.x) * 0.5 + 0.5, n.z); }
// Bend a normal by any height value, using screen derivatives.
vec3 bumped(vec3 nrm, vec3 pos, float h, float amount) {
	vec3 a = dFdx(pos), b = dFdy(pos);
	vec3 r1 = cross(b, nrm), r2 = cross(nrm, a);
	float det = dot(a, r1);
	return normalize(abs(det) * nrm - amount * sign(det) * (dFdx(h) * r1 + dFdy(h) * r2));
}
