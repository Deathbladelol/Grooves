# shared look for Blender pictures: palette material with per-object tint, toon-ish light
import bpy,math
from mathutils import Vector

def setup(night=False, samples=24, w=1600,h=900):
    m=bpy.data.materials['City'];m.use_nodes=True;nt=m.node_tree;N,L=nt.nodes,nt.links
    for n in list(N): N.remove(n)
    new=lambda t:N.new('ShaderNode'+t)
    tex=new('TexImage');tex.image=bpy.data.images['city_sheet'];oi=new('ObjectInfo');uv=new('TexCoord');sx=new('SeparateXYZ');L.new(uv.outputs['UV'],sx.inputs[0])
    def math_(op,a,b): n=new('Math');n.operation=op;(L.new(a,n.inputs[0]) if hasattr(a,'node') else setattr(n.inputs[0],'default_value',a));(L.new(b,n.inputs[1]) if hasattr(b,'node') else setattr(n.inputs[1],'default_value',b));return n.outputs[0]
    cell=math_('MULTIPLY',sx.outputs[0],128.);strip=math_('LESS_THAN',sx.outputs[1],32/2048);t1=math_('MULTIPLY',math_('GREATER_THAN',cell,36.),math_('LESS_THAN',cell,42.));t0=math_('MULTIPLY',math_('GREATER_THAN',cell,26.),math_('LESS_THAN',cell,28.));tint=math_('MULTIPLY',strip,math_('ADD',t1,t0))
    mix=new('MixRGB');mix.blend_type='MULTIPLY';L.new(tint,mix.inputs[0]);L.new(tex.outputs[0],mix.inputs[1]);L.new(oi.outputs['Color'],mix.inputs[2])
    em=math_('MULTIPLY',math_('GREATER_THAN',cell,28.),math_('LESS_THAN',cell,36.));em=math_('MULTIPLY',em,strip);pic=math_('SUBTRACT',1.,strip)
    # windows: dark glass by day, lit per building at night
    wx=math_('MULTIPLY',math_('GREATER_THAN',sx.outputs[0],1024/2048),math_('LESS_THAN',sx.outputs[0],1536/2048));wy=math_('MULTIPLY',math_('GREATER_THAN',sx.outputs[1],80/2048),math_('LESS_THAN',sx.outputs[1],320/2048));win=math_('MULTIPLY',wx,wy)
    wn=new('TexWhiteNoise');wn.noise_dimensions='2D';cb=new('CombineXYZ');L.new(math_('FLOOR',math_('MULTIPLY',sx.outputs[0],16.),0),cb.inputs[0]);L.new(math_('ADD',math_('FLOOR',math_('MULTIPLY',math_('SUBTRACT',sx.outputs[1],80/2048),2048/120.),0),math_('MULTIPLY',oi.outputs['Random'],97.)),cb.inputs[1]);L.new(cb.outputs[0],wn.inputs[0]);on=math_('LESS_THAN',wn.outputs[0],.5 if night else .1);dark=math_('MULTIPLY',win,math_('SUBTRACT',1.,on))
    g=new('MixRGB');g.inputs[2].default_value=(.10,.17,.33,1) if not night else (.03,.04,.12,1);L.new(math_('MULTIPLY',dark,.86),g.inputs[0]);L.new(mix.outputs[0],g.inputs[1]);col=g.outputs[0]
    b=new('BsdfPrincipled');b.inputs['Roughness'].default_value=.75;b.inputs['Specular IOR Level'].default_value=.15;L.new(col,b.inputs['Base Color']);L.new(col,b.inputs['Emission Color']);es=math_('ADD',math_('MULTIPLY',em,3.0 if night else .5),math_('MULTIPLY',math_('MULTIPLY',pic,math_('SUBTRACT',1.,dark)),1.7 if night else .25));L.new(es,b.inputs['Emission Strength']);o=new('OutputMaterial');L.new(b.outputs[0],o.inputs[0])
    s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=samples;s.cycles.use_denoising=True;s.cycles.denoiser='OPENIMAGEDENOISE';s.cycles.max_bounces=3;s.cycles.diffuse_bounces=2;s.cycles.glossy_bounces=1;s.view_settings.view_transform='Standard';s.render.resolution_x=w;s.render.resolution_y=h;s.render.threads_mode='AUTO';s.render.use_persistent_data=True
    wd=bpy.data.worlds.new('w');s.world=wd;wd.use_nodes=True;bg=wd.node_tree.nodes['Background'];bg.inputs[0].default_value=(.55,.72,1,1) if not night else (.12,.08,.32,1);bg.inputs[1].default_value=.75 if not night else .6
    l=bpy.data.lights.new('sun','SUN');l.energy=3.4 if not night else .5;l.color=(1,.95,.84) if not night else (.6,.65,1);l.angle=.01;lo=bpy.data.objects.new('sun',l);lo.rotation_euler=(math.radians(42),0,math.radians(52));s.collection.objects.link(lo)
def lin(h): return tuple((c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4) for c in (int(h[i:i+2],16)/255 for i in (1,3,5)))+(1,)
def cam(p,t,lens=40,ortho=None):
    s=bpy.context.scene;c=bpy.data.cameras.new('c');c.lens=lens;c.clip_end=5000
    if ortho: c.type='ORTHO';c.ortho_scale=ortho
    o=bpy.data.objects.new('c',c);o.location=p;o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler();s.collection.objects.link(o);s.camera=o
def shot(f): bpy.context.scene.render.filepath=f;bpy.ops.render.render(write_still=True)
