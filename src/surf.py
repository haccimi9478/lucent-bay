"""Synthesize stereo surf with a shared tide clock, without sampled sounds."""
from pathlib import Path
import numpy as np
from scipy.signal import butter,sosfilt
from scipy.io.wavfile import write
root=Path(__file__).resolve().parents[1]
rate=48000
T=10
t=np.arange(T*rate)/rate
rng=np.random.default_rng(46156)
def band(lo,hi,order=2):
 s=butter(order,[lo,hi],'bandpass',fs=rate,output='sos')
 a=sosfilt(s,rng.normal(0,1,t.size+rate//2))[rate//2:]
 return a/a.std()
def mod(hz,depth):
 a=rng.normal(0.,1,int(hz*T)+8)
 return np.maximum(.001,1+depth*np.interp(t,np.arange(-2,len(a)-2)/hz,a))
def pulse(t0,rise,fall):
 x=t-t0
 return np.exp(-np.abs(x/np.where(x<0,rise,fall))**1.78)
U=np.interp(t*24+1,[1,46,78,109,166,211,240],[1,1,.36,.36,1.81,1.81,1])
clock=np.cumsum(.66+.047*7.2*U)/rate
wind=.29+.65*U
swell=0.5+.5*np.sin(clock*1.86+.43)
surf=.08+.85*swell**1.65
depth=band(46,117)*(.13+.10*surf)*wind*mod(1.8,.085)
wash=.25+.51*surf
crash=[]
for target,weight in [(.08,.52),(.53,.66),(1.09,.27),(2.17,.28),(3.42,.62),(3.98,.74),(5.41,.39),(6.02,.35),(6.86,1),(7.30,.76),(7.57,.71),(8.56,.46),(9.52,.33)]:
 onset=np.interp(target,clock,t)
 crash.append((onset,weight,rng.uniform(-.64,.65)))
def layer(side):
 # Wind veils and the hollow impact of individual waves.
 s=depth+.16*band(82,282)*mod(2.8,.09)*wind
 s+=.074*band(260,830)*mod(4,.16)*wind
 s+=.031*band(550,2100)*mod(7,.09)*wind
 s+=.05*band(1250,7150)*mod(12,.12)*wind*wash
 foam=np.zeros_like(t)
 for onset,level,pan in crash:
  a=level*(1+side*pan)*wind**.83
  t0=onset+side*pan*.056
  s+=.158*band(91,380)*mod(9,.17)*a*pulse(t0,.118,.36)
  s+=.118*band(320,1170)*mod(19,.22)*a*pulse(t0+.056,.146,.52)
  s+=.074*band(940,4380)*mod(32,.15)*a*pulse(t0+.116,.169,.67)
  foam+=a*pulse(t0+.37,.34,.85)
 s+=.037*band(3010,10340)*mod(15,.15)*foam
 # Retreating rivulets and short bubble resonances in the shingle.
 s+=.043*band(630,1800)*mod(8,.21)*(.21+np.roll(surf,rate))*wind
 for _ in range(5400):
  k=rng.integers(0,len(t)-4000)
  if rng.random()>.13+foam[k]*.55:continue
  f=np.exp(rng.uniform(np.log(530),np.log(6100)))
  life=rng.uniform(4,13)/f
  u=np.arange(min(3500,int(rate*life*5.2)))/rate
  envelope=(1-np.exp(-u*8/life))*np.exp(-u/life)
  a=rng.uniform(.009,.089)*(1+foam[k])*.69
  s[k:k+len(u)]+=a*np.sin(2*np.pi*f*u*(1+u*.049/life))*envelope
 return s
st=np.stack((layer(-1),layer(1)),axis=-1)
st=np.tanh(st*.52)
st*=np.minimum(np.minimum(1,t/.18),np.maximum(0,(T-t)/.48))[:,None]
st*=.84/np.max(np.abs(st))
write(root/'renders'/'Surf.wav',rate,(st*32767).astype(np.int16))
print('48 kHz stereo • RMS dBFS',20*np.log10((st**2).mean()**.5))

