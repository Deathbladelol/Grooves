// Each vertex follows four soft-body nodes (CUSTOM0 = indices, CUSTOM1 = weights).
uniform vec4 node_disp[81];  // xyz = movement, w = scraped
uniform float crease = 0.0;  // a different crumple pattern per car
varying vec3 rest_pos;
varying vec3 rest_nrm;
varying float bent;    // how unevenly the metal here has moved
varying float worn;    // how much it has rubbed on something

// Sheet metal does not stretch smoothly, it folds: sharp ridges that grow with strain.
float folds(vec3 p) {
	float a = abs(sin(p.z * 9.0 + 1.7 * sin(p.x * 4.1 + p.y * 5.3 + crease) + crease));
	float b = abs(sin(p.x * 10.0 - p.y * 7.0 + 1.9 * sin(p.z * 3.7 + crease * 1.7)));
	float c = abs(sin((p.y + p.z * 0.4) * 19.0 + p.x * 6.0 + crease * 2.3));
	return a * 0.5 + b * 0.32 + c * 0.18;
}

// Moves the vertex; returns the new position.
// (varyings can only be written in vertex() itself, so those come back as outputs)
vec3 soften(vec3 v, vec3 nrm, vec4 idx, vec4 w, out float strain, out float rub) {
	vec4 a = node_disp[int(idx.x + 0.5)], b = node_disp[int(idx.y + 0.5)], c = node_disp[int(idx.z + 0.5)], d = node_disp[int(idx.w + 0.5)];
	vec4 o = a * w.x + b * w.y + c * w.z + d * w.w;
	strain = length(a.xyz - b.xyz) + length(a.xyz - c.xyz) + length(b.xyz - d.xyz);
	rub = o.w;
	float amp = 0.085 * smoothstep(0.05, 0.75, strain) + 0.012 * smoothstep(0.2, 0.8, rub);
	return v + o.xyz - nrm * folds(v) * amp;
}
