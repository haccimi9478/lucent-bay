import bpy,sys,os,time
from pathlib import Path
root=Path(__file__).resolve().parents[1]
sc=bpy.context.scene
c=bpy.context.preferences.addons['cycles'].preferences
try:
 c.compute_device_type='OPTIX'
 c.refresh_devices()
 for d in c.devices:d.use=(d.type=='OPTIX')
 if any(d.use for d in c.devices):sc.cycles.device='GPU'
 else:sc.cycles.device='CPU'
 print('rendering with',[(d.name,d.type,d.use) for d in c.devices])
except Exception as e: print(e);sc.cycles.device='CPU'
sc.render.use_persistent_data=True
sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGB';sc.render.image_settings.compression=15
sc.cycles.denoiser='OPTIX'
sc.cycles.use_adaptive_sampling=True
sc.cycles.adaptive_threshold=.035
for item in sys.argv[sys.argv.index('--')+1:]:
 name,frame,camera,width,samples=item.split(',')
 sc.camera=next(c for c in sc.objects if c.type=='CAMERA' and c.name.startswith('0'+camera+' '))
 sc.render.resolution_x=int(width);sc.render.resolution_y=int(width)*9//16;sc.render.resolution_percentage=100
 sc.cycles.samples=int(samples)
 if int(samples)>16:
  sc.cycles.denoiser='OPENIMAGEDENOISE';sc.cycles.adaptive_threshold=.014
 if '-' in frame:
  start,stop=map(int,frame.split('-'))
 else:start=stop=int(frame)
 for f in range(start,stop+1):
  t=time.time()
  sc.frame_set(f)
  path=root/((name+str(f).zfill(4) if start!=stop else name)+'.png')
  sc.render.filepath=str(path)
  bpy.ops.render.render(write_still=True)
  print('FINISHED',path,round(time.time()-t,3),flush=True)
