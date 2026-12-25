from pathlib import Path
import numpy as np, bpy, struct,json
root=Path(bpy.data.filepath).parent/'src'/'runtime'
root.mkdir(exist_ok=True,parents=True)
sc=bpy.context.scene
for i,n in enumerate(['01   Swell','02   Sea','03   Ripple','Caustic • 01','Caustic • 02']):
 im=next(im for im in bpy.data.images if im.name.startswith(n) and im.users>0)
 F=np.empty(512*512*4,'f');im.pixels.foreach_get(F);F.astype('<f2').tofile(root/f'band{i}.raw')
objects=[o for o in sc.objects if o.type=='MESH']
out=[]
seen={}
for o in objects:
 if o.name.startswith(('潮面','沙床')):continue
 if o.data not in seen:
  name='mesh'+str(len(seen))
  seen[o.data]=name
  temp=bpy.data.objects.new('temporary LOD export',o.data)
  sc.collection.objects.link(temp)
  try:
   if len(o.data.polygons)>100000:
    mod=temp.modifiers.new('Runtime','DECIMATE');mod.ratio=68000/len(o.data.polygons);mod.use_collapse_triangulate=True
   dg=bpy.context.evaluated_depsgraph_get();mesh=temp.evaluated_get(dg).data
   mesh.calc_loop_triangles()
   def read(a,k,size,dtype='f'):
    b=np.empty(len(a)*size,dtype);a.foreach_get(k,b)
    return b.reshape(-1,size)
   pos=read(mesh.vertices,'co',3)
   normal=read(mesh.vertices,'normal',3)
   idx=read(mesh.loops,'vertex_index',1,'i').ravel()
   uv=read(mesh.uv_layers.active.data,'uv',2) if mesh.uv_layers.active else np.zeros((len(idx),2),'f')
   tris=read(mesh.loop_triangles,'loops',3,'i')
   # Weld corners only when UVs agree.
   vert=np.hstack([pos[idx],normal[idx],uv])
   V,ix=np.unique(vert,axis=0,return_inverse=True)
   I=ix.ravel()[tris]
   with open(root/(name+'.raw'),'wb') as f:
    f.write(struct.pack('<ii',len(V),I.size));V.astype('<f4').tofile(f);I.astype('<i4').tofile(f)
  finally:bpy.data.objects.remove(temp,do_unlink=True)
 out.append(dict(name=o.name,mesh=seen[o.data],pos=list(o.location),ang=o.rotation_euler.z,scale=list(o.scale)))
(root/'world.json').write_text(json.dumps({'objects':out},ensure_ascii=False),encoding='utf8')
result=dict(meshes=len(seen),objects=len(out),sizes=[(p.name,p.stat().st_size) for p in root.glob('*.raw')])

