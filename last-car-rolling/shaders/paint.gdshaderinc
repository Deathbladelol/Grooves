render_mode cull_disabled;
#include "deform.gdshaderinc"
uniform sampler2D left_tex : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D right_tex : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D top_tex : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D noise_tex : filter_linear_mipmap;
#ifdef PBR
uniform sampler2D rust_arh : filter_linear_mipmap; // AO, roughness, height
#include "pbr.gdshaderinc"
#endif
uniform float dirt = 0.25;
uniform float burnt = 0.0;
uniform float rust = 0.0;
uniform sampler2D rust_tex : source_color, filter_linear_mipmap;

void vertex() {
	rest_pos = VERTEX;
	rest_nrm = NORMAL;
	float st, ru;
	VERTEX = soften(VERTEX, NORMAL, CUSTOM0, CUSTOM1, st, ru);
	bent = st;
	worn = ru;
}

void fragment() {
	vec3 p = rest_pos;
	float v = 1.0 - (p.y - 0.3) / 1.2;
	vec3 l = texture(left_tex, vec2((p.z + 2.4) / 4.8, v)).rgb;
	vec3 r = texture(right_tex, vec2((2.4 - p.z) / 4.8, v)).rgb;
	vec3 t = texture(top_tex, vec2((p.x + 0.95) / 1.9, (p.z + 2.42) / 4.84)).rgb;
	vec3 col = mix(p.x > 0.0 ? r : l, t, step(0.62, rest_nrm.y));
	vec3 n1 = texture(noise_tex, p.zy * 0.45 + p.x * 0.2).rgb;
	vec3 n2 = texture(noise_tex, p.zy * vec2(0.7, 6.0) + p.x).rgb;
	float dent = smoothstep(0.04, 0.45, bent);
	// scraped to primer and bare metal where it is bent
	float scrape = smoothstep(0.62 - dent * 0.22, 0.70 - dent * 0.2, n2.b * 0.55 + n1.g * 0.45) * smoothstep(0.02, 0.12, bent + 0.02);
	// long gouges along the car wherever it has rubbed a wall or another car
	float gouge = texture(noise_tex, vec2(p.z * 0.16, p.y * 3.1 + p.x)).g * 0.6 + texture(noise_tex, vec2(p.z * 0.5, p.y * 7.0 - p.x)).b * 0.4;
	float rub = smoothstep(0.70 - worn * 0.27, 0.76 - worn * 0.25, gouge) * smoothstep(0.02, 0.25, worn);
	col = mix(col, vec3(0.62, 0.60, 0.57), rub * 0.55); // primer
	scrape = max(scrape, rub * smoothstep(0.35, 0.8, worn));
#ifdef PBR
	col = mix(col, vec3(0.56, 0.55, 0.53) * (0.7 + n2.g * 0.5), scrape * 0.92);
#else
	col = mix(col, vec3(0.32, 0.31, 0.30), scrape * 0.85);
#endif
	// folded metal is dark in the creases
	col *= 1.0 - 0.5 * smoothstep(0.10, 0.8, bent) * smoothstep(0.35, 0.75, folds(p));
	float d = smoothstep(0.55, 0.85, n1.r * 0.7 + (1.0 - smoothstep(0.3, 1.0, p.y)) * 0.45 * (0.6 + dirt)) * (0.35 + dirt);
	col = mix(col, vec3(0.16, 0.12, 0.085), clamp(d, 0.0, 0.85));
	// thick splatter, flung up behind the wheels and climbing the doors as the race goes on
	float arch = max(exp(-pow((p.z - 0.95 * -1.0) / 0.55, 2.0)), exp(-pow((p.z - 1.95) / 0.45, 2.0)));
	float reach = (dirt - 0.42) * 1.5 * (0.65 + 0.5 * arch) * (1.15 - smoothstep(0.25, 1.05, p.y));
	float blob = texture(noise_tex, p.zy * 1.9 + p.x * 0.7).r * 0.6 + texture(noise_tex, p.zy * 5.3 - p.x).g * 0.4;
	float splat = smoothstep(0.0, 0.06, blob - 0.86 + reach);
	col = mix(col, vec3(0.105, 0.064, 0.038) * (0.7 + blob * 0.6), splat);
	d = max(d, splat);
	float ru = rust * smoothstep(0.66 - rust * 0.16, 0.74 - rust * 0.16, n1.r * 0.6 + n1.g * 0.45);
#ifdef PBR
	col = mix(col, texture(rust_tex, p.zy * 0.7 + p.x).rgb, ru);
#else
	col = mix(col, texture(rust_tex, p.zy * 0.7 + p.x).rgb * vec3(0.7, 0.5, 0.4), ru);
#endif
	d = max(d, ru * 0.9);
	col = mix(col, vec3(0.014), burnt * smoothstep(0.25, 0.55, n1.r + 0.12));
	ALBEDO = col;
	ROUGHNESS = clamp(0.27 + d * 0.6 + scrape * 0.25 + burnt * 0.5, 0.0, 1.0);
#ifdef PBR
	vec3 ra = texture(rust_arh, p.zy * 0.7 + p.x).rgb;
	float bare = scrape * (1.0 - ru) * (1.0 - splat) * (1.0 - burnt);
	METALLIC = bare * 0.95 + (1.0 - max(d, scrape)) * 0.22 * (1.0 - burnt); // paint has metal flake in it, bare steel is steel
	ROUGHNESS = mix(ROUGHNESS, 0.30 + n2.b * 0.35, bare); // brushed by the scrape
	ROUGHNESS = mix(ROUGHNESS, ra.g, ru);
	ROUGHNESS = mix(ROUGHNESS, 0.55 + blob * 0.3, splat);
#else
	METALLIC = 0.12 + scrape * 0.6;
#endif
	SPECULAR = 0.6;
	CLEARCOAT = (1.0 - d) * (1.0 - scrape) * (1.0 - burnt);
	CLEARCOAT_ROUGHNESS = 0.08;
	// Creased metal: facet normals taken from the deformed surface itself.
	vec3 fn = normalize(cross(dFdx(VERTEX), dFdy(VERTEX)));
	fn *= sign(dot(fn, VIEW));
	NORMAL = normalize(mix(NORMAL, fn, smoothstep(0.03, 0.25, bent) * 0.9));
#ifdef PBR
	// paint has thickness: chips step down to steel, rust blisters up, mud sits on top
	float relief = -scrape * 0.5 - rub * 0.25 + ru * (0.3 + ra.b * 0.9) + splat * (0.8 + blob * 1.4) + n2.b * bare * 0.5;
	NORMAL = bumped(NORMAL, VERTEX, relief, 0.0016);
	CLEARCOAT_ROUGHNESS = 0.05;
#endif
}
