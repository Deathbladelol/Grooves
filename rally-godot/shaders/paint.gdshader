// Car paint: a metallic base coat with flakes under a polished clear coat, road dirt gathering on the sills and tail.
// Vertex alpha marks chrome, carbon, metal and rubber as in prop.gdshader.
shader_type spatial;
#include "common.gdshaderinc"
uniform bool gloss = true;      // off for rubber, trim and wheels
instance uniform vec4 tint : source_color = vec4(1.0);
instance uniform vec4 dirt = vec4(0.4, 0.35, 0.28, 0.0);
varying vec3 lpos;
varying vec3 lnrm;

void vertex() {
	lpos = VERTEX;
	lnrm = NORMAL;
}

void fragment() {
	vec3 lin = to_lin(COLOR.rgb) * tint.rgb;
	float dist = length(VERTEX);
	float mat = floor((1.0 - COLOR.a) * 255.0 + 0.5);
	if (mat > 8.5) mat = 0.0;
	float rough = gloss ? 0.34 : 0.62, metal = gloss ? 0.35 : 0.0, coat = gloss ? 1.0 : 0.0, spec = 0.5;
	vec3 an = abs(normalize(lnrm));
	if (mat > 0.5 && mat < 1.5) { metal = 1.0; rough = 0.07; coat = 0.0; lin = max(lin, vec3(0.5)); }
	else if (mat > 1.5 && mat < 2.5) {
		vec2 wq = (an.y > 0.6 ? lpos.xz : (an.x > an.z ? lpos.zy : lpos.xy)) * 190.0;
		float tw = mod(floor(wq.x) + floor(wq.y * 0.5 + floor(wq.x) * 0.5), 2.0);
		lin = vec3(0.012, 0.013, 0.015) * (0.8 + 0.9 * mix(0.5, tw, 1.0 - smoothstep(2.0, 6.0, dist)));
		rough = 0.4; metal = 0.0; coat = 1.0;
	} else if (mat > 2.5 && mat < 3.5) { metal = 0.95; rough = 0.3; coat = 0.0; }
	else if (mat > 3.5) { metal = 0.0; rough = 0.9; coat = 0.0; spec = 0.2; lin *= 0.75; }
	else if (gloss) {
		// flakes: each a tiny mirror at its own angle, seen only from close by
		vec3 fq = floor(lpos * 420.0);
		float near = 1.0 - smoothstep(3.0, 14.0, dist);
		vec3 j = (vec3(hash3(fq), hash3(fq + 17.1), hash3(fq + 41.7)) - 0.5) * 0.16 * near;
		NORMAL = normalize(NORMAL + j);
	}
	float low = 1.0 - smoothstep(-0.4, 0.45, lpos.y), rear = 1.0 - smoothstep(-2.2, -1.2, lpos.z);
	float arch = max(1.0 - smoothstep(0.25, 0.7, length(vec2(lpos.z - 1.3, (lpos.y + 0.25) * 1.3))), 1.0 - smoothstep(0.25, 0.7, length(vec2(lpos.z + 1.25, (lpos.y + 0.25) * 1.3))));
	float dn = noise3(lpos * 9.0) * 0.6 + noise3(lpos * 23.0) * 0.4;
	float d = dirt.a > 0.0 ? clamp((low + rear * 0.55 + arch * 0.9) * dirt.a * 1.7 + dirt.a * 0.25 - (1.0 - dn) * 0.75, 0.0, 1.0) : 0.0;
	ALBEDO = mix(lin, to_lin(dirt.rgb) * (0.75 + 0.35 * dn), d);
	ROUGHNESS = mix(rough, 0.95, d);
	METALLIC = metal * (1.0 - d);
	SPECULAR = spec;
	CLEARCOAT = coat * (1.0 - d);
	CLEARCOAT_ROUGHNESS = 0.03;
}
