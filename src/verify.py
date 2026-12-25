import bpy
sc=bpy.context.scene
ns=dict(sc=sc,ocean=next(o for o in sc.objects if o.name.startswith("潮面")))
import numpy as np
o=ns['ocean']
result={}
for fr in (1,83,178):
 ns['sc'].frame_set(fr)
 dg=bpy.context.evaluated_depsgraph_get();ev=o.evaluated_get(dg)
 m=ev.modifiers[0]
 r=dict(n=len(ev.data.vertices),wind=m.properties.inputs.Socket_2.value,t=m.properties.inputs.Socket_1.value,warnings=[str(w) for w in m.node_warnings])
 data=ev.data
 a=np.empty(len(data.vertices)*3,'f');data.vertices.foreach_get('co',a)
 r.update(height=a[2::3].std().item())
 for k in ['area_ratio','foam']:
  if k in data.attributes:
   a=np.empty(len(data.attributes[k].data),'f');data.attributes[k].data.foreach_get('value',a);r[k]=[float(a.min()),float(a.mean()),float(a.max()),float((a<.85).mean())]
 result[str(fr)]=r
ns['sc'].frame_set(1)
result['simple']=[(o.name,[(v.driver.is_simple_expression,v.driver.is_valid) for v in o.animation_data.drivers]) for o in [ns['ocean'],ns['ocean'].active_material.node_tree,next(o for o in sc.objects if o.name.startswith('沙床')).active_material.node_tree]]
result['images']=[(im.name,bool(im.packed_file)) for im in bpy.data.images]
print(result)


assert all(v and enabled for name,flags in result['simple'] for v,enabled in flags)
assert all(packed for name,packed in result['images'] if name not in ('Render Result','Viewer Node'))
assert sc.sequence_editor.strips[0].sound.packed_file.size>0
assert result['178']['foam'][1]>result['1']['foam'][1]>result['83']['foam'][1]
assert result['178']['height']>result['1']['height']>result['83']['height']
controller=next(obj for obj in sc.objects if obj.name.startswith('00 '))
controller['变风演示']=0.
sc.frame_set(75)
for speed in (2.6,7.2,13.):
 controller['风速 m_s']=speed
 controller.update_tag()
 bpy.context.view_layer.update()
 ev=o.evaluated_get(bpy.context.evaluated_depsgraph_get())
 arr=np.empty(len(ev.data.vertices)*3,'f')
 ev.data.vertices.foreach_get('co',arr)
 value=ev.modifiers[0].properties.inputs.Socket_2.value
 print('WIND control',speed,'evaluated',value,'std',arr[2::3].std())
 assert abs(speed-value)<.0001
print('PASS • packed assets, phase drivers, foam & constant wind')

