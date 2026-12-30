// A toroidal sheet of merging bubbles baked once on the GPU. Mipmaps integrate
// the fine foam when seen from a low glancing angle, without per-pixel cell searches.
export const bakeFoam=`
varying vec2 vUv;
vec2 salt(vec2 p){
 vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
 v+=dot(v,v.yzx+33.33);
 return fract((v.xx+v.yz)*v.zy);
}
float noiseTile(vec2 p,float n){
 vec2 a=floor(p*n),b=fract(p*n);b=b*b*(3.-2.*b);
 return mix(mix(salt(mod(a,n)).x,salt(mod(a+vec2(1,0),n)).x,b.x),
            mix(salt(mod(a+vec2(0,1),n)).x,salt(mod(a+vec2(1,1),n)).x,b.x),b.y);
}
// Nearest surface, runner-up and a variable radius. Round the Plateau borders
// where neighboring cells meet, leaving a mix of open holes and tiny air pockets.
float borders(vec2 uv,float n){
 vec2 k=floor(uv*n),f=fract(uv*n);
 float first=3.,second=3.,radius=0.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
  vec2 off=vec2(float(i),float(j));
  vec2 r=salt(mod(k+off,n));
  float size=fract(7.27*r.x+3.87*r.y);
  vec2 q=off+.088+.824*r-f;
  float d=length(q)-.16*size;
  if(d<first){second=first;first=d;radius=size;}
  else second=min(second,d);
 }
 float gap=second-first;
 float seam=1.-smoothstep(.006,.143,gap);
 float arc=smoothstep(.24,.53,first+.045*radius);
 return clamp(max(seam*.85,arc)+.24*seam*arc,0.,1.);
}
void main(){
 vec2 p=vUv;
 float a=noiseTile(p,6.),b=noiseTile(p,14.),c=noiseTile(p,33.),d=noiseTile(p,81.);
 vec2 wobble=vec2(b-.5,noiseTile(p+.312,13.)-.5)*.035+
             vec2(c-.5,noiseTile(p+.497,34.)-.5)*.009;
 float mottling=a*.42+b*.29+c*.19+d*.1;
 float big=borders(p+wobble,23.);
 float small=borders(p+wobble*.48+.002*vec2(d,c),69.);
 float fleck=noiseTile(p,179.)*.44+noiseTile(p,323.)*.32+noiseTile(p,517.)*.24;
 gl_FragColor=vec4(big,small,mottling,fleck);
}`;

// Both sides of the wet/dry contact use the same world-space bubble pattern.
// Positive height change moves the material up the beach. Falling water pulls it back.
export const foamLibrary=`
uniform sampler2D foamSheet;
uniform float foamDensity;
vec4 bubbles(vec2 p,float height,float shallow,float reef,float footprint){
 const vec2 N=vec2(.575,.818);
 const mat2 R=mat2(.818,-.575,.575,.818);
 float lod=clamp(log2(max(.001,footprint)*foamDensity)-.31,0.,9.);
 // Keep secular drift common to every depth so a long-running scene never stretches the UVs.
 vec2 q=p+vec2(.057,.079)*t;
 // Bound the material drift. A height offset proportional to the wave height folds
 // the mapping at the foot of a steep swell.
 q+=N*shallow*(.047*sin(t*2.36+dot(p,vec2(1.27,-.72)))+.026*tanh(4.*height));
 q+=reef*.039*vec2(sin(4.2*p.y+t*2.08),cos(5.2*p.x-t*1.7));
 vec4 breakup=textureLod(foamSheet,R*q*.173+vec2(.018,-.024)*t,lod);
 vec2 bend=(breakup.ba-.5)*vec2(.152,.027)+.024*sin(q.yx*6.2+t*1.5);
 vec2 uv=R*(q+bend)*.483;
 uv.y*=1.1;
 vec4 raft=textureLod(foamSheet,uv,lod);
 vec4 fine=textureLod(foamSheet,mat2(.6,.8,-.8,.6)*uv*1.69+vec2(.074*t,-.045*t),lod+.68);
 float net=max(raft.r*(.59+.65*fine.b),fine.r*.71);
 float beads=max(raft.g,fine.g*.79);
 float mask=raft.b*.40+fine.b*.24+breakup.b*.36;
 return vec4(net,beads,mask,raft.a);
}
// Use the water's material coordinates, and change projection on steep faces.
// A vertical wall must have just as much detail up its side as across its top.
vec4 faceBubbles(vec3 p,vec2 rest,vec3 N,float bank,float rock,float pixel){
 vec3 w=N*N;w*=w;
 w/=max(.0001,w.x+w.y+w.z);
 vec2 top=mix(p.xz,rest,.68);
 vec4 f=bubbles(top,p.y,bank,rock,pixel);
 if(w.y>.983)return f;
 vec4 detail=vec4(0.);
 if(w.z>.002)detail+=w.z*bubbles(vec2(top.x,p.y+.08*t),0.,0.,rock,pixel);
 if(w.x>.002)detail+=w.x*bubbles(vec2(-top.y,p.y+.08*t),0.,0.,rock,pixel);
 return w.y*f+detail;
}
float seaLace(vec4 f,float amount){
 // Thick streaks carry fine bubbles, thin areas pull apart into isolated curved filaments.
 float holes=.486*f.r+.332*f.g+.182*f.a;
 float cloud=(f.b-.49)*1.86+(f.a-.5)*.51;
 float walls=smoothstep(.639,.91,holes+amount*.237+cloud*.40);
 float milk=smoothstep(.794,1.20,amount+cloud*1.07+holes*.16);
 float pinholes=smoothstep(.46,.81,f.g*.62+f.a*.38+cloud*.27);
 return clamp(max(walls*.94,milk*(.34+.49*pinholes+.16*f.r))*smoothstep(.035,.42,amount),0.,1.);
}
vec3 bubbleLight(vec4 f,float vis,float access){
 vec3 shade=mix(vec3(.165,.212,.265),vec3(.328,.398,.48),access);
 vec3 white=shade+vis*sunColor*(1.24+.18*(1.-dusk));
 return white*(.33+.49*f.g+.55*f.a+.25*f.b);
}
`;

