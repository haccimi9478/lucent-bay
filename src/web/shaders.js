import {buildWhitewater,raisedVertex,raisedFragment,plumeVertex} from './whitewater.js';
import {foamLibrary} from './foam.js';
import {rays} from './optics.js';
import {dome} from './atmosphere.js';
export const flat = `varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const common=`
uniform sampler2D band0,band1,band2,caus0,caus1,field,shade;
uniform float submerged,t,dt,wind,shoreWidth,threshold,gain,atlasSize;
uniform vec3 amps;
uniform vec4 rings[6];
uniform mat4 sunMatrix;
${dome}
float hash(vec2 p) {
 vec3 v=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 v+=dot(v,v.yzx+33.33);
 return fract((v.x+v.y)*v.z);
}
float noise(vec2 p) {
 vec2 a=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);
}
float fb(vec2 p){return noise(p)*.54+noise(p*2.17)*.27+noise(p*4.3)*.12+noise(p*9.13)*.07;}
float shore(vec2 p) {
 return (p.y+.72*p.x-.095-.32*sin(1.33*p.x+.2)-.095*sin(p.x*3.75+.15)-.035*sin(p.x*7.4+p.y*1.7))/1.23;
}
vec2 flow(vec2 p,float a,float s,float L){return (p+vec2(sin(a),cos(a))*t*s)/L;}
uniform sampler2D reefMap,tide,caustic;
uniform float focusSize,init;
vec2 fieldUV(vec2 p){return (p-vec2(0.,5.))/38.+.5;}
float insideField(vec2 p){vec2 k=abs(p-vec2(0.,5.));return 1.-smoothstep(15.5,18.7,max(k.x,k.y));}
vec4 rocks(vec2 p){return mix(vec4(0,1,1,0),textureLod(reefMap,fieldUV(p),0.),insideField(p));}
float bottom(vec2 p){
 float d=shore(p);
 return -d*(.122+.065*clamp(d/8.,0.,1.))+(sin(1.74*p.x+.3*p.y)*.027+.015*cos(2.*p.y+p.x*.8)+sin(p.x*4.+p.y*2.4)*.009)*min(1.,abs(d))+.002*sin(p.x*15.+p.y*3.1)*sin(p.y*10.);
}
vec3 ocean(vec2 p){
 float d=shore(p), u=min(2.48,wind/7.2);
 vec4 reef=rocks(p);
 float windward=1.-.40*reef.w;
 // Shorter waves travel across the swell. Rotate orbital displacements back to the world frame.
 mat2 turn=mat2(.800,.60,-.60,.800);
 vec3 a=textureLod(band0,flow(p,.39,1.83,48.),0.).rgb;
 vec3 b=textureLod(band1,flow(p,.58,1.17,13.),0.).rgb;
 vec3 c=textureLod(band2,flow(p,.19,.60,3.6),0.).rgb;
 vec3 across=textureLod(band1,flow(turn*p,.44,1.39,17.),0.).rgb;
 across.xy=transpose(turn)*across.xy;
 vec3 v=a*(.62*u+.37)*amps.x+(b*.84+across*.43)*(.85*u+.056)*amps.y+c*min(1.54,.95*u)*amps.z;
 v*=mix(.012,1.,smoothstep(-.09,shoreWidth,d))*windward;
 // Shoaling and run-up. A slow secondary train changes the footprint of consecutive swashes.
 float along=.824*p.x-.566*p.y;
 float packet=.72+.16*sin(.69*t-.68*along)+.12*cos(t*.84+.94*along);
 float phi=t*1.75+max(-.1,d)*1.62-.27*p.x+.21*sin(1.31*along)+.56*sin(.42*t-.45*along);
 float ridge=sin(phi),front=1.-smoothstep(1.18,4.2,d);
 float amp=(.057*u+.054)*(.25+.75*amps.x)*packet;
 float bore=ridge+.41*ridge*ridge+.09*sin(2.*phi);
 float lift=front*amp*bore;
 lift+=(1.-smoothstep(-.1,1.75,d))*.018*sin(3.1*t-.58*along+sin(along*.73))*(.4+.6*u);
 // Short ripples run up over the thin sheet, then meet the returning wash.
 if(d<1.8){
  float fold=7.12*d+5.69*t+.53*sin(2.93*along+1.1*t)+.32*cos(4.8*along-t);
  float wrinkle=sin(fold)+.36*sin(1.85*fold-4.2*along);
  lift+=(1.-smoothstep(.26,1.8,d))*wrinkle*(.003+.0055*u)*(.25+.75*amps.y)*(.77+.23*ridge);
 }
 // Accelerated shoreward face of the breaker, smooth transition through the waterline.
 // Limit only horizontal compression as swell steepness increases. Preserve
 // vertical wave energy while keeping the crest from folding through itself.
 float loading=smoothstep(1.15,4.0,u*(.78*amps.x+.22*amps.y));
 v.xy*=1.-.40*loading;
 v.xy+=vec2(.53,.84)*cos(phi)*(1.-smoothstep(1.9,3.95,d))*amp*mix(1.72,1.05,loading);
 v.z+=lift;
 float foot=1.-smoothstep(.015,.70,abs(reef.g-.5)*3.125);
 float surge=sin((reef.g-.5)*13.-t*3.8+along*1.2);
 v.z+=foot*(.022+.032*u)*surge;
 v.z=max(v.z,-max(0.,d)*.062-.165*(1.-smoothstep(.038,.68,d)));
 return v;
}

vec3 haze(vec3 rgb,float r){return mix(rgb,mix(vec3(.82,.827,.836),vec3(.98,.537,.274),dusk),1.-exp(-.0018*max(r-7.,0.)));}
float shadow(vec3 p) {
 vec3 uv=(sunMatrix*vec4(p,1.)).xyz*.5+.5;
 if(any(greaterThan(abs(uv.xy-.5),vec2(.495))))return 1.;
 float a=0.;
 for(int i=0;i<5;i++){
  vec2 o=vec2(i==1||i==3?-.00058:i==2||i==4?.00058:0.,
              i==1||i==2?-.00058:i==3||i==4?.00058:0.);
  float z=textureLod(shade,uv.xy+o,0.).x;
  a+=smoothstep(-.00178,.00016,z-uv.z+.00036);
 }
 return a*.2;
}
`.replaceAll('texture2DLodEXT','textureLod');
export const spectrum=common+`
uniform sampler2D last;
varying vec2 vUv;
void main(){
 vec2 p=(vUv-.5)*38.+vec2(0,5);
 vec3 v=ocean(p);
 for(int i=0;i<6;i++){
  vec4 ring=rings[i];float age=ring.z;
  if(age<2.8&&age>0.){
   float r=length(p-ring.xy), x=r-age*1.38;
   v.z+=ring.w*.051*exp(-1.52*age)*cos(x*32.)*exp(-x*x*17.)*smoothstep(.0,.08,age);
  }
 }
 vec3 s=vec3(p+v.xy,v.z);
 // Local deformed surface area per metre squared, computed in the tangent plane of the parameter grid.
 float ratio=length(cross(dFdx(s),dFdy(s)))*pow(atlasSize/38.,2.);
 float spray=clamp((threshold-ratio)/.27,0.,1.);
 vec2 drift=vec2(.052,.156)+vec2(sin(p.y*1.3+t*.37),cos(p.x*2.1-t*.48))*.058;
 float memory=texture2D(last,vUv+drift*dt/38.).a;
 gl_FragColor=vec4(v,max(spray,memory*exp(-dt/.82)));
}`;
export const skVert=`varying vec3 ray;void main(){ray=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}`;
export const skFrag=common+`varying vec3 ray;void main(){gl_FragColor=vec4(visibleSky(normalize(ray)),1.);}`;
export const solidVert=`
varying vec3 wp,wn;
varying vec2 st;
void main(){vec4 p=modelMatrix*vec4(position,1.);wp=p.xyz;wn=normalize(vec3(vec4(normalMatrix*normal,0.)*viewMatrix));st=uv;gl_Position=projectionMatrix*viewMatrix*p;}
`;
export const solidFrag=common+foamLibrary+`
uniform sampler2D albedo,nor,aeration;
uniform float kind,mirror,overhead;
uniform vec3 shoals[7];
varying vec3 wp,wn;
varying vec2 st;
vec3 bump(vec3 n,vec2 coord,vec3 tex){
 vec3 p1=dFdx(wp),p2=dFdy(wp);vec2 t1=dFdx(coord),t2=dFdy(coord);
 vec3 a=cross(p2,n),b=cross(n,p1);vec3 T=a*t1.x+b*t2.x, B=a*t1.y+b*t2.y;
 return normalize(n*tex.z+(T*tex.x+B*tex.y)*inversesqrt(max(1.e-16,max(dot(T,T),dot(B,B)))));
}
void main(){
 if(mirror>.5&&wp.y<-.02)discard;
 vec3 view=normalize(cameraPosition-wp);
 float dist=length(wp-cameraPosition);
 if(kind>2.5){gl_FragColor=vec4(mix(mix(vec3(.285,.422,.523),vec3(.56,.695,.793),smoothstep(265.,390.,dist)),mix(vec3(.132,.075,.106),vec3(.485,.252,.169),smoothstep(265.,390.,dist)),dusk)*(.92+.17*noise(wp.xz)),1);return;}
 bool sand=kind<.5;
 vec2 tc=sand?wp.xz*.34:st;
 vec3 n=normalize(wn);
 vec3 b=texture2D(nor,tc).rgb*2.-1.;
 vec3 color=texture2D(albedo,tc).rgb;
 vec3 norm=bump(n,tc,b);
 vec4 history=texture2D(tide,fieldUV(wp.xz));
 vec4 reef=rocks(wp.xz);
 float humid=insideField(wp.xz)*history.r;
 float footprint=max(length(dFdx(wp.xz)),length(dFdy(wp.xz)));
 float wet=max(.97*humid,1.-smoothstep(-.036,.076,wp.y+.031*noise(wp.xz*3.)));
 float depth=max(-wp.y,0.);
 float spec=.014, shiny=64.;
 if(sand){
  float film=smoothstep(.16,.965,humid);
  n=normalize(mix(n,norm,mix(.63,.21,film)));
  color*=mix(vec3(1.),vec3(.69,.54,.37),smoothstep(.78,1.96,wp.y)*smoothstep(.21,.65,fb(wp.xz*.91)));
  color*=vec3(2.17,2.02,1.83)*mix(1.,.389,pow(wet,.68))*(.83+.32*noise(wp.xz*192.))*(.85+.3*fb(wp.xz*3.2));
  // Ripple marks left in the sediment.
  if(wp.z>5.84&&wp.z<11.&&wp.x<6.){
   float ao=1.;
   for(int j=0;j<7;j++){
    vec3 stone=shoals[j];
    float u=length((wp.xz-stone.xy)*vec2(1.,1.12))/stone.z;
    ao*=.32+.68*smoothstep(.71,2.41,u);
   }
   color*=ao;
  }
  float ripples=sin(31.*wp.z+14.*wp.x+4.5*fb(wp.xz*1.2)+.79*sin(3.4*wp.x-1.56*wp.z));
  color*=1.+smoothstep(.09,.61,depth)*ripples*.073;
  spec=.006+.24*wet+1.13*film;shiny=79.+film*169.;
 }else if(kind<1.5){
  n=norm;
  float line=history.a+.035+.095*noise(wp.xz*5.5);
  wet=1.-smoothstep(line,line+.38,wp.y);
  float film=1.-smoothstep(line-.03,line+.13,wp.y);
  float lichen=smoothstep(.485,.69,fb(wp.xz*5.+wp.y*3.))*smoothstep(-.27,-.03,wp.y)*(1.-smoothstep(.035,.41,wp.y));
  color*=mix(vec3(.42,.401,.383),vec3(.18,.25,.152),lichen)*mix(1.,.50,wet);
  spec=.051+wet*.16+film*.48;shiny=58.+wet*82.+film*140.;
 }else{
  color=vec3(.145,.099,.069)*(.28+1.64*noise(wp.xz*14.));spec=.035;
 }
 vec3 wave=texture2D(field,fieldUV(wp.xz)).rgb;
 float below=insideField(wp.xz)*max(0.,wave.z-wp.y);
 float underwater=smoothstep(.0,.116,below);
 float vis=shadow(wp+n*.006)*sunlight(wp);
 float F=pow(1.-max(.0,dot(n,view)),4.);
 vec3 sky=mix(vec3(.055,.081,.121),vec3(.308,.388,.532),n.y*.5+.5);
 sky*=mix(vec3(1.),vec3(.67,.433,.386),dusk);
 float access=mix(.34+.66*reef.b,1.,smoothstep(.25,1.26,wp.y));
 if(sand)access*=1.-.41*(1.-smoothstep(.50,.575,reef.g));
 vec3 key=normalize(mix(sun,-refract(-sun,vec3(0,1,0),.750187),underwater));
 float l=max(.0,dot(n,key));
 vec3 beams=vec3(1.);
 if(below>.006&&gain>.001){
  // Intersections on raised receivers shift toward the incoming beam.
  vec2 correction=key.xz*(wp.y-bottom(wp.xz))/max(.45,key.y);
  vec2 hit=(wp.xz-vec2(0,5)-correction)*.05+.5;
  float localWeight=1.-smoothstep(.308,.48,max(abs(hit.x-.5),abs(hit.y-.5)));
  vec2 ds=vec2(.77/focusSize);
  float center=textureLod(caustic,hit,0.).r;
  float soft=(textureLod(caustic,hit+ds,0.).r+textureLod(caustic,hit-ds,0.).r+textureLod(caustic,hit+vec2(ds.x,-ds.x),0.).r+textureLod(caustic,hit+vec2(-ds.x,ds.x),0.).r)*.25;
  float flux=mix(center,soft,.48);
  vec2 prism=normalize(key.xz)*clamp(below*.004,.0004,.009)*.05;
  vec3 dispersed=vec3(textureLod(caustic,hit+prism,0.).r,center,textureLod(caustic,hit-prism,0.).r);
  vec3 traced=mix(vec3(flux),dispersed,.43);
  vec2 tilt=wp.xz+key.xz*below;
  float fine=textureLod(caus0,flow(tilt,.19,.60,3.6),.65).r;
  float broad=textureLod(caus1,flow(tilt,.58,1.17,13.),.65).r;
  float foot=clamp((.32*amps.y+.68*amps.z)*sqrt(wind/4.75),.0,1.16);
  float detail=mix(1.,min(fine*(.83+.17*broad),9.),foot);
  vec3 energy=mix(vec3(detail),traced*(.90+.10*detail)+.535*(detail-1.),localWeight);
  float strength=smoothstep(.022,.265,below)*(1.-smoothstep(1.52,3.8,below))*gain;
  beams=clamp(vec3(1.)+(energy-1.)*strength*1.21,.206,7.8);
 }
 vec3 light=sky*access+sunColor*(2.74-.95*smoothstep(.56,.91,sun.y))*l*vis*beams*mix(1.,.97-.53*dusk,underwater);
 color*=light;
 if(submerged>.5&&sand){
   float mineral=noise(wp.xz*412.);
   color*=vec3(1.13,1.04,1.)*(.84+.33*mineral);
 }
 color*=exp(-max(depth,below)*vec3(.775,.211,.132));
 if(overhead>.5){
  gl_FragColor=vec4(color,wp.y);
  return;
 }
 color+=wet*F*vec3(.041,.071,.104)*access*(1.-.64*dusk);
 if(sand){
  float film=smoothstep(.02,.91,humid)*smoothstep(-.13,.026,wp.y);
  color=mix(color,skyColor(reflect(-view,n))*.73*access,film*(.031+.68*F));
 }
 color+=sunColor*pow(max(0.,dot(n,normalize(view+sun))),shiny)*vis*spec*(1.+F*5.)*(1.-underwater);
 if(sand&&mirror<.5&&submerged<.5&&humid>.034&&wp.y>-.18&&wp.y<.44){
  // Draw the last millimetres of swash on the beach itself. Resolve the displaced
  // height before determining how long each patch has been out of the water.
  float level=textureLod(field,fieldUV(wp.xz-wave.xy),0.).z;
  float line=wp.y-level;
  if(line>-.055&&line<.25&&history.g>.018){
   vec4 f=bubbles(wp.xz,mix(level,wp.y,smoothstep(.0,.094,line)),1.,1.-smoothstep(.5,.71,reef.g),footprint);
   float rim=1.-smoothstep(.003,.028,line+(f.b-.5)*.078+(f.a-.5)*.016);
   float trace=history.g*(1.-smoothstep(.015,.218,line));
   float amount=clamp(trace*.47+rim*.34,0.,1.);
   float white=seaLace(f,amount);
   float alpha=max(.085*rim,white)*smoothstep(-.055,-.01,line)*smoothstep(.0,.24,history.g);
   vec2 castUV=fieldUV(wp.xz-wave.xy+sun.xz*.052);
   float shadeHeight=textureLod(aeration,castUV,0.).r;
   float underRim=smoothstep(.001,.027,shadeHeight)*smoothstep(-.043,.001,line)*(1.-smoothstep(.008,.054,line));
   color*=1.-.12*trace*(1.-rim)-.43*underRim;
   color=mix(color,bubbleLight(f,vis,reef.b),alpha*.68);
  }
 }
 gl_FragColor=vec4(haze(color,dist),1);
}
`;

export const aerate=common+buildWhitewater;
export const crestVert=common+raisedVertex;
export const crestFrag=common+foamLibrary+raisedFragment;
export const seaVert=common+`
varying vec3 wp;
varying vec2 source;
varying vec4 projected;
void main(){
 vec2 p=position.xz; source=p;
 float f=insideField(p);
 vec3 v=textureLod(field,fieldUV(p),0.).rgb;
 if(f<1.)v=mix(ocean(p),v,f);
 v*=1.-smoothstep(105.,280.,length(p));
 wp=vec3(p+v.xy,v.z).xzy;
 projected=projectionMatrix*viewMatrix*vec4(wp,1.);
 gl_Position=projected;
}
`;
export const seaFrag=common+foamLibrary+`
varying vec3 wp;
varying vec2 source;
varying vec4 projected;
uniform sampler2D opaque,zBuf,reflection;
uniform vec4 fishWake;
uniform mat4 projectionMatrix;
uniform vec2 viewport;
float zMeter(float z){return 50./(1250.-z*1249.96);}
${rays}
vec3 disp(vec2 uv){return texture2D(field,uv).rgb;}
void main(){
 vec2 coord=gl_FragCoord.xy/viewport;
 float rawZ=texture2D(zBuf,coord).x;
 if(gl_FragCoord.z>=rawZ)discard;
 float dist=length(wp-cameraPosition);
 vec3 V=normalize(cameraPosition-wp);
 float deep=max(0.,zMeter(rawZ)-projected.w);
 vec2 p=wp.xz;
 float shoreM=shore(p);
 vec2 uv=fieldUV(source),dx=vec2(1./atlasSize,0.);
 float stepM=76./atlasSize;
 vec3 A=(vec3(stepM,0,0)+disp(uv+dx)-disp(uv-dx)).xzy;
 vec3 B=(vec3(0,stepM,0)+disp(uv+dx.yx)-disp(uv-dx.yx)).xzy;
 vec3 n=normalize(cross(B,A));
 float inland=insideField(source);
 if(inland<.999){
  float e=mix(.037,.75,smoothstep(12.,100.,dist));
  vec2 dd=vec2(e,0);
  vec3 a=vec3(2.*e,0,0)+ocean(source+dd)-ocean(source-dd);
  vec3 b=vec3(0,2.*e,0)+ocean(source+dd.yx)-ocean(source-dd.yx);
  vec3 farN=normalize(cross(a,b).xzy);
  n=normalize(mix(farN,n,inland));
 }
 vec3 faceN=n;
 vec4 reefData=rocks(p);
 vec4 contact=texture2D(tide,fieldUV(p))*insideField(p);
 float wave=clamp(wind/7.2,.03,2.3);
 float scale=mix(.24,1.2,smoothstep(.0,12.,wind));
 vec2 cap=texture2D(band2,(p+vec2(.18,.29)*t)*.78).rg;
 cap+=texture2D(band2,(p.yx+vec2(-.27,.11)*t)*1.7).gr*.67;
 cap+=texture2D(band2,(p+vec2(.035,.24)*t)*3.67).rg*.38;
 n.xz+=cap*8.25*scale*(1.-.42*reefData.w+.57*contact.b)*(1.-.88*smoothstep(4.5,16.,dist));
 n.xz*=1.-.8*smoothstep(11.,58.,dist);
 n=normalize(n);
 if(submerged>.5){
  // Total internal reflection around Snell's window, including the displaced floor.
  vec3 exitRay=refract(-V,-n,1.333),R=reflect(-V,-n);
  float fresnel=.0204+.9796*pow(1.-max(0.,dot(n,exitRay)),5.);
  float optical=clamp((wp.y-bottom(p))/max(.10,-R.y),.0,7.8);
  vec3 down=traceBed(wp,R,optical,vec3(.014,.133,.165));
  vec3 tr=exp(-optical*vec3(.72,.264,.196));
  vec3 reflected=down*tr+vec3(.002,.154,.194)*(1.-tr);
  vec3 above=vec3(0.);
  if(dot(exitRay,exitRay)>.1){
   above=visibleSky(exitRay)*.84;
   above+=sunColor*pow(max(.0,dot(exitRay,sun)),380.)*2.9;
  }
  vec3 film=mix(above,reflected,fresnel);
  float bubbles=clamp(texture2D(field,uv).a*.9+contact.b,0.,1.);
  gl_FragColor=vec4(mix(film,vec3(.45,.76,.733),bubbles*.54)*mix(1.,.58,dusk),1.);
  return;
 }
 float nv=clamp(dot(n,V),.025,1.);
 float sigma=.04+.08*smoothstep(4.,26.,dist);
 float viewCos=sqrt(nv*nv+sigma*sigma*(1.-nv*nv));
 float F=.02037+.84*pow(1.-viewCos,5.);
 float toBed=max(wp.y-bottom(p),.0);
 float nearRock=(1.-smoothstep(.0,.88,deep))*(1.-smoothstep(.48,.83,reefData.g));
 float thick=clamp(mix(toBed,min(deep*max(.14,V.y),toBed),nearRock),0.,18.);
 float path=thick/sqrt(.437+.563*nv*nv);
 vec3 transmitted=refract(-V,n,.750187);
 vec3 hit=wp+transmitted*min(path,4.4);
 vec4 projHit=projectionMatrix*viewMatrix*vec4(hit,1.);
 vec2 deltaUV=projHit.xy/(max(.1,projHit.w)*2.)+.5-coord;
 vec2 refracted=coord+clamp(deltaUV,vec2(-.088),vec2(.088))*smoothstep(0.,.11,thick);
 refracted=mix(coord,refracted,1.-smoothstep(.435,.5,max(abs(refracted.x-.5),abs(refracted.y-.5))));
 float rz=texture2D(zBuf,refracted).x;
 float rzM=zMeter(rz);
 float trust=smoothstep(.005,.16,rzM-projected.w)*(1.-smoothstep(32.,67.,rzM));
 vec3 sand=mix(texture2D(opaque,coord).rgb,texture2D(opaque,clamp(refracted,.001,.999)).rgb,trust);
 // Screen-space rays that miss the bed converge to an attenuated sediment colour.
 float away=smoothstep(.90,3.18,path)*smoothstep(.04,.28,max(0.,.32-V.y));
 sand=mix(sand,mix(vec3(.28,.307,.226),vec3(.111,.092,.061),dusk)*exp(-vec3(.86,.229,.151)*path),max(away,smoothstep(46.,79.,deep)*smoothstep(.35,1.4,path)));
 sand=traceBed(wp,transmitted,path,sand);
 // Rays entering a steep wall can travel horizontally through the crest.
 // Reject background sky and terrain behind that wall when no bed is hit.
 float acrossWave=(1.-smoothstep(.13,.43,-transmitted.y))*smoothstep(.12,.66,toBed);
 float blockedPath=smoothstep(.025,.29,wp.y)*smoothstep(.04,.52,1.-faceN.y);
 float inWater=acrossWave*max(blockedPath,smoothstep(8.,35.,deep));
 float thickness=mix(1.6,3.5,clamp(wp.y,0.,1.));
 sand=mix(sand,vec3(.11,.235,.211)*(.72+.22*faceN.y),inWater);
 path=mix(path,max(path,thickness),inWater);
 vec3 through=sand*exp(-path*vec3(1.13,.373,.224));
 float vis=shadow(wp+vec3(0,.036,0))*sunlight(wp);
 vec3 vol=mix(vec3(.022,.268,.212),vec3(.003,.125,.133),smoothstep(.0,1.7,path));
 vol=mix(vol,vec3(.002,.058,.082),smoothstep(1.4,6.9,path));
 float crest=smoothstep(.002,.36,wp.y)*smoothstep(.61,.99,dot(V,-sun))*(1.-smoothstep(.1,.86,nv));
 vec3 scatter=(vol*(1.-exp(-path*1.7))+crest*vec3(.009,.162,.094))*(.27+.73*vis)*(.44+.56*reefData.b);
 vec3 body=through+(scatter+vis*litWater(wp,transmitted,path))*mix(vec3(1.),vec3(.68,.317,.231),dusk);
 vec3 R=reflect(-V,n);
 vec3 mirror=reflectScene(wp,R,dist,F)*mix(.73,.86,vis);
 vec3 col=mix(body,mirror,clamp(F*(1.-.46*smoothstep(5.,28.,dist)),0.,1.));
 float s=max(.0,dot(normalize(V+sun),n));
 float shallows=(1.-smoothstep(.12,.54,toBed))*(1.-smoothstep(1.33,3.,shoreM));
 float roughness=mix(.017,.035,smoothstep(.05,1.4,wave))+.027*smoothstep(9.,50.,dist);
 float variance=roughness*roughness+min(.017,.057*(dot(dFdx(n),dFdx(n))+dot(dFdy(n),dFdy(n))));
 float glint=.043*variance/pow(1.-s*s+s*s*variance,2.)+.118*pow(s,174.)+.015*pow(s,17.);
 // Thin sheets transmit more sand between the individual points of sunlight.
 col*=1.-shallows*.276;
 col+=sunColor*glint*(1.32+.63*dusk)*vis*(1.-smoothstep(16.,117.,dist))*(1.-.28*shallows);
 float J=texture2D(field,uv).a*inland;
 // Keep the tail boil local. Contact foam is shaded with the same bubbles as breakers.
 if(fishWake.w>.01){
  vec2 wake=wp.xz-fishWake.xy;
  float d2=dot(wake,wake)/max(.01,fishWake.z*fishWake.z);
  if(d2<1.){
   float core=1.-smoothstep(.02,1.,d2);
   float flecks=noise(wake*26.+t*2.);
   J=max(J,core*(.3+flecks*.7)*fishWake.w);
   col*=1.-.25*core;
  }
 }
 // Distinguish depth over sand from rock intersections. Avoid a foam outline on
 // the fish, float or stones thrown by the player.
 float filmDepth=min(toBed,deep*max(.18,V.y));
 float bank=(1.-smoothstep(.17,.49,toBed))*(1.-smoothstep(1.52,2.95,shoreM));
 float rockGap=max(0.,(reefData.g-.5)*3.125);
 float rockBand=(1.-smoothstep(.03,.65,rockGap))*inland;
 float rockLip=rockBand*(1.-smoothstep(.012,.29,deep));
 float shallow=bank*(1.-smoothstep(.07,.36,toBed));
 float rough=clamp(.28+.72*wave,.0,1.52);
 float impact=max(contact.b,rockBand*(.23+.26*rough));
 float skin=max(impact,rockLip*.94);
 float footprint=max(length(dFdx(wp)),length(dFdy(wp)));
 float nearShore=1.-smoothstep(16.,38.,dist);
 float activeFoam=max(max(J,skin),max(contact.g,bank))*nearShore;
 if(activeFoam>.004){
  vec4 f=faceBubbles(wp,source,faceN,shallow,rockBand,footprint);
  float irregular=(f.b-.5)*.094+(f.a-.5)*.025+(f.r-.5)*.007;
  float edgeDepth=toBed+irregular;
  // Ribbon on the crest, perforated swash sheet and drifting islands behind it.
  float rim=bank*(1.-smoothstep(.003,.035,edgeDepth));
  float apron=bank*(1.-smoothstep(.027,.245+.055*rough,edgeDepth));
  float wash=clamp((.37*apron+.68*contact.g)*(.64+.32*rough),0.,1.);
  float breaker=smoothstep(.034,.79,J);
  float rivulet=smoothstep(.19,.76,f.b)*(.46+.54*f.g);
  float amount=max(.715*breaker,max((.68+.081*rivulet)*wash+.144*rim,.78*skin));
  float lace=seaLace(f,amount);
  // Break the front into a thin, illuminated edge and darker translucent gaps.
  float crestLip=bank*(1.-smoothstep(.0,.017,abs(edgeDepth-.024)));
  float pearls=smoothstep(.48,.88,.79*f.g+.21*f.a);
  lace=max(lace,crestLip*pearls*.76);
  float foam=max(lace,max(rim*.21,rockLip*.24)*(.27+f.r*.73));
  float veil=max(wash*.13,max(skin*.24,breaker*.11));
  vec3 froth=bubbleLight(f,vis,reefData.b);
  float dimples=(f.g-.5)*.62+(f.a-.5)*.52;
  froth*=.85+dimples;
  // White bubbles cast a subtle contact shadow and partly transmit the warm bed.
  float sparkle=pow(s,102.);
  float catchLight=pow(s,46.)*smoothstep(.46,.77,.57*f.a+.43*f.g);
  froth+=sunColor*vis*(sparkle*.46+catchLight*4.05);
  col+=sunColor*vis*catchLight*shallows*.43;
  col*=1.-(.225*max(wash,skin)+.12*crestLip)*(1.-foam);
  col=mix(col,vec3(.37,.455,.431)*(.47+.55*vis),veil*nearShore);
  // Thin residual film and entrained air sit under the raised breaking layer.
  float aged=1.-smoothstep(.14,.65,max(contact.g,max(J,impact)));
  col=mix(col,froth,foam*nearShore*(.29+.28*aged));
  // Fade onto the wet sand pass where the two meshes intersect. Its tint and
  // stranded foam persist after the moving sheet of water has withdrawn.
  if(bank>.0&&filmDepth<.038){
   float lip=smoothstep(.0,.017,filmDepth+irregular*.41);
   col=mix(col,textureLod(opaque,coord,0.).rgb,(1.-lip)*bank*(1.-rockLip));
  }
 }
 vec3 horizon=mix(vec3(.287,.526,.604),vec3(.43,.207,.154)*(.70+1.32*pow(max(.0,dot(-V,sun)),34.)),dusk);
 horizon+=sunColor*pow(max(.0,dot(-V,sun)),93.)*.7*dusk;
 col=mix(col,horizon,smoothstep(19.,167.,dist));
 gl_FragColor=vec4(col,1.);
}`;
export const copy=`uniform sampler2D pic;varying vec2 vUv;void main(){gl_FragColor=texture2D(pic,vUv);}`;
// Four bilinear samples cover sixteen source pixels. Compress outliers before blurring.
export const extract=`
uniform sampler2D pic;
uniform vec2 viewport;
varying vec2 vUv;
vec3 highlight(vec2 offset){
 vec3 rgb=texture2D(pic,vUv+offset/viewport).rgb;
 float y=max(.001,dot(rgb,vec3(.2126,.7152,.0722)));
 return rgb*(clamp((y-1.08)*.78,0.,6.)/y);
}
void main(){
 vec3 a=highlight(vec2(-1.,-1.))+highlight(vec2(1.,1.));
 vec3 b=highlight(vec2(1.,-1.))+highlight(vec2(-1.,1.));
 gl_FragColor=vec4((a+b)*.25,1.);
}`;
export const diffuse=`
uniform sampler2D pic;
uniform vec2 stepUV;
varying vec2 vUv;
void main(){
 vec3 blur=texture2D(pic,vUv).rgb*.180;
 for(int i=1;i<=5;i++){
   vec2 d=stepUV*(float(i)*2.-.58);
   blur+=(texture2D(pic,vUv+d).rgb+texture2D(pic,vUv-d).rgb)*(.163*exp(-.094*float(i*i)));
 }
 gl_FragColor=vec4(blur,1.);
}`;
// Integrate suspended spray in the air or a refracted light column under the surface.
export const beams=common+`
uniform sampler2D zBuf,waterZ;
uniform mat4 worldFromClip;
uniform vec3 eye;
varying vec2 vUv;
void main(){
 float z=min(texture2D(zBuf,vUv).x,texture2D(waterZ,vUv).x);
 vec4 nearHit=worldFromClip*vec4(vUv*2.-1.,z*2.-1.,1.);
 vec3 offset=nearHit.xyz/max(nearHit.w,.00001)-eye;
 float len=length(offset);
 vec3 rd=normalize(offset);
 float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 if(submerged>.5){
  len=min(22.,len);
  vec3 ray=refract(-sun,vec3(0,1,0),.75018);
  vec3 sum=vec3(0.);
  float forward=pow(max(0.,dot(-ray,rd)),5.);
  for(int i=0;i<16;i++){
   float stepM=len*(float(i)+.474+.052*jitter)/32.;
   vec3 p=eye+rd*stepM;
   float h=max(.0,p.y-bottom(p.xz));
   vec2 footprint=p.xz+ray.xz*h/max(.42,-ray.y);
   vec2 uv=(footprint-vec2(0.,5.))*.05+.5;
   float local=1.-smoothstep(.32,.475,max(abs(uv.x-.5),abs(uv.y-.5)));
   float beam=textureLod(caustic,uv,.96+min(3.15,.33*stepM)).r;
   float k=clamp(1.+(beam-1.)*local*gain,.075,5.8);
   sum+=exp(-stepM*vec3(.69,.265,.214))*k*exp(.31*min(p.y,.0));
  }
  sum*=len/32.;
  vec3 c=sum*vec3(.021,.059,.075)*(.51+2.92*forward)*mix(vec3(1.),sunColor,.61)*sunlight(eye);
  c+=vec3(.002,.049,.102)*(1.-exp(-.36*len));
  gl_FragColor=vec4(c*(1.-.59*dusk),len);
  return;
 }
 len=min(len,58.);
 float forward=max(dot(rd,sun),0.);
 float intensity=(.00037+.0024*pow(forward,10.)+.004*pow(forward,88.))*(1.+dusk*.63);
 vec3 start=(sunMatrix*vec4(eye,1.)).xyz*.5+.5;
 vec3 axis=(sunMatrix*vec4(rd,0.)).xyz*.5;
 float total=0.;
 for(int i=0;i<8;i++){
  float s=(float(i)+jitter)/18.;
  float stepM=s*s*len;
  vec3 p=start+axis*stepM;
  float blocker=textureLod(shade,p.xy,0.).r;
  float lit=smoothstep(-.00038,.00016,blocker-p.z);
  float vis=mix(lit,1.,smoothstep(.455,.495,max(abs(p.x-.5),abs(p.y-.5))));
  total+=2.*s*vis*exp(-stepM*.052);
 }
 vec3 c=total/18.*len*intensity*sunColor*sunlight(eye);
 gl_FragColor=vec4(c,0.);
}`;

export const post=`
uniform sampler2D pic,halo,mist;
uniform float submerged;
uniform vec2 viewport;
varying vec2 vUv;
vec3 curve(vec3 x){
 x=max(vec3(0.),x);
 return clamp((x*(2.04*x+.205))/(x*(2.09*x+1.19)+.185),0.,1.);
}
const vec3 L=vec3(.22,.69,.09);
vec3 sampleFilm(vec2 uv){
 vec4 vapor=texture2D(mist,uv);
 vec3 tr=submerged>.5?exp(-vapor.a*vec3(.648,.254,.195)):vec3(1.);
 return curve((texture2D(pic,uv).rgb*tr+vapor.rgb)*vec3(1.072,1.016,.986));
}
void main(){
 vec2 du=1./viewport;
 vec3 c=sampleFilm(vUv);
 vec3 a=sampleFilm(vUv+du*vec2(-.67,-.67)),b=sampleFilm(vUv+du*vec2(.67,-.67));
 vec3 d=sampleFilm(vUv+du*vec2(-.67,.67)),e=sampleFilm(vUv+du*vec2(.67,.67));
 float la=dot(L,a),lb=dot(L,b),ld=dot(L,d),le=dot(L,e),lc=dot(L,c);
 float lo=min(min(la,lb),min(ld,le)),hi=max(max(la,lb),max(ld,le));
 float contrast=max(hi,lc)-min(lo,lc);
 if(contrast>.032){
  vec2 slope=vec2(la+lb-ld-le,la+ld-lb-le);
  vec2 tangent=slope/(.15+length(slope))*du*.86;
  vec3 along=(sampleFilm(vUv+tangent)+sampleFilm(vUv-tangent))*.5;
  vec3 local=(a+b+d+e)*.25;
  c=mix(c,mix(local,along,.61),.65*smoothstep(.032,.173,contrast));
 }
 vec3 glow=texture2D(halo,vUv).rgb;
 c+=(1.-c)*(1.-exp(-.28*glow*(1.-.72*submerged)));
 c=mix(vec3(dot(c,L)),c,1.035);
 c*=1.-.224*dot(vUv-.5,vUv-.5);
 gl_FragColor=vec4(pow(max(vec3(0),c),vec3(.454545)),1.);
}`;

export const backwash=common+`
varying vec2 vUv;
uniform sampler2D last;
void main(){
 vec2 p=(vUv-.5)*38.+vec2(0,5);
 vec3 first=texture2D(field,vUv).rgb;
 vec2 uv=vUv-first.xy/38.;
 vec4 wave=texture2D(field,uv);
 float level=wave.z;
 float bed=bottom(p);
 float h=level-bed;
 vec4 reef=rocks(p);
 float edge=(reef.g-.5)*3.125;
 float contact=1.-smoothstep(.012,.73,abs(edge));
 vec4 old=texture2D(tide,vUv);
 if(dt==0.&&init<.5){gl_FragColor=old;return;}
 float wet=smoothstep(-.012,.018,h);
 // Reconstruct the previous height at the same *world* position to avoid
 // false wash from moving horizontal displacements, especially at high wind.
 vec2 oldUV=vUv-texture2D(last,vUv).xy/38.;
 float change=(level-texture2D(last,oldUV).z)/max(.004,dt);
 change=init>.5?0.:clamp(change,-1.,1.);
 float speed=clamp(wind/7.2,.0,1.7);
 float splash=smoothstep(.015,.405,abs(change)+wave.a*.32);
 float churn=contact*splash*(.72+.28*speed)*smoothstep(-.038,.113,h);
 float approach=smoothstep(-.092,.14,change);
 float band=1.-smoothstep(.039,.242+.043*speed,h);
 float foamFront=band*smoothstep(-.033,.015,h)*(.22+.78*approach)*(.66+.31*speed);
 vec2 grad=vec2(.575,.818);
 vec2 shoreDrift=grad*clamp(3.05*change,-.59,.87)*(1.-smoothstep(.05,.49,h));
 vec2 eddy=vec2(sin(p.y*3.1-t*1.1+p.x),cos(p.x*2.7+t*1.72+p.y))*(.067+.38*contact);
 vec2 current=vec2(.027,.049)+shoreDrift+eddy;
 // Stranded foam collapses in place. Waterborne bubbles go seaward on the backwash.
 vec4 trail=texture2D(tide,vUv+current*dt*wet/38.);
 float wake=max(trail.g*exp(-dt*mix(2.04,.89,wet)),foamFront);
 float impact=max(trail.b*exp(-dt*1.13),churn);
 float moisture=max(wet,old.r*exp(-dt*.225));
 if(init>.5)moisture=max(moisture,.71*(1.-smoothstep(.018,.149,bed)));
 // R wet sand, G receding shoreline, B reef turbulence, A decaying high-water mark.
 gl_FragColor=vec4(moisture,wake,impact,max(level,init>.5?.035:old.a-.088*dt));
}`;
export const focusVert=common+`
varying vec2 emitter;
varying float illumination;
void main(){
 vec2 p=(uv-.5)*20.+vec2(0,5);
 vec2 uv0=fieldUV(p),D=vec2(1./atlasSize,0.);
 vec3 v=textureLod(field,uv0,0.).xyz;
 vec3 a=textureLod(field,uv0+D,0.).xyz-textureLod(field,uv0-D,0.).xyz;
 vec3 b=textureLod(field,uv0+D.yx,0.).xyz-textureLod(field,uv0-D.yx,0.).xyz;
 a.x+=76./atlasSize;b.y+=76./atlasSize;
 vec3 N=normalize(cross(a,b).xzy);
 emitter=p+v.xy;
 // Short-wave slopes refract even where the long swell has been damped near the shore.
 vec2 fine=textureLod(band2,(emitter+vec2(.18,.29)*t)*.78,2.4).rg;
 fine+=.55*textureLod(band2,(emitter.yx+vec2(-.27,.11)*t)*1.7,3.3).gr;
 N.xz+=fine*5.72*amps.z*clamp(sqrt(wind/6.),.0,1.24);
 N=normalize(N);
 vec3 ray=refract(-sun,N,1./1.333);
 float depth=clamp(v.z-bottom(emitter),0.,3.35);
 float distanceM=depth/max(.34,-ray.y-dot(ray.xz,vec2(.083,.114)));
 for(int i=0;i<3;i++){
  vec2 test=emitter+ray.xz*distanceM;
  distanceM=clamp((v.z-bottom(test))/max(.42,-ray.y),.0,5.);
 }
 vec2 hit=emitter+ray.xz*distanceM;
 float incidence=clamp(dot(N,sun),0.,1.);
 vec3 lookup=(sunMatrix*vec4(emitter.x,v.z+.034,emitter.y,1.)).xyz*.5+.5;
 float openSky=smoothstep(-.00072,.00004,textureLod(shade,lookup.xy,0.).x-lookup.z);
 float transmit=1.-.975*pow(1.-incidence,5.);
 illumination=clamp(incidence/max(.32,sun.y),0.,1.66)*transmit*openSky;
 gl_Position=vec4((hit-vec2(0,5))*.1,0.,1.);
}`;
export const focusFrag=common+`
varying vec2 emitter;
varying float illumination;
void main(){
 vec2 x=dFdx(emitter),y=dFdy(emitter);
 float flux=abs(x.x*y.y-x.y*y.x)*pow(focusSize/20.,2.);
 gl_FragColor=vec4(vec3(min(flux*illumination,7.6)),1.);
}`;


export const motesVert=common+`
varying float glimmer;
uniform vec2 viewport;
void main(){
 vec3 p=position*vec3(13.,1.96,10.)+vec3(-3.,-2.03,4.);
 p+=vec3(sin(p.z*3.+.6*t),cos(p.x*7.+t)*.38,cos(p.x*4.+t*.56))*.071;
 vec4 at=projectionMatrix*viewMatrix*vec4(p,1.);
 glimmer=(.13+.17*position.y)*smoothstep(.08,.57,at.w)*(1.-smoothstep(1.19,5.86,at.w));
 glimmer*=.72+.34*sin(t*1.65+p.z*37.);
 gl_Position=at;
 gl_PointSize=clamp(.0025*viewport.y/at.w,.94,3.75);
 if(submerged<.5||p.y<bottom(p.xz)||p.y>-.21)gl_Position=vec4(3,3,3,1);
}
`;
export const motesFrag=`
uniform sampler2D zBuf;
uniform vec2 viewport;
varying float glimmer;
void main(){
 if(gl_FragCoord.z>texture2D(zBuf,gl_FragCoord.xy/viewport).x)discard;
 vec2 d=gl_PointCoord-.5;
 gl_FragColor=vec4(.56,.867,.83,glimmer*(1.-smoothstep(.0,.25,dot(d,d))));
}
`;
export const plumeVert=common+plumeVertex;
export const sprayVert=common+`
attribute vec4 spraySeed;
attribute vec2 outward;
uniform vec2 viewport;
varying vec3 tint;
varying float opacity;
void main(){
 vec2 base=position.xz;
 vec2 uv=fieldUV(base);
 vec4 splat=textureLod(tide,uv,0.);
 vec4 v=textureLod(field,uv,0.);
 float windK=clamp(wind/13.,.0,1.4);
 float time=fract(t*(.61+.33*position.y)+position.y*17.-.043*spraySeed.y);
 float weight=smoothstep(.218,.806,splat.b+.205*v.a+.36*max(v.z,0.))*(.29+.86*windK);
 if(submerged>.5||time>.53||weight<.016){
  gl_Position=vec4(3.,3.,3.,1.);gl_PointSize=1.;opacity=0.;tint=vec3(0.);
  return;
 }
 float age=time*.89;
 float speed=(1.23+2.13*spraySeed.z)*sqrt(weight);
 float rise=speed*age-4.905*age*age;
 vec2 drift=(outward*(.42+.77*spraySeed.y)+vec2(-outward.y,outward.x)*(spraySeed.x-.5)*1.82)*age;
 drift-=vec2(.41,.92)*windK*age*age*.85;
 vec2 p=base+drift+vec2(spraySeed.x-.5,spraySeed.y-.5)*.094;
 vec3 hit=vec3(p.x,v.z+rise,p.y);
 vec4 cp=projectionMatrix*viewMatrix*vec4(hit,1.);
 float px=clamp(viewport.y*(.004+.011*spraySeed.w)/cp.w,.8,4.6);
 gl_Position=cp;
 gl_PointSize=px;
 float light=textureLod(shade,(sunMatrix*vec4(hit,1.)).xy*.5+.5,0.).x;
 float vis=smoothstep(-.002,.0,light-(sunMatrix*vec4(hit,1.)).z*.5-.5);
 tint=mix(vec3(.36,.58,.63),vec3(1.96,1.89,1.79)*sunColor,vis)*(.96-.3*dusk);
 opacity=clamp(weight,0.,1.)*smoothstep(.0,.035,rise)*(1.-smoothstep(.24,.46,age))*.66;
}
`;
export const sprayFrag=`
uniform sampler2D zBuf;
uniform vec2 viewport;
varying float opacity;
varying vec3 tint;
void main(){
 if(gl_FragCoord.z>texture2D(zBuf,gl_FragCoord.xy/viewport).x)discard;
 vec2 q=gl_PointCoord-.5;
 float m=1.-smoothstep(0.,.25,dot(q,q));
 gl_FragColor=vec4(tint,opacity*m);
}`;

