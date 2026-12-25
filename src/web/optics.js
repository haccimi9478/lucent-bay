// All distances are in world metres. XZ is the horizontal plane.
export const rays=`
uniform highp sampler3D reefDistance;
uniform sampler2D floorBuffer,mirrorDepth;
uniform mat4 mirrorVP;
vec2 bedCoords(vec2 p){return (p-vec2(0.,5.))*vec2(1.,-1.)/24.+.5;}
vec4 receiver(vec2 p){return textureLod(floorBuffer,bedCoords(p),0.);}
float reefRange(vec3 p){
 vec3 uvw=(p.xzy+vec3(13.,3.,3.))/vec3(24.,24.,9.);
 vec3 c=clamp(uvw,.002,.998);
 return textureLod(reefDistance,c,0.).r*5.10+length((uvw-c)*vec3(24.,24.,9.));
}
// Trace the water-to-sediment segment against the independent bed pass. 
// Bracket the first crossing rather than assuming a horizontal bottom.
vec3 traceBed(vec3 origin,vec3 ray,inout float opticalLength,vec3 fallback){
 float span=max(abs(origin.x),abs(origin.z-5.));
 if(span>11.97||opticalLength>5.4||ray.y>-.155)return fallback;
 float lo=0.,hi=.0,initial=opticalLength;
 vec3 p=origin;
 float lastGap=origin.y-receiver(p.xz).a;
 float contact=smoothstep(-.075,.003,lastGap);
 if(contact==.0)return fallback;
 float denom=max(.23,-ray.y-dot(ray.xz,vec2(.085,.123)));
 for(int i=0;i<7;i++){
  hi+=clamp(lastGap*1.08/denom,.008,max(.14,opticalLength*.42));
  p=origin+ray*hi;
  float gap=p.y-receiver(p.xz).a;
  if(gap<=.0||hi>5.4)break;
  lastGap=gap;lo=hi;
 }
 if(lo==hi)hi+=clamp(lastGap/denom+.085,.085,.55);
 for(int j=0;j<4;j++){
  float mid=(lo+hi)*.5;
  p=origin+ray*mid;
  float gap=p.y-receiver(p.xz).a;
  if(gap>.0)lo=mid;
  else hi=mid;
 }
 p=origin+ray*hi;
 float blend=contact*smoothstep(.155,.35,-ray.y)*(1.-smoothstep(4.,5.36,initial))*(1.-smoothstep(9.85,11.84,max(span,max(abs(p.x),abs(p.z-5.)))))*(1.-smoothstep(2.75,5.17,hi));
 vec4 floorHit=receiver(p.xz);
 // Discontinuities in the orthographic height buffer do not describe overhangs.
 blend*=1.-smoothstep(.06,.32,abs(p.y-floorHit.a));
 opticalLength=mix(opticalLength,hi,blend);
 vec3 resolved=floorHit.rgb;
 // Retain fine texture detail when the refracted hit is also visible in the perspective pass.
 if(submerged<.5&&p.y<-.035){
  vec4 cp=projectionMatrix*viewMatrix*vec4(p,1.);
  vec2 uv=cp.xy/(2.*max(.02,cp.w))+.5;
  float border=smoothstep(.005,.033,.5-max(abs(uv.x-.5),abs(uv.y-.5)));
  float mismatch=abs(zMeter(textureLod(zBuf,uv,0.).r)-cp.w);
  float valid=border*(1.-smoothstep(.023,.13,mismatch))*smoothstep(.08,.46,-ray.y);
  resolved=mix(resolved,textureLod(opaque,uv,0.).rgb,valid*.81);
 }
 return mix(fallback,resolved,blend);
}
vec3 reflectScene(vec3 P,vec3 R,float distanceToEye,float grazing){
 float horizon=1.-smoothstep(-.25,.205,R.y);
 vec3 atmosphere=skyRadiance(normalize(vec3(R.x,sqrt(R.y*R.y+.014),R.z)),P,3.45+2.3*smoothstep(3.,23.,distanceToEye));
 vec3 ambient=mix(vec3(.148,.293,.381),vec3(.192,.132,.12),dusk);
 vec3 env=mix(atmosphere,ambient,horizon);
 env=mix(env,.58*ambient+.23*atmosphere,.65*smoothstep(6.,32.,distanceToEye));
 if(grazing<.022||distanceToEye>32.||R.y<-.15)return env;
 // Sphere tracing in the volume sampled directly from the eight exported Blender meshes.
 float travel=.074,coverage=0.;
 vec3 pos=P;
 for(int i=0;i<11;i++){
  pos=P+R*travel;
  if(travel>21.||pos.y>5.91||pos.y<-.59)break;
  float distanceBound=reefRange(pos);
  coverage=max(coverage,1.-smoothstep(.037,.098,distanceBound));
  if(distanceBound<.044)break;
  travel+=max(.052,distanceBound*.96);
 }
 if(coverage<.005)return env;
 float sense=1.-smoothstep(22.,32.,distanceToEye);
 float visibility=smoothstep(-.4,.03,pos.y);
 vec3 rock=vec3(.052,.045,.041)*mix(vec3(1.),vec3(.71,.56,.49),dusk);
 // Reproject the actual hit, validating the surface against the depth of each available view.
 vec4 cp=mirrorVP*vec4(pos,1.);
 if(cp.w>.02){
  vec2 uv=cp.xy/(2.*cp.w)+.5;
  float border=smoothstep(.0,.028,.5-max(abs(uv.x-.5),abs(uv.y-.5)));
  float separation=abs(zMeter(textureLod(mirrorDepth,uv,0.).r)-cp.w);
  rock=mix(rock,textureLod(reflection,uv,0.).rgb,border*(1.-smoothstep(.19,1.03,separation)));
 }
 cp=projectionMatrix*viewMatrix*vec4(pos,1.);
 if(cp.w>.02){
  vec2 uv=cp.xy/(2.*cp.w)+.5;
  float border=smoothstep(.0,.026,.5-max(abs(uv.x-.5),abs(uv.y-.5)));
  float separation=abs(zMeter(textureLod(zBuf,uv,0.).r)-cp.w);
  rock=mix(rock,textureLod(opaque,uv,0.).rgb,border*(1.-smoothstep(.085,.34,separation)));
 }
 return mix(env,rock,sense*coverage*visibility*smoothstep(.022,.042,grazing)*smoothstep(-.15,.04,R.y));
}
// Integrate the caustic field between entry and the first solid receiver.
vec3 litWater(vec3 p,vec3 ray,float path){
 float k=gain*smoothstep(.11,.65,path)*(1.-smoothstep(2.3,4.7,path));
 if(k<.001)return vec3(0.);
 vec3 lightRay=refract(-sun,vec3(0,1,0),.750187);
 float total=0.;
 for(int i=0;i<5;i++){
  vec3 loc=p+ray*path*((float(i)+.5)*.2);
  float h=max(0.,loc.y-bottom(loc.xz));
  vec2 footprint=loc.xz+lightRay.xz*h/max(.34,-lightRay.y);
  vec2 sampleUV=(footprint-vec2(0,5))*.05+.5;
  float weight=1.-smoothstep(.36,.46,max(abs(sampleUV.x-.5),abs(sampleUV.y-.5)));
  float power=textureLod(caustic,sampleUV,1.12).r;
  total+=weight*clamp(power-.87,-.72,4.);
 }
 return sunColor*vec3(.014,.039,.046)*(k*total*.2);
}
`;
