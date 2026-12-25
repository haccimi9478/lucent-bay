"""In Blender, project each original high resolution reef mesh onto a common world-space height grid."""
import bpy, math, numpy as np
from mathutils.bvhtree import BVHTree
from mathutils import Vector
from pathlib import Path
root=Path(bpy.data.filepath).parent
n=1024
Z=np.full((n,n),-9.,'f')
dg=bpy.context.evaluated_depsgraph_get()
out=[]
for o in bpy.context.scene.objects:
 if o.type!='MESH' or not o.name.startswith(('潮池','浪脚','岩柱','岬角','礁岸','暗礁')):continue
 mat=o.matrix_world
 inv=mat.inverted()
 tree=BVHTree.FromObject(o,dg)
 bounds=np.array([mat@Vector(v) for v in o.bound_box])
 i,j=np.maximum(0,np.floor((bounds.min(0)[:2]+[19,14])*n/38).astype(int))
 w,h=np.minimum(n,np.ceil((bounds.max(0)[:2]+[19,14])*n/38).astype(int))
 ray=inv.to_3x3()@Vector((0.,0.,-1.)); ray.normalize()
 for y in range(j,h):
  for x in range(i,w):
   o0=inv@Vector(((x+.5)*38/n-19,(y+.5)*38/n-14,11.))
   p=tree.ray_cast(o0,ray)[0]
   if p is not None:Z[y,x]=max(Z[y,x],(mat@p).z)
 out.append(o.name)
 del tree
np.save(root/'work/reef.npy',Z)
result=dict(rocks=len(out),hits=int((Z>-9.).sum()),height=float(Z.max()))
