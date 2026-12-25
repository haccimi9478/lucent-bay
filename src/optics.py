"""Resample Blender reef geometry into a metric distance volume. Generate periodic cloud densities."""
from pathlib import Path
import json
import numpy as np
from scipy.ndimage import distance_transform_edt, map_coordinates
from scipy.spatial import cKDTree
root=Path(__file__).resolve().parent/'runtime'

def rocks():
    unit=.09375
    origin=np.array([-13.,-3.,-3.])
    shape=(96,256,256)
    mask=np.ones(shape,bool)
    pts=[]
    for obj in json.loads((root/'world.json').read_text('utf8'))['objects']:
        if obj['mesh'] not in ('mesh0','mesh1'):continue
        with open(root/(obj['mesh']+'.raw'),'rb') as f:
            n,m=np.fromfile(f,'<i4',count=2)
            v=np.fromfile(f,'<f4',count=8*n).reshape(-1,8)[:,:3]*obj['scale']
            idx=np.fromfile(f,'<u4',count=m).reshape(-1,3)
        s,c=np.sin(obj['ang']),np.cos(obj['ang'])
        tri=v@np.array([[c,s,0.],[-s,c,0.],[0,0,1.]])+obj['pos']
        a,b,d=np.split(tri[idx].transpose(1,0,2),3)
        a=a[0];ab=b[0]-a;ad=d[0]-a
        divisions=np.ceil(np.maximum.reduce([np.linalg.norm(side,axis=1) for side in [ab,ad,ab-ad]])/.037).astype(int)
        for r in [1,2,4,8,16,32,64,128]:
            use=(divisions>r//2)&(divisions<=r)
            if not np.any(use): continue
            originT,xT,yT=a[use],ab[use],ad[use]
            for j in range(r):
                for k in range(r-j):
                    pts.append(originT+xT*((j+.27)/r)+yT*((k+.27)/r))
    cloud=(np.concatenate(pts)-origin)/unit-.5
    coords=np.rint(cloud).astype(np.int32)
    x,z,y=coords.T
    ok=(x>=0)&(x<256)&(z>=0)&(z<256)&(y>=0)&(y<96)
    mask[y[ok],z[ok],x[ok]]=False
    dist=distance_transform_edt(mask)
    close=np.where(dist<3.)
    tree=cKDTree(cloud)
    dist[close]=tree.query(np.column_stack(close[::-1]),workers=6)[0]
    print('Surface samples',len(cloud),'volume',dist.shape,flush=True)
    # One texel step in distance is 2 cm. Beyond 5.1 m the marcher takes smaller conservative steps.
    np.rint(np.minimum(255,dist*unit/.02)).astype('u1').tofile(root/'reefDistance.raw')

def vapor():
    n=128
    rng=np.random.default_rng(58034)
    v=np.zeros([n]*3,np.float32)
    grid=np.indices(v.shape,dtype=np.float32)/n
    for count,weight in [(5,.56),(10,.275),(20,.144),(40,.082),(80,.048)]:
        layer=rng.normal(size=(count,)*3).astype('f')
        v+=weight*map_coordinates(layer,grid*count,order=3,mode='grid-wrap')
    v=.5+(v-v.mean())*(.184/v.std())
    np.rint(np.clip(v,0,1)*255).astype('u1').tofile(root/'vapor.raw')
    print('Vapour field',v.shape,flush=True)

if __name__=='__main__':
    vapor()
    rocks()

