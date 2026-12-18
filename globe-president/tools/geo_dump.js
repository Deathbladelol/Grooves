// Converts world-atlas / us-atlas TopoJSON into plain shapes for make_geo.py.
// Run in a folder where you did: npm install world-atlas@2 us-atlas@3 topojson-client@3
const fs = require('fs'), tj = require('topojson-client');
const w = JSON.parse(fs.readFileSync('node_modules/world-atlas/countries-50m.json'));
const u = JSON.parse(fs.readFileSync('node_modules/us-atlas/states-10m.json'));
const c = tj.feature(w, w.objects.countries);
const s = tj.feature(u, u.objects.states);
const simp = f => ({ id: f.id, name: f.properties.name, geom: f.geometry });
fs.writeFileSync('countries.json', JSON.stringify(c.features.filter(f => f.geometry).map(simp)));
fs.writeFileSync('states.json', JSON.stringify(s.features.map(simp)));
// border meshes (shared edges only) as line strings
fs.writeFileSync('country_mesh.json', JSON.stringify(tj.mesh(w, w.objects.countries, (a, b) => a !== b).coordinates));
fs.writeFileSync('state_mesh.json', JSON.stringify(tj.mesh(u, u.objects.states, (a, b) => a !== b).coordinates));
console.log(c.features.length, s.features.length);
