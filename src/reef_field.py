"""Map Blender's projected rocks to relief, distance to the tide line, ambient accessibility, shelter."""
import numpy as np
from pathlib import Path
from scipy.ndimage import gaussian_filter, distance_transform_edt,shift
root=Path(__file__).resolve().parents[1]
h=np.load(root/'work'/'reef.npy')
n=len(h);m=38/n
z,x=np.mgrid[:n,:n].astype('f')
x=(x+.5)*m-19;z=(z+.5)*m-14
d=(z+.72*x-.095-.32*np.sin(1.33*x+.2)-.095*np.sin(x*3.75+.15)-.035*np.sin(x*7.4+z*1.7))/1.23
bed=-d*(.122+.065*np.clip(d/8,0,1))+(np.sin(1.74*x+.3*z)*.027+.015*np.cos(2*z+x*.8)+np.sin(x*4+z*2.4)*.009)*np.clip(abs(d),0,1)+.002*np.sin(x*15+z*3.1)*np.sin(z*10)
exposed=h>np.maximum(-.035,bed+.012)
delta=distance_transform_edt(~exposed)-distance_transform_edt(exposed)
rim=gaussian_filter(delta.astype('f'),1.15)*m
# A horizon integral over a tide-height receiver. Tall dry rocks transition to local texture occlusion.
surface=np.maximum(h,bed)
sky=np.zeros_like(h)
blocked=np.zeros_like(h)
for a in np.arange(16)*np.pi/8:
 horizon=np.zeros_like(h)
 for r in (2,5,12,28,64,136):
  dh=shift(surface,(-round(np.cos(a)*r),-round(np.sin(a)*r)),order=0,cval=-9)-np.maximum(bed,0)
  horizon=np.maximum(horizon,dh/(m*r))
 sky+=1/np.sqrt(1+horizon*horizon)/16
 if np.cos(a-.39)>.5:blocked+=(horizon>.11)
shelter=gaussian_filter(np.minimum(1,blocked/5.4),6.5)
pack=np.stack([np.clip((h+2.)/3,0,1),.5+.32*rim,gaussian_filter(sky,1.3),shelter],-1)
np.round(np.clip(pack,0,1)*255).astype('u1').tofile(root/'src/runtime'/'reef.raw')
print('Reef mask',n,exposed.sum(),sky.min(),sky.max())

