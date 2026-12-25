"""LUCENT BAY • Blender 5.3. All motion is saved as native nodes, no runtime scripts."""
import bpy, numpy as np, os, math, random, time
from pathlib import Path
from mathutils import Vector
from math import sin,cos,exp,pi
root=Path(__file__).resolve().parents[1]
assets=root/'src/assets'
t0=time.time()
def log(s): print(f'[bay +{time.time()-t0:.2f}s] {s}',flush=True)
sc=bpy.data.scenes.new('琉光湾   •   LUCENT BAY')
bpy.context.window.scene=sc
sc.unit_settings.system='METRIC'
sc.render.engine='CYCLES'
sc.cycles.device='GPU'
sc.cycles.samples=96
sc.cycles.max_bounces=6
sc.cycles.transmission_bounces=4
sc.cycles.diffuse_bounces=2
sc.cycles.glossy_bounces=3
sc.cycles.caustics_refractive=False
sc.cycles.caustics_reflective=False
sc.cycles.use_denoising=True
sc.cycles.sample_clamp_indirect=4
sc.cycles.adaptive_threshold=.015
sc.render.resolution_x,sc.render.resolution_y=2560,1440
sc.render.resolution_percentage=100
sc.render.fps=24
sc.frame_start,sc.frame_end=1,240
sc.render.filepath='//renders/bay_'
sc.view_settings.view_transform='AgX'
sc.view_settings.look='AgX - Medium High Contrast'
sc.view_settings.exposure=-.03
def coll(name):
 c=bpy.data.collections.new(name);sc.collection.children.link(c);return c
sea=coll('01    潮汐    /    WATER')
shore=coll('02    沙床 · 礁岸    /    LITTORAL')
sky=coll('03    日光 · 岬角    /    ATMOSPHERE')
rig=coll('04    镜头    /    CAMERA')
def obj(c,name,data=None,loc=(0,0,0)):
 o=bpy.data.objects.new(name,data);c.objects.link(o);o.location=loc;return o
ctl=obj(sea,'00    风场控制    /    WIND',None,(0,0,-4))
ctl.empty_display_type='ARROWS'
def param(k,v,lo,hi,desc):
 ctl[k]=float(v);ctl.id_properties_ui(k).update(min=lo,max=hi,description=desc,precision=2,default=float(v))
param('风速 m_s',7.2,0,18,'基准风速，单位米每秒。关闭变风后为恒定风速。')
param('变风演示',1,0,1,'1 为和风、微风、强风过渡，0 为恒定风速')
param('涌浪',1,0,2,'长波振幅')
param('风浪',1,0,2,'中波振幅')
param('细浪',1,0,2,'短波振幅')
param('近岸衰减 m',3.2,.5,8,'相对静水线的岸带宽度')
param('白沫面积比',.85,.5,1,'局部面元变形后的面积 / 初始面积')
param('焦散强度',1,0,2,'沙床汇光增益')
def drive(owner,path,expr,props={}):
 f=owner.driver_add(path);d=f.driver;d.type='SCRIPTED'
 for name,k in props.items():
  v=d.variables.new();v.name=name;v.type='SINGLE_PROP'
  v.targets[0].id=ctl;v.targets[0].data_path='["'+k+'"]'
 d.expression=expr
wp={'u':'风速 m_s','d':'变风演示'}
# Integrate the continuous piecewise-linear wind curve so phase never jumps.
wind='min(21,u*(1+d*(-0.64*min(max((frame-46)/32,0),1)+1.45*min(max((frame-109)/57,0),1)-0.81*min(max((frame-211)/29,0),1))))'
def ramp(a,b):return '(pow(max(frame-%s,0),2)-pow(max(frame-%s,0),2))/%s'%(a,b,2*(b-a))
clock='((frame-1)*(0.66+0.047*u)+0.047*u*d*(-0.64*'+ramp(46,78)+'+1.45*'+ramp(109,166)+'-0.81*'+ramp(211,240)+'))/24'
for no,name in [(1,'和风   7.2 m/s'),(78,'微风   2.6 m/s'),(166,'强风   13.0 m/s'),(240,'回落')]:sc.timeline_markers.new(name,frame=no)
def connect(inp,value):
 if value is None:return
 if isinstance(value,bpy.types.NodeSocket):inp.id_data.links.new(value,inp)
 else:inp.default_value=value
class Graph:
 def __init__(self,tree):
  self.t=tree;tree.nodes.clear()
 def node(self,id,*args,label='',opts={},pins={}):
  n=self.t.nodes.new(id)
  for k,v in opts.items():setattr(n,k,v)
  for i,a in enumerate(args): connect(n.inputs[i],a)
  for k,v in pins.items():connect(n.inputs[k],v)
  if label:n.label=label;n.width=max(n.width,190)
  return n
 def fn(self,id,*args,port=0,**kw):return self.node(id,*args,**kw).outputs[port]
 def m(self,op,*args,label=''):return self.fn('ShaderNodeMath',*args,label=label,opts={'operation':op})
 def add(self,a,b):return self.m('ADD',a,b)
 def sub(self,a,b):return self.m('SUBTRACT',a,b)
 def mul(self,a,b):return self.m('MULTIPLY',a,b)
 def mad(self,a,b,c):return self.m('MULTIPLY_ADD',a,b,c)
 def mx(self,a,b):return self.m('MAXIMUM',a,b)
 def mn(self,a,b):return self.m('MINIMUM',a,b)
 def rng(self,a,b,c,d=0,e=1,label='',smooth=True):
  return self.fn('ShaderNodeMapRange',a,b,c,d,e,label=label,opts={'interpolation_type':'SMOOTHSTEP' if smooth else 'LINEAR','clamp':True})
 def v(self,op,*args,label=''):return self.fn('ShaderNodeVectorMath',*args,label=label,opts={'operation':op},port=1 if op in ('DOT_PRODUCT','LENGTH','DISTANCE') else 0)
 def scale(self,a,f):return self.v('SCALE',a,None,None,f)
 def xyz(self,x=0,y=0,z=0):return self.fn('ShaderNodeCombineXYZ',x,y,z)
 def sep(self,x):return self.node('ShaderNodeSeparateXYZ',x).outputs
 def mix(self,f,a,b,blend='MIX',label=''):return self.fn('ShaderNodeMixRGB',f,a,b,opts={'blend_type':blend},label=label)
 def noise(self,p,scale,detail=3,rough=.55,dist=0,port=0):
  return self.fn('ShaderNodeTexNoise',p,port=port,pins={'Scale':scale,'Detail':detail,'Roughness':rough,'Distortion':dist})
 def attr(self,k,port='Fac'):return self.fn('ShaderNodeAttribute',opts={'attribute_name':k},port=port,label=k)
 def val(self,label,expr,props=wp):
  s=self.fn('ShaderNodeValue',label=label);drive(s,'default_value',expr,props);return s
 def tex(self,im,uv,label='',port=0):return self.fn('ShaderNodeTexImage',uv,opts={'image':im,'interpolation':'Linear'},port=port,label=label)
 def layout(self):
  # Depth-based automatic layout, with sufficient height for expanded nodes.
  dst={n:[] for n in self.t.nodes}
  for link in self.t.links: dst[link.from_node].append(link.to_node)
  dep={}
  def depth(n):
   if n not in dep: dep[n]=max((1+depth(b) for b in dst[n]),default=0)
   return dep[n]
  heights={}
  for n in self.t.nodes:
   lvl=depth(n);y=heights.get(lvl,0);n.location=(-lvl*305,y)
   if n.bl_idname in ('ShaderNodeMath','ShaderNodeVectorMath') and not n.label:
    n.hide=True;h=96
   else:h=max(270,155+sum(i.enabled for i in list(n.inputs)+list(n.outputs))*34)
   heights[lvl]=y-h;n.select=False
def material(name):
 m=bpy.data.materials.new(name);m.use_nodes=True
 g=Graph(m.node_tree);g.out=g.node('ShaderNodeOutputMaterial');return m,g
def grid(c,name,x,y,h):
 x,y=np.broadcast_arrays(x,y);ny,nx=x.shape
 a=np.arange(nx*ny,dtype=np.int32).reshape(ny,nx)[:-1,:-1].ravel()
 mesh=bpy.data.meshes.new(name)
 mesh.vertices.add(nx*ny)
 mesh.vertices.foreach_set('co',np.stack((x,y,np.broadcast_to(h,x.shape)),axis=-1).astype('f').ravel())
 mesh.loops.add(len(a)*4)
 mesh.loops.foreach_set('vertex_index',np.stack((a,a+1,a+1+nx,a+nx),axis=-1).ravel())
 mesh.polygons.add(len(a))
 mesh.polygons.foreach_set('loop_start',np.arange(len(a),dtype='i')*4)
 mesh.polygons.foreach_set('use_smooth',np.ones(len(a),dtype=bool))
 mesh.update(calc_edges=True)
 return obj(c,name,mesh)
def attr(o,k,x):
 a=o.data.attributes.new(k,'FLOAT','POINT')
 a.data.foreach_set('value',x.astype('f').ravel())
def shore_dist(x,y):return (y+.72*x-.095-.32*np.sin(1.33*x+.2)-.095*np.sin(x*3.75+.15)-.035*np.sin(x*7.4+y*1.7))/1.23
def bed(x,y):
 d=shore_dist(x,y)
 return -d*(.122+.065*np.clip(d/8,0,1))+(np.sin(1.74*x+.3*y)*.027+.015*np.cos(2*y+x*.8)+np.sin(x*4+y*2.4)*.009)*np.clip(abs(d),0,1)+.002*np.sin(x*15+y*3.1)*np.sin(y*10)
def floatmap(name,a):
 ny,nx=a.shape[:2]
 im=bpy.data.images.new(name,nx,ny,alpha=False,float_buffer=True)
 im.colorspace_settings.name='Non-Color'
 im.pixels.foreach_set(np.concatenate((a,np.ones((ny,nx,1))),axis=2).astype('f').ravel())
 im.update();im.pack();return im
# Same texel count, independent spectral windows and horizontal particle orbits.
N=512
bands=[('01   Swell  |  涌浪',48,9.8,.153,.39,.36,1.83),('02   Sea  |  风浪',13.0,2.0,.045,.58,.58,1.17),('03   Ripple  |  短浪',3.6,.44,.0085,.19,.70,.60)]
def spectrum(i):
 name,L,wave,rms,theta,spread,speed=bands[i]
 R=np.random.default_rng(202612+i)
 kx,ky=np.meshgrid(np.fft.fftfreq(N,d=L/N)*2*pi,np.fft.fftfreq(N,d=L/N)*2*pi)
 k=np.maximum(np.hypot(kx,ky),1e-8)
 angle=(kx*cos(theta)-ky*sin(theta))/k
 gain=np.exp(-.5*(np.log(k*wave/(2*pi))/.45)**2-.5*(angle/spread)**2)/k**1.9
 H=np.fft.fft2(R.standard_normal((N,N)))*gain
 def spatial(h):return np.fft.ifft2(h).real
 H*=rms/spatial(H).std()
 # +i k produces compression at crests
 f=np.stack([spatial(H*1j*kx/k),spatial(H*1j*ky/k),spatial(H)],axis=-1)
 return floatmap(name+'   •   XYZ',f),f[:,:,2]
maps,fields=zip(*(spectrum(i) for i in range(3)))
log('three vector maps')


# -- SURFACE --
def group(name,inputs,outputs):
 t=bpy.data.node_groups.new(name,'GeometryNodeTree')
 for kind,io in [('INPUT',inputs),('OUTPUT',outputs)]:
  for k,ty in io:
   t.interface.new_socket(name=k,in_out=kind,socket_type='NodeSocket'+ty)
 g=Graph(t);g.ins=g.node('NodeGroupInput').outputs;g.end=g.node('NodeGroupOutput').inputs
 return g
def named(g,k):return g.fn('GeometryNodeInputNamedAttribute',k,opts={'data_type':'FLOAT'},label=k)
def store(g,geo,k,val,dom='POINT'):
 return g.fn('GeometryNodeStoreNamedAttribute',geo,True,k,val,opts={'domain':dom,'data_type':'FLOAT'},label=k)
def uvflow(g,p,t,i):
 _,L,_,_,angle,_,speed=bands[i]
 return g.scale(g.v('ADD',p,g.scale((speed*sin(angle),speed*cos(angle),0),t)),1/L)
def displace():
 g=group('01 • 三波段位移   /   Spectral transport',[(n,'Float') for n in ('秒','风速','岸宽','涌浪','风浪','细浪')],[('XYZ','Vector')])
 t,u,width=g.ins[:3]
 p=g.fn('GeometryNodeInputPosition');d=named(g,'shore_m')
 add,mul,mad=g.add,g.mul,g.mad
 damp=g.rng(d,-.03,width,.012,1,'浅滩 · 3.2 m')
 v=g.mn(2.48,mul(u,1/7.2))
 energies=[mad(v,.67,.33),mad(v,.96,.04),g.mn(1.72,mul(v,1.05))]
 for i,im in enumerate(maps):
  disp=g.fn('GeometryNodeImageTexture',im,uvflow(g,p,t,i),opts={'extension':'REPEAT','interpolation':'Linear'},label=bands[i][0])
  vec=g.scale(disp,mul(g.ins[i+3],energies[i]))
  if i==0:offset=vec
  else:offset=g.v('ADD',offset,vec)
 # Swash bore on the beach. Normal approach plus longshore phase modulation.
 x=g.sep(p)[0]
 phi=add(add(mul(t,1.86),mul(d,1.68)),add(mul(x,-.39),mul(.28,g.m('SINE',mul(x,1.26)))))
 phase=g.m('SINE',phi)
 bore=mul(mul(g.rng(d,4.3,1.7),mad(v,.052,.043)),mad(mul(phase,phase),.38,phase))
 # Surface-normal translation for the backwash.
 drift=mul(g.m('COSINE',phi),mul(g.rng(d,4,1.45),mad(v,.072,.04)))
 swash=g.xyz(mul(.52,drift),mul(.84,drift),bore)
 result=g.v('ADD',g.scale(offset,g.mul(damp,g.rng(g.v('LENGTH',p),115,420,1,0))),swash)
 xx,yy,zz=g.sep(result)
 # Limit troughs in shallow water while permitting the swash to retreat.
 floor=g.sub(mul(.57,g.mn(0,named(g,'bed_z'))),g.rng(d,.11,.89,.17,.0))
 result=g.xyz(xx,yy,g.mx(zz,floor))
 connect(g.end[0],result);g.layout();return g.t
def water_grid():
 def edge(n,L):
  return np.r_[np.linspace(0,L,n+1),L+np.geomspace(.5,2700,107)-.46]
 a=edge(282,11.28);b=edge(450,18.)
 x,y=np.meshgrid(np.r_[-a[:0:-1],a],np.r_[np.linspace(-4,0,101)[:-1],b])
 o=grid(sea,'潮面    /    THREE SCALES',x,y,0.)
 attr(o,'shore_m',shore_dist(x,y));attr(o,'bed_z',bed(x,y))
 return o
def solve(o):
 sub=displace()
 params=['时相 s','风速 m_s','近岸衰减 m','涌浪','风浪','细浪','白沫面积比']
 g=group('02 • 白沫生成与消散   /   J < 0.85',[('水面','Geometry')]+[(k,'Float')for k in params],[('水面','Geometry')])
 base=g.ins[0]
 area=g.fn('GeometryNodeInputMeshFaceArea',label='面元面积')
 origin=store(g,base,'A0',area,'FACE')
 # Face correspondence is exact because only positions are modified.
 def snapshot(lag):
  t=g.ins[1] if not lag else g.sub(g.ins[1],lag)
  off=g.fn('GeometryNodeGroup',t,*g.ins[2:7],opts={'node_tree':sub},label='t  −  %.2f s'%lag)
  geo=g.fn('GeometryNodeSetPosition',origin,True,None,off)
  J=g.m('DIVIDE',area,named(g,'A0'),label='A / A₀')
  if not lag:return store(g,geo,'area_ratio',J,'FACE')
  return g.fn('GeometryNodeSampleIndex',geo,J,g.fn('GeometryNodeInputIndex'),opts={'data_type':'FLOAT','domain':'FACE'},label='J    −%.2f s'%lag)
 cur=snapshot(0)
 def source(j):
  return g.rng(j,g.ins[7],g.sub(g.ins[7],.27),0,1,'白沫 | 低于阈值',smooth=False)
 foam=source(named(g,'area_ratio'))
 for lag in [.16,.39,.72,1.12]:
  foam=g.mx(foam,g.mul(source(snapshot(lag)),exp(-lag/.57)))
 cur=store(g,cur,'foam',foam,'POINT')
 connect(g.end[0],cur)
 g.layout()
 mod=o.modifiers.new('浪谱  •  风场控制器驱动','NODES');mod.node_group=g.t
 for k in params:
  key=g.t.interface.items_tree[k].identifier
  if k=='时相 s':expr,props=clock,wp
  elif k=='风速 m_s':expr,props=wind,wp
  else:expr,props='p',{'p':k}
  drive(getattr(mod.properties.inputs,key),'value',expr,props)
 return mod
ocean=water_grid()
mod=solve(ocean)
sc.frame_set(1)
log('water constructed')


# -- LIGHT --
def set_camera(name,loc,dir,lens):
 cam=obj(rig,name,bpy.data.cameras.new(name),loc)
 cam.rotation_euler=Vector(dir).to_track_quat('-Z','Y').to_euler()
 cam.data.lens=lens;cam.data.clip_end=4000;cam.data.clip_start=.045;cam.data.passepartout_alpha=1
 return cam
main=set_camera('01    潮线    /    The cove',(.26,-4,2.03),(.027,1,-.186),26.6)
close=set_camera('02    透水    /    Sun on sand',(.65,.25,3.15),(.20,.47,-1),35)
low=set_camera('03    逆光    /    Into the swell',(.15,-1.5,.81),(.18,1,-.118),32)
sc.camera=main
sun_dir=Vector((-.021,1,.555)).normalized()
sun=obj(sky,'晨光    /    SUN',bpy.data.lights.new('Sun • 27°','SUN'),(3,10,9))
sun.data.energy=7.35;sun.data.color=(1,.87,.696)
sun.data.angle=.018
sun.rotation_euler=(-sun_dir).to_track_quat('-Z','Y').to_euler()
def atmosphere():
 sc.world=bpy.data.worlds.new('海气    /    Maritime haze')
 sc.world.use_nodes=True;g=Graph(sc.world.node_tree)
 v=g.fn('ShaderNodeNewGeometry',port='Incoming')
 v=g.scale(v,-1)
 z=g.sep(v)[2]
 area=g.rng(z,-.007,.224,0,1,'海平线霞光',False)
 base=g.mix(area,(1.05,1.34,1.61,1),(.086,.345,.768,1))
 base=g.mix(g.rng(z,.29,.95),base,(.045,.235,.64,1))
 # Fractal cirrus projected onto a high flat layer
 skyP=g.scale(v,g.m('DIVIDE',1,g.mx(z,.028)))
 c=g.noise(g.v('MULTIPLY',skyP,(.62,1.16,.3)),.75,6,.595,.16)
 c=g.mul(g.rng(c,.515,.665),g.mul(.60,g.rng(z,.018,.155)))
 base=g.mix(c,base,(1.85,1.97,2.03,1))
 dp=g.mx(0,g.v('DOT_PRODUCT',v,tuple(sun_dir)))
 halo=g.add(g.mul(g.m('POWER',dp,10),.38),g.mul(g.m('POWER',dp,100),1.02))
 base=g.v('ADD',base,g.scale((1,.88,.69),halo))
 base=g.mix(g.rng(z,-.012,-.55),base,(.06,.14,.19,1))
 bg=g.fn('ShaderNodeBackground',base,.89)
 g.node('ShaderNodeOutputWorld',bg);g.layout()
atmosphere()
def composite():
 t=bpy.data.node_groups.new('辉光    /    Lens diffusion','CompositorNodeTree');sc.compositing_node_group=t
 t.interface.new_socket(name='Image',in_out='OUTPUT',socket_type='NodeSocketColor')
 g=Graph(t);r=g.fn('CompositorNodeRLayers',opts={'scene':sc})
 n=g.node('CompositorNodeGlare',r,pins={'Threshold':2.4,'Strength':.20,'Size':.33},label='高光柔化')
 n.inputs['Type'].default_value='Fog Glow'
 g.node('NodeGroupOutput',n.outputs[0]);g.layout()
composite()
def caustics(h,L,Z,name):
 # Refraction of parallel rays at a simplified moving height field.
 # Trace to the seabed and accumulate footprint density by subpixel splatting.
 H,W=h.shape
 f=np.fft.fftfreq(H)
 u,v=np.meshgrid(f,f)
 D=np.fft.fft2(h)*np.exp(-4*(u*u+v*v))
 dx=np.fft.ifft2(D*2j*pi*u*W/L).real
 dy=np.fft.ifft2(D*2j*pi*v*H/L).real
 n=np.stack((-dx,-dy,np.ones_like(h)),axis=-1)
 n/=np.linalg.norm(n,axis=-1,keepdims=True)
 I=-np.array(sun_dir);eta=1/1.333
 def refract(n):
  ci=-(n@I)[...,None]
  return eta*I+(eta*ci-np.sqrt(np.maximum(0.,1-eta**2*(1-ci**2))))*n
 b=refract(np.array([0,0,1.]));r=refract(n)
 Y,X=np.indices(h.shape)
 x=X+W/L*((Z+h)*r[:,:,0]/-r[:,:,2]+Z*b[0]/b[2])
 y=Y+H/L*((Z+h)*r[:,:,1]/-r[:,:,2]+Z*b[1]/b[2])
 x0=np.floor(x).astype(int);y0=np.floor(y).astype(int)
 a=x-x0;b=y-y0
 fluence=np.zeros_like(h)
 for ix in [0,1]:
  for iy in [0,1]:
   wt=(a if ix else 1-a)*(b if iy else 1-b)
   np.add.at(fluence,((y0+iy)%H,(x0+ix)%W),wt)
 fluence=np.fft.ifft2(np.fft.fft2(fluence)*np.exp(-12*(u*u+v*v))).real
 return floatmap(name,np.repeat(fluence[:,:,None],3,axis=2))
focus=caustics(fields[2],bands[2][1],.63,'Caustic • 01   /   Snell 0.63 m')
focal2=caustics(fields[1],bands[1][1],3.65,'Caustic • 02   /   Snell 3.65 m')
def texfile(name):
 im=bpy.data.images.load(str(assets/'textures'/name),check_existing=True)
 if '_diff_' not in name:im.colorspace_settings.name='Non-Color'
 if not im.packed_file:im.pack()
 return im
def sandmat():
 mat,g=material('沙床    /    Wet sand + refracted irradiance')
 pos=g.fn('ShaderNodeNewGeometry');z=g.sep(pos)[2]
 add,mul,mad=g.add,g.mul,g.mad
 t=g.val('潮时',clock)
 d=g.mx(0,mul(z,-1.))
 wet=g.rng(add(z,mul(.061,g.noise(pos,2,2))),.187,.061)
 uv=g.scale(pos,.34)
 albedo=g.tex(texfile('damp_beach_sand_diff_2k.jpg'),uv,'石英砂')
 albedo=g.v('MULTIPLY',albedo,(2.36,2.14,1.83))
 albedo=g.scale(albedo,g.rng(wet,0,1,1,.57))
 grain=g.noise(pos,208,2)
 albedo=g.scale(albedo,mad(grain,.6,.72))
 a=g.tex(focus,uvflow(g,pos,t,2),'短波折射 · 光子密度')
 b=g.tex(focal2,uvflow(g,pos,t,1),'风浪折射 · 光子密度')
 rays=g.m('POWER',g.mx(g.mul(a,g.mad(b,.41,.59)),.01),1.05)
 amount=mul(g.rng(d,.015,.42),g.rng(d,3.5,1.4))
 strength=g.val('焦散强度','p',{'p':'焦散强度'})
 albedo=g.scale(albedo,mad(mul(.77,mul(amount,strength)),g.sub(rays,1.),1.))
 # Propagation from sun to bed; the return leg is evaluated on the interface.
 beer=g.v('POWER',(2.71828,2.71828,2.71828),g.scale((-1.02,-.28,-.14),d))
 color=g.v('MULTIPLY',albedo,beer)
 norm=g.tex(texfile('damp_beach_sand_nor_gl_2k.jpg'),uv)
 norm=g.fn('ShaderNodeNormalMap',.42,norm)
 bump=g.fn('ShaderNodeBump',pins={'Height':grain,'Distance':.0014,'Strength':.38,'Normal':norm})
 bs=g.fn('ShaderNodeBsdfPrincipled',pins={'Base Color':color,'Normal':bump,'IOR':1.41,'Roughness':g.rng(wet,0,1,.87,.41),'Coat Weight':mul(wet,.21),'Coat Roughness':.22})
 connect(g.out.inputs[0],bs);g.layout()
 mat.diffuse_color=(.67,.47,.28,1)
 return mat
sx=np.r_[np.linspace(-70,-10,100,endpoint=False),np.linspace(-10,10,450,endpoint=False),np.linspace(10,70,101)]
sy=np.r_[np.linspace(-6,12,500,endpoint=False),np.linspace(12,72,134)]
x,y=np.meshgrid(sx,sy)
sand=grid(shore,'沙床    /    Intertidal sand',x,y,bed(x,y))
sand.data.materials.append(sandmat())
log('light and seabed')


# -- INTERFACE --
def sea_shader():
 mat,g=material('琉光    /    Seawater · Fresnel · Foam')
 add,mul,mad=g.add,g.mul,g.mad
 geo=g.node('ShaderNodeNewGeometry').outputs
 p=geo['Position'];eye=geo['Incoming'];x,y,z=g.sep(p)
 t=g.val('相位 • s',clock);u=g.val('风速 • m/s',wind)
 d=g.mx(g.sub(z,g.attr('bed_z')),0)
 shoreD=g.attr('shore_m')
 dist=g.fn('ShaderNodeCameraData',port='View Distance')
 deep=g.rng(d,.04,1.3)
 flow1=g.v('ADD',p,g.scale((.12,.39,0),t))
 flow2=g.v('ADD',p,g.scale((-.15,.23,0),t))
 # Two short, nonparallel systems of surface tension ripples.
 f1=g.noise(g.v('MULTIPLY',flow1,(.75,1.5,.16)),11,3,.51,.17)
 f2=g.noise(flow2,19,2,.48)
 cap=add(f1,mul(.73,f2))
 slope=mul(g.rng(u,0,14,.159,.66),g.rng(dist,8,72,1.,.14))
 normal=g.fn('ShaderNodeBump',pins={'Distance':.029,'Strength':slope,'Height':cap},label='毛细波')
 fres=g.fn('ShaderNodeFresnel',1.333,normal,label='水面 Fresnel 1.333')
 costh=g.mx(.015,g.v('DOT_PRODUCT',eye,normal))
 # Path length in the refracted direction cos(theta_t) under Snell.
 path=g.m('DIVIDE',d,g.m('SQRT',mad(mul(costh,costh),.563,.437)))
 K=g.v('POWER',(2.71828,)*3,g.scale((-1.15,-.355,-.235),path),label='RGB 透射 • 红光衰减')
 # Shallow bed is visible by true refraction, deep part tends to asymptotic radiance.
 transmit=g.fn('ShaderNodeBsdfRefraction',pins={'Color':K,'Roughness':.012,'IOR':1.333,'Normal':normal},label='折射至真实沙床')
 chroma=g.mix(g.rng(path,.08,1.15),(.024,.289,.211,1),(.004,.201,.182,1))
 chroma=g.mix(g.rng(path,1.28,6.8),chroma,(.003,.074,.121,1))
 chroma=g.mix(g.rng(dist,44,260),chroma,(.056,.193,.254,1))
 energy=g.sub(1,g.m('EXPONENT',mul(-1.35,path)))
 crest=mul(g.rng(z,.025,.41),g.rng(shoreD,1.,3.5))
 back=g.rng(g.v('DOT_PRODUCT',eye,tuple(-sun_dir)),.59,.985)
 sheen=mul(mul(crest,back),g.rng(costh,.85,.07))
 scatter=g.v('ADD',g.scale(chroma,energy),g.scale((.013,.432,.291),sheen))
 body=g.fn('ShaderNodeAddShader',transmit,g.fn('ShaderNodeMixShader',.52,g.fn('ShaderNodeEmission',scatter,.92,label='散射 · 逆光浪冠'),g.fn('ShaderNodeBsdfDiffuse',g.scale(scatter,.50),.8)))
 gloss=g.fn('ShaderNodeBsdfAnisotropic',pins={'Color':(1,.997,.976,1),'Roughness':g.rng(dist,7,95,.061,.148),'Normal':normal},label='天空和岸礁倒影')
 body=g.fn('ShaderNodeMixShader',mul(fres,g.rng(dist,14,85,1.,.50)),body,gloss)
 # Area-driven whitecaps, swash front and thin broken lace left by the backwash.
 bubbles=g.noise(g.v('ADD',p,g.scale((.042,.086,0),t)),4.7,5,.67,.24)
 pin=g.noise(flow2,42,2,.64)
 wisp=g.noise(g.v('MULTIPLY',flow1,(2.2,5.,1)),.73,4,.64,.55)
 jitter=add(mul(g.sub(bubbles,.5),.15),mul(g.sub(pin,.5),.034))
 front=g.rng(add(d,jitter),.063,.006)
 ring=g.rng(add(d,jitter),.032,.005)
 wash=mul(g.rng(shoreD,2.8,-.48),g.rng(add(d,jitter),.24,.04))
 threshold=add(add(mul(bubbles,.71),mul(pin,.35)),mul(wisp,.27))
 cells=g.fn('ShaderNodeTexVoronoi',pins={'Vector':g.v('ADD',flow2,g.scale(g.noise(flow1,5.2,3,port=1),.049)),'Scale':29.},opts={'feature':'DISTANCE_TO_EDGE'},label='泡孔')
 lace=mul(g.rng(cells,.112,.024),.15)
 veil=add(add(threshold,lace),add(mul(wash,.088),mul(front,.116)))
 surf=mul(g.rng(veil,.90,.995),g.rng(d,.38,.075))
 surf=g.mx(surf,mul(ring,.44))
 # Keep the area threshold separate from the foam's fine coverage mask.
 J=g.attr('foam')
 breaker=mul(g.rng(add(add(mul(J,.68),threshold),lace),1.02,1.27),g.rng(J,0,.48))
 rim=g.attr('reef_spray')
 churn=mul(g.rng(add(add(threshold,lace),mul(.40,rim)),.958,1.195),g.rng(rim,.03,.81))
 mask=g.mx(g.mx(surf,breaker),churn)
 airy=g.fn('ShaderNodeBump',pins={'Height':add(pin,bubbles),'Distance':.004,'Strength':.62,'Normal':normal})
 suds=g.fn('ShaderNodeBsdfPrincipled',pins={'Base Color':(.78,.865,.86,1),'Roughness':.36,'IOR':1.33,'Normal':airy,'Emission Color':(.6,.83,.88,1),'Emission Strength':.14})
 body=g.fn('ShaderNodeMixShader',mask,body,suds,label='逐渐消散的白沫')
 body=g.fn('ShaderNodeMixShader',g.rng(dist,65,640),body,g.fn('ShaderNodeEmission',(.32,.533,.659,1),1),label='远海雾化')
 shadow=g.fn('ShaderNodeLightPath',port='Is Shadow Ray')
 body=g.fn('ShaderNodeMixShader',shadow,body,g.fn('ShaderNodeBsdfTransparent'))
 connect(g.out.inputs[0],body);g.layout()
 mat.diffuse_color=(.015,.36,.41,1)
 return mat
ocean.data.materials.append(sea_shader())
log('sea shading')


# -- ROCK --
def reefmat(name):
 mat,g=material('海蚀岩    /    '+name)
 p=g.fn('ShaderNodeNewGeometry')
 z=g.sep(p)[2]
 tint=g.tex(texfile(name+'_diff_2k.jpg'),None,'海岸岩扫描 • Poly Haven')
 wet=g.rng(g.mad(g.noise(p,3.5),.20,z),.64,.11)
 tint=g.v('MULTIPLY',tint,(.49,.477,.465))
 tint=g.scale(tint,g.rng(wet,0,1,1.,.57))
 norm=g.tex(texfile(name+'_nor_gl_2k.jpg'),None)
 norm=g.fn('ShaderNodeNormalMap',1.04,norm)
 bump=g.fn('ShaderNodeBump',pins={'Normal':norm,'Distance':.008,'Strength':.32,'Height':g.noise(p,30,5,.62)})
 bs=g.fn('ShaderNodeBsdfPrincipled',pins={'Base Color':tint,'Normal':bump,'Roughness':g.rng(wet,0,1,.71,.235),'Coat Weight':g.mul(.21,wet),'Coat Roughness':.15})
 connect(g.out.inputs[0],bs);g.layout();mat.diffuse_color=(.15,.118,.084,1)
 return mat
def loadrock(n):
 # Use mesh + UV only. Rebuild the shader with the intertidal wet line.
 before=set(sc.objects)
 bpy.ops.import_scene.gltf(filepath=str(assets/(n+'.gltf')),import_pack_images=True)
 objs=[o for o in sc.objects if o not in before and o.type=='MESH']
 src=max(objs,key=lambda o:len(o.data.polygons))
 for c in list(src.users_collection):c.objects.unlink(src)
 shore.objects.link(src)
 src.data.materials.clear();src.data.materials.append(reefmat(n))
 return src
def place(src,name,loc,scale,ang,dup=True):
 if dup:o=obj(shore,name,src.data,loc)
 else:o=src;o.name=name;o.location=loc
 o.rotation_euler[2]=math.radians(ang);o.scale=scale
 return o
def assemble():
 a=loadrock('coast_rocks_05');b=loadrock('coast_land_rocks_03')
 place(a,'潮池 01   /   Tide pool',(-2.18,1.84,-.288),(.54,.53,.685),-2,False)
 place(b,'浪脚 02   /   Foreshore',(-5.25,6.3,-.71),(1.0,1.28,1.80),12,False)
 place(a,'岩柱 03   /   Stack',(-5.96,12.65,-1.16),(3.42,3.77,4.46),24)
 place(a,'岩柱 04   /   Steeple',(-2.84,14.34,-1.48),(2.70,2.83,5.72),122)
 place(b,'岬角 05   /   Breakwater',(-1.51,12.75,-1.17),(1.31,1.67,2.09),19)
 place(a,'礁岸 06   /   Sill',(-5.76,5.35,-.95),(2.34,1.98,2.18),67)
 place(b,'暗礁 07   /   Submerged',(.63,3.75,-1.36),(.87,.74,.56),147)
 place(b,'暗礁 08   /   Garden',(4.2,4.58,-1.89),(.76,.73,.48),75)
assemble()
def rock_contact():
 # Map intertidal vertices to the sea in world space, then broaden the surf.
 bpy.context.view_layer.update()
 contact=np.zeros((720,900),'f')
 for o in shore.objects:
  if not (' / ' in o.name and o.type=='MESH') or o==sand:continue
  co=np.empty(len(o.data.vertices)*3,'f')
  o.data.vertices.foreach_get('co',co)
  M=np.array(o.matrix_world);a=co.reshape(-1,3)@M[:3,:3].T+M[:3,3]
  a=a[np.abs(a[:,2])<.16]
  i,j=np.round((a[:,:2]+[16,5])*25).astype(int).T
  np.maximum.at(contact,(np.clip(j,0,719),np.clip(i,0,899)),np.exp(-np.abs(a[:,2])*4.2))
 for _ in range(12):
  contact=np.maximum.reduce([contact]+[np.roll(contact,i,axis=k)*.87 for k in (0,1) for i in (-1,1)])
 co=np.empty(len(ocean.data.vertices)*3,'f')
 ocean.data.vertices.foreach_get('co',co)
 i,j=np.round((co.reshape(-1,3)[:,:2]+[16,5])*25).astype(int).T
 a=contact[np.clip(j,0,719),np.clip(i,0,899)]
 if ocean.data.attributes.get('reef_spray'):ocean.data.attributes['reef_spray'].data.foreach_set('value',a)
 else:attr(ocean,'reef_spray',a)
 ocean.data.update()
rock_contact()

log('reef')
def finish():
 bpy.context.view_layer.update()
 for o in bpy.context.selected_objects:o.select_set(False)
 ctl.select_set(True);bpy.context.view_layer.objects.active=ctl
 for a in bpy.context.screen.areas:
  if a.type=='VIEW_3D':
   s=a.spaces.active;s.region_3d.view_perspective='CAMERA';s.region_3d.view_camera_zoom=12
   s.overlay.show_overlays=False;s.shading.type='SOLID';s.shading.color_type='MATERIAL'
   s.clip_end=4000;s.shading.show_cavity=True;s.shading.cavity_type='WORLD'
  if a.type=='PROPERTIES':
   try:a.spaces.active.context='OBJECT'
   except TypeError:pass
 sc.frame_set(1)
finish()


# -- FINES --
def horizon():
 # Two low, irregular headlands with distinct amounts of sea haze.
 for idx,(xc,yc,span,h,tint) in enumerate([(176,382,63,9.5,(.56,.765,.926,1)),(107,271,24,6.0,(.313,.486,.61,1))]):
  mt,g=material('远岬   /   Sea haze '+str(idx+1))
  v=g.fn('ShaderNodeNewGeometry')
  f=g.rng(g.sep(v)[2],0,h,1.21,.93)
  c=g.scale(tint[:3],g.mul(f,g.mad(g.noise(v,.58,4),.19,.91)))
  connect(g.out.inputs[0],g.fn('ShaderNodeEmission',c,1));g.layout()
  u,v=np.meshgrid(np.linspace(-1,1,201),np.linspace(-1,1,39))
  radius=np.maximum(0,1.-u**2-.96*v**2)
  irregular=.72+.15*np.sin(u*6+idx)+.13*np.sin(u*14+v*2)+.106*np.cos(28*u-3*v)
  for k in [39,61,93,144,241,415]:irregular=irregular+np.sin(u*k+v*k*.47+idx)*2.4/k+np.cos(v*k*.5-u*k*2)*2.12/k
  z=irregular*h*radius**.75-1.27
  r=grid(sky,'雾岬   /   Cape '+str(idx+1),xc+span*u,yc+span*.44*v,z);r.data.materials.append(mt)
def shingle():
 # Small dark pebbles on the damp tide line and sparse shells on dry sand.
 import bmesh
 random.seed(41)
 bm=bmesh.new()
 swatches=[(.061,.037,.022,1),(.205,.116,.062,1),(.39,.31,.215,1),(.71,.577,.426,1),(.09,.082,.071,1)]
 mats=[]
 for i,c in enumerate(swatches):
  m,g=material('细砾    /    '+str(i+1))
  bs=g.fn('ShaderNodeBsdfPrincipled',pins={'Base Color':c,'Roughness':.41})
  connect(g.out.inputs[0],bs);g.layout();m.diffuse_color=c;mats.append(m)
 for j in range(58):
  x0=random.uniform(-3.5,3.1);y0=random.uniform(-1.32,2.2)
  for i in range(random.randrange(2,9)):
   x=x0+random.gauss(0,.127);y=y0+random.gauss(0,.087)
   z=bed(x,y)
   if z<-.35:continue
   radius=random.uniform(.004,.020)*(2.1 if abs(z)<.12 else .86)
   a=random.random()*2*pi;factor=random.uniform(.5,.92);mx=random.randrange(len(mats))
   vs=bmesh.ops.create_icosphere(bm,subdivisions=2,radius=1)['verts']
   for vt in vs:
    X,Y,Z=vt.co*(radius*random.uniform(.865,1.105))
    vt.co=(x+X*cos(a)-Y*factor*sin(a),y+X*sin(a)+Y*factor*cos(a),z+Z*.44)
    for f in vt.link_faces:f.material_index=mx;f.smooth=True
 me=bpy.data.meshes.new('潮间碎石');bm.to_mesh(me);bm.free()
 pebbles=obj(shore,'细砾    /    Tidal shingle',me)
 for m in mats:pebbles.data.materials.append(m)
horizon();shingle()


# -- DELIVERY --
def package():
 sc.frame_set(16)
 sc.render.use_persistent_data=True
 sc.cycles.preview_samples=8
 sc.cycles.use_preview_denoising=True
 sc.cycles.preview_denoiser='AUTO'
 sc.sync_mode='FRAME_DROP'
 sc.render.use_sequencer=False
 sc.use_audio_scrub=False
 sc.use_audio=True
 audio=root/'renders'/'Surf.wav'
 if audio.is_file() and not len(sc.sequence_editor_create().strips):
  s=sc.sequence_editor.strips.new_sound('潮声  •  Surf  /  48 kHz',str(audio),1,1)
  s.volume=.69;s.sound.pack();s.sound.filepath='//renders/Surf.wav'
 guide=bpy.data.texts.new('00  ·  琉光湾使用说明')
 guide.write((root/'src/blender/Blender.md').read_text(encoding='utf-8-sig'))
 guide.use_fake_user=True;guide.cursor_set(0)
 for area in bpy.context.screen.areas:
  if area.type=='VIEW_3D':
   space=area.spaces.active
   space.region_3d.view_camera_zoom=22
   space.camera=sc.camera
   space.shading.show_cavity=False
   space.region_3d.view_distance=8
   space.region_3d.view_location=Vector((0,3,.5))
   space.region_3d.view_perspective='CAMERA'
   space.region_3d.view_camera_offset=(0.,0.)
 for ws in bpy.data.screens:
  for a in ws.areas:
   if a.type=='TEXT_EDITOR' and not a.spaces.active.text:
    a.spaces.active.text=guide
    a.spaces.active.show_word_wrap=True
 sc.frame_set(16)
package()
if bpy.app.background:
 target=root/'Lucent_Bay_rebuilt.blend'
 if not target.exists():bpy.ops.wm.save_as_mainfile(filepath=str(target),relative_remap=False)

