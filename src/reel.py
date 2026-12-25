import bpy,os,sys
from pathlib import Path
root=Path(__file__).resolve().parents[1]
exec((root/'src/render.py').read_text(encoding='utf-8-sig').split('for item in sys.argv')[0])
d,a,b,w,s,step=sys.argv[sys.argv.index('--')+1:]
sc.render.filepath=str(root/'work'/d/'f_')
sc.render.use_compositing=False
sc.render.resolution_x=int(w);sc.render.resolution_y=int(w)*9//16
sc.render.image_settings.compression=8
sc.render.resolution_percentage=100
sc.cycles.samples=int(s)
sc.cycles.use_adaptive_sampling=False
sc.cycles.max_bounces=3;sc.cycles.diffuse_bounces=1
sc.cycles.glossy_bounces=2;sc.cycles.transmission_bounces=2
sc.cycles.use_animated_seed=False
sc.frame_start=int(a);sc.frame_end=int(b);sc.frame_step=int(step)
bpy.ops.render.render(animation=True)
