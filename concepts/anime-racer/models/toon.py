"""Anime look for EEVEE: two-tone light, hard highlight, tinted shadow, plus ink outlines (Solidify, inverted hull)."""
import bpy
lin = lambda h: tuple((c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in (int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)))
SHADE, SKY, INK = '#8c92cf', '#d8ecff', '#17132e'
def toonify():
    for m in list(bpy.data.materials):
        if 'kind' not in m: continue
        k, nt = m['kind'], m.node_tree; N, L = nt.nodes, nt.links; imgs = {n.name: n.image for n in N if n.type == 'TEX_IMAGE'}; N.clear(); out = N.new('ShaderNodeOutputMaterial')
        def add(t, **kw): n = N.new('ShaderNode' + t); [setattr(n, a, v) for a, v in kw.items()]; return n
        def mix(mode, a, b, f): n = add('Mix', data_type='RGBA', blend_type=mode, clamp_result=False); [(L.new(v, n.inputs[i]) if hasattr(v, 'links') else setattr(n.inputs[i], 'default_value', v)) for i, v in ((0, f), (6, a), (7, b))]; return n.outputs[2]
        def ramp(src, at, soft=.01): r = add('ValToRGB'); r.color_ramp.elements[0].position = at; r.color_ramp.elements[1].position = at + soft; L.new(src, r.inputs[0]); return r.outputs[0]
        def tex(n): t = add('TexImage', image=imgs[n], name=n); return t.outputs[0]
        col = tex('livery') if 'livery' in imgs else (*lin(m['hex']), 1); em = add('Emission')
        d = add('BsdfDiffuse'); d.inputs[0].default_value = (1, 1, 1, 1); s = add('ShaderToRGB'); L.new(d.outputs[0], s.inputs[0]); lit = ramp(s.outputs[0], .16)
        c = mix('MULTIPLY', col, mix('MIX', (*lin(SHADE), 1), (1, .985, .95, 1), lit), 1.)
        gloss = k in ('Livery', 'Paint main', 'Paint accent', 'Rim', 'Metal', 'Glass', 'Brake disc')
        if gloss:
            fr = add('LayerWeight'); fr.inputs[0].default_value = .35; c = mix('MIX', c, (*lin(SKY), 1), ramp(fr.outputs[1], .62, .3)) if k != 'Rim' else c
            g = add('BsdfAnisotropic'); g.inputs['Roughness'].default_value = .22; q = add('ShaderToRGB'); L.new(g.outputs[0], q.inputs[0]); hi = ramp(q.outputs[0], .75, .02); c = mix('MIX', c, (1, 1, 1, 1), hi)
        if k == 'Lamp': c = mix('ADD', col, col, .4)
        if 'glow' in imgs: c = mix('ADD', c, tex('glow'), .8)
        L.new(c, em.inputs[0]); final = em.outputs[0]
        if k == 'Glass':
            tr = add('BsdfTransparent'); tr.inputs[0].default_value = (.62, .72, .86, 1); ms = add('MixShader'); L.new(tr.outputs[0], ms.inputs[1]); L.new(final, ms.inputs[2]); a = mix('ADD', (.10, .10, .10, 1), hi, 1.); L.new(mix('ADD', a, ramp(fr.outputs[1], .35, .6), .6), ms.inputs[0]); final = ms.outputs[0]; m.surface_render_method = 'BLENDED'
        L.new(final, out.inputs[0])
    ink = bpy.data.materials.new('Ink line'); ink.use_nodes = True; N = ink.node_tree.nodes; N.clear(); e, o = N.new('ShaderNodeEmission'), N.new('ShaderNodeOutputMaterial'); e.inputs[0].default_value = (*lin(INK), 1); ink.node_tree.links.new(e.outputs[0], o.inputs[0]); ink.use_backface_culling = True; ink.use_backface_culling_shadow = True
    for ob in bpy.data.objects:
        if ob.type != 'MESH' or ob.name == 'Glass': continue
        n = len(ob.data.materials); ob.data.materials.append(ink); s = ob.modifiers.new('Ink outline', 'SOLIDIFY'); s.thickness = .013 if ob.name.startswith('Body') else .006; s.offset = 1; s.use_flip_normals = True; s.use_rim = False; s.material_offset = n; s.use_quality_normals = True
