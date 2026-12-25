// Ray march two cloud layers into a hemispherical lighting cache whenever the sun changes.
// RGB stores diffuse sky, single-scattered sunlight and ice haze. A stores transmittance.
export const bakeClouds=`
uniform highp sampler3D vapor;
uniform vec3 sun;
varying vec2 vUv;
float volume(vec3 p){return textureLod(vapor,p,0.).r;}
float density(vec3 p){
 float h=(p.y-.94+.043*(volume(p*.27)-.5))/.62;
 float profile=smoothstep(0.,.12,h)*(1.-smoothstep(.22,1.,h));
 vec3 u=p*vec3(.121,.224,.121)+vec3(.42,.16,.478);
 float q=volume(u)+.11*(volume(p*.57)-.46);
 float base=profile*(q+.325*(volume(u*3.83)-.5));
 if(base<.369)return 0.;
 float erosion=volume(p*.913+vec3(.13,-.29,.45))-.5;
 float fine=volume(p*2.95)-.5;
 return smoothstep(.486,.743,base+.233*erosion+.107*fine+.066*(volume(p*7.24)-.5));
}
float optical(vec3 p){
 return .061*density(p+sun*.036)+.116*density(p+sun*.127)+.227*density(p+sun*.294)+.33*density(p+sun*.568);
}
void main(){
 float a=(vUv.x-.5)*6.2831853,b=vUv.y*1.57079633;
 vec3 dir=vec3(sin(a)*cos(b),sin(b),cos(a)*cos(b));
 float y=max(.038,dir.y);
 float stepL=.62/(66.*y);
 float trans=1.,ambient=0.,direct=0.;
 float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 for(int i=0;i<66;i++){
  vec3 p=dir*(.94/y+(float(i)+.5+(jitter-.5)*.69)*stepL);
  float w=density(p);
  if(w<.001)continue;
  float extinction=1.-exp(-w*stepL*10.6);
  float weight=trans*extinction;
  float key=optical(p);
  float ambientLight=.295+.78*smoothstep(.94,1.5,p.y);
  ambient+=weight*ambientLight;
  direct+=weight*(.847*exp(-key*8.9)+.153*exp(-key*1.7))*(1.06-.29*w);
  trans*=1.-extinction;
  if(trans<.012)break;
 }
 vec3 ice=dir/max(.065,y)*vec3(.112,.08,.051);
 ice.x+=sin(ice.z*8.2)*.041+volume(ice)*.051;
 float iceDensity=smoothstep(.52,.86,volume(ice)+.15*(volume(ice*4.)-.5))*.32;
 gl_FragColor=vec4(ambient,direct,iceDensity,trans);
}`;

export const dome=`
uniform sampler2D cloudLight;
uniform vec3 sun,sunColor;
uniform float dusk;
uniform vec2 cloudsDrift;
const float PI=3.14159265;
vec2 skyCoord(vec3 d){
 return vec2(.5+atan(d.x,d.z)/(2.*PI),asin(clamp(d.y,0.,1.))*(2./PI));
}
vec4 cloudPath(vec3 d,vec3 world,float lod){
 vec2 drift=(cloudsDrift+.001*world.xz)*max(0.,d.y);
 d.xz+=drift;
 return textureLod(cloudLight,skyCoord(normalize(d)),lod);
}
float sunlight(vec3 world){
 float v=cloudPath(sun,world,1.65).a;
 return mix(.38,1.,sqrt(v));
}
vec3 air(vec3 d){
 // Short-wavelength skylight, optical air mass and strongly directional aerosol scattering.
 float y=max(.0,d.y),mu=clamp(dot(d,sun),-1.,1.);
 float airMass=1./sqrt(.00042+y*y);
 vec3 transmit=exp(-vec3(.025,.055,.112)*airMass);
 vec3 zenith=mix(vec3(.006,.089,.326),vec3(.023,.057,.154),dusk);
 vec3 haze=mix(vec3(1.11,1.228,1.34),vec3(1.13,.356,.109),dusk);
 vec3 rayleigh=mix(zenith,haze,1.-transmit);
 rayleigh*=.796+.21*mu*mu;
 float scatter=pow(max(.001,1.026-1.022*mu),-1.19);
 vec3 solar=vec3(1.,.89,.704)*sunColor;
 return rayleigh+solar*((.0024+.0021*dusk)*scatter+.087*pow(max(.0,mu),6.))*(1.+.85*dusk);
}
vec3 skyRadiance(vec3 d,vec3 world,float lod){
 float mu=max(.0,dot(d,sun));
 float y=max(d.y,0.);
 vec3 clear=air(d);
 vec4 cloud=cloudPath(d,world,lod);
 float depthFade=smoothstep(.021,.15,y);
 vec3 key=sunColor*(1.58+2.72*pow(mu,8.)+4.8*pow(mu,65.));
 vec3 diffuse=mix(vec3(.49,.676,.906),vec3(.241,.186,.293),dusk);
 vec3 thin=mix(clear,vec3(1.39,1.56,1.74)*sunColor,cloud.b*smoothstep(.0,.31,y));
 vec3 cloudColor=cloud.r*diffuse+cloud.g*key;
 return mix(thin,cloudColor+thin*cloud.a,depthFade);
}
vec3 skyColor(vec3 d){return skyRadiance(d,vec3(0),.84);}
vec3 visibleSky(vec3 d){
 vec3 sky=skyRadiance(d,cameraPosition,.23+.27*(1.-smoothstep(.062,.24,d.y)));
 float theta=length(d-sun);
 float disk=1.-smoothstep(.0082,.0098,theta);
 float scatter=1.38*exp(-theta*49.)+.39*exp(-theta*10.);
 float trans=cloudPath(d,cameraPosition,.52).a;
 // Thin sea mist softens the horizon and fills distant cloud shadows.
 sky+=sunColor*(.086+.15*dusk)*exp(-abs(d.y)*39.);
 return sky+sunColor*(scatter*mix(.23,1.,trans)+disk*128.*trans);
}
`;
