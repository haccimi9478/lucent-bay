
// Short, correlated fountains from the breaking ridge. All positions are in
// water material space, so the ballistic arcs start at the raised mesh.
export const plumeVertex=`
uniform sampler2D aeration;
uniform vec2 viewport;
attribute vec4 randoms;
varying vec3 tint;
varying float opacity;
void main(){
 vec2 seed=position.xz;
 vec2 uv=fieldUV(seed);
 vec4 froth=textureLod(aeration,uv,0.);
 float windage=clamp(wind/16.,.06,1.16);
 float launch=smoothstep(.27,.92,froth.b)*smoothstep(.26,.84,froth.g);
 float cycle=fract(t*(.89+.56*position.y)+position.y*35.-.087*randoms.x);
 float age=cycle*.72;
 float speed=(.66+1.43*randoms.z)*sqrt(launch)*(.68+.5*windage);
 float rise=age*(speed-4.905*age);
 if(submerged>.5||rise<=0.||launch<.02){
  gl_Position=vec4(4.,4.,4.,1.);gl_PointSize=1.;opacity=0.;tint=vec3(0.);return;
 }
 vec3 W=textureLod(field,uv,0.).xyz;
 vec2 outward=normalize(vec2(-.51,-.86)+.49*(randoms.xy-.5));
 vec2 spray=outward*(age*(.36+.48*windage)+.64*windage*age*age);
 spray+=(randoms.xy-.5)*(.042+.72*age);
 vec3 P=vec3(seed+W.xy+spray,W.z+froth.r*.85+rise).xzy;
 vec4 cp=projectionMatrix*viewMatrix*vec4(P,1.);
 gl_Position=cp;
 float fine=step(.54,randoms.w);
 float size=mix(.016,.005,fine)*(.47+.63*randoms.y);
 gl_PointSize=clamp(size*viewport.y/max(.3,cp.w),1.1,8.);
 vec3 light=(sunMatrix*vec4(P,1.)).xyz*.5+.5;
 float vis=smoothstep(-.0007,.0003,textureLod(shade,light.xy,0.).x-light.z);
 tint=mix(vec3(.26,.46,.58),sunColor*mix(1.44,2.58,fine),vis);
 opacity=launch*(.44+.43*fine)*smoothstep(.001,.026,rise)*(1.-smoothstep(.13,.39,age))*(1.-smoothstep(10.,15.,cp.w));
}
`;

// Whitewater is a second surface over the displaced water. The simulated
// thickness is measured in metres in the same coordinates as the ocean mesh.
export const buildWhitewater=`
varying vec2 vUv;
void main(){
 vec2 rest=(vUv-.5)*38.+vec2(0.,5.);
 vec4 w=textureLod(field,vUv,0.);
 vec2 p=rest+w.xy;
 vec4 history=textureLod(tide,fieldUV(p),0.);
 float inBay=insideField(rest);
 float depth=w.z-bottom(p);
 if(submerged>.5||depth<-.012||inBay<.001){gl_FragColor=vec4(0.);return;}
 float windK=clamp(wind/12.,0.,1.5);
 float shoreK=1.-smoothstep(.88,2.3,shore(p));
 float wet=smoothstep(-.004,.022,depth);
 float stone=(1.-smoothstep(.48,.72,rocks(p).g))*wet;
 float shallow=1.-smoothstep(.015,.236+.057*windK,depth);
 float bank=max(history.g*.97,shallow*shoreK*.63);
 float wash=bank*(1.-smoothstep(.14,.42,depth));
 // The height ratio history supplies the lifespan. Bias the densest caps to
 // raised, converging water rather than painting the whole trough white.
 vec2 texel=vec2(1./atlasSize,0.);
 vec4 a=textureLod(field,vUv-texel,0.),b=textureLod(field,vUv+texel,0.);
 vec4 c=textureLod(field,vUv-texel.yx,0.),d=textureLod(field,vUv+texel.yx,0.);
 float compressed=dot(vec2(a.x-b.x,c.y-d.y),vec2(.5*atlasSize/38.));
 float steep=smoothstep(.065,.45,compressed);
 float cap=smoothstep(.045,.78,.52*w.a+.12*(a.a+b.a+c.a+d.a));
 float breaking=cap*smoothstep(-.077,.11+w.z*.05,w.z)*(.55+.45*steep);
 float collision=stone*(.26+.58*history.b)*(.57+.43*smoothstep(-.05,.14,w.z));
 float potential=max(breaking,max(collision,wash))*wet*inBay;
 if(potential<.012){gl_FragColor=vec4(0.);return;}
 vec2 q=mix(rest,p,.36)+vec2(.18,.31)*t;
 vec2 eddy=vec2(sin(q.y*4.6-t),cos(q.x*5.1+t))*.063;
 float rolls=noise(3.65*(q+eddy));
 float curd=noise((q+eddy*.43)*10.3-.39*t);
 float speckle=noise(q*18.7+vec2(.4,-1.05)*t);
 float cluster=.50*rolls+.33*curd+.17*speckle;
 float activeFront=smoothstep(.001,.019,depth)*(1.-smoothstep(.034,.114,depth));
 float finger=noise((q+eddy)*1.68+vec2(.17,-.25)*t);
 float mass=clamp(potential*(.49+.56*cluster+.26*finger)+.34*(cluster-.48),0.,1.);
 float amount=mass*smoothstep(.012,.15,potential);
 float crown=max(breaking,collision);
 float depthM=mix(.011+.041*activeFront,.055+.026*windK,crown);
 float lift=depthM*amount*(.31+.91*smoothstep(.15,.82,cluster));
 lift+=.005*amount*speckle;
 float launch=max(crown*steep,max(activeFront*wash*.73,collision));
 gl_FragColor=vec4(lift,amount,launch,cluster);
}
`;

export const raisedVertex=`
uniform sampler2D aeration;
varying vec2 restPos;
varying vec3 surface;
varying float rise;
void main(){
 restPos=position.xz;
 vec2 uv=fieldUV(restPos);
 vec3 displacement=textureLod(field,uv,0.).xyz;
 rise=textureLod(aeration,uv,0.).r*insideField(restPos);
 surface=vec3(restPos+displacement.xy,displacement.z+rise).xzy;
 gl_Position=projectionMatrix*viewMatrix*vec4(surface,1.);
}
`;
export const raisedFragment=`
uniform sampler2D aeration,zBuf;
uniform vec2 viewport;
varying vec2 restPos;
varying vec3 surface;
varying float rise;
vec3 foamPoint(vec2 uv){
 vec3 v=textureLod(field,uv,0.).xyz;
 return vec3((uv-.5)*38.+vec2(0,5)+v.xy,v.z+textureLod(aeration,uv,0.).r).xzy;
}
void main(){
 vec3 eyeVector=cameraPosition-surface;
 float range=length(eyeVector);
 vec3 eyeRay=eyeVector/max(.01,range);
 vec2 uv=fieldUV(restPos);
 vec3 dx=dFdx(surface),dy=dFdy(surface);
 float pixel=max(length(dx),length(dy));
 float fade=1.-smoothstep(13.,18.,range);
 if(rise<.00045||fade<.001||gl_FragCoord.z>=textureLod(zBuf,gl_FragCoord.xy/viewport,0.).x)discard;
 vec4 gas=textureLod(aeration,uv,0.);
 vec2 stepUV=vec2(1./atlasSize,0.);
 vec3 across=foamPoint(uv+stepUV)-foamPoint(uv-stepUV);
 vec3 run=foamPoint(uv+stepUV.yx)-foamPoint(uv-stepUV.yx);
 vec3 N=normalize(cross(run,across));
 vec3 geometric=normalize(cross(dx,dy));
 N=normalize(N+.18*geometric);
 float edge=1.-smoothstep(.035,.123,surface.y-bottom(surface.xz));
 vec4 reef=rocks(surface.xz);
 float rock=1.-smoothstep(.50,.76,reef.g);
 vec4 f=faceBubbles(surface,restPos,N,edge,rock,pixel);
 float density=smoothstep(.001,.027,rise);
 float lace=seaLace(f,clamp(.24+.58*gas.g,0.,1.));
 float fill=smoothstep(.47,.97,gas.g+.68*(f.b-.5)+.20*(f.a-.45));
 float alpha=mix(lace,max(lace,fill),.68*density);
 alpha*=mix(.79,1.,smoothstep(.27,.69,f.g+.26*f.b));
 alpha*=fade*smoothstep(.0006,.012,rise)*smoothstep(.03,.49,gas.g);

 // Microrelief from the froth is measured in its tangent plane. Avoid screen
 // vertical embossing when the surface rolls over or is seen almost edge on.
 float height=(.44*f.r+.31*f.g+.25*f.a)*.007;
 vec3 r1=cross(dy,N),r2=cross(N,dx);
 float det=dot(dx,r1);
 vec3 bump=sign(det)*(dFdx(height)*r1+dFdy(height)*r2)/max(abs(det),1.e-8);
 if(alpha<.014)discard;
 N=normalize(N-bump/(1.+length(bump)*1.18));
 // A second sample toward the sun measures local occlusion by the leading rim.
 vec2 lookUV=uv+sun.xz*(.088/38.);
 float block=textureLod(aeration,lookUV,0.).r-rise;
 float contact=1.-.61*smoothstep(.002,.041,block);
 float visible=shadow(surface+N*.012)*sunlight(surface);
 float ambient=.42+.45*max(N.y,0.)+.13*gas.a;
 float diffuse=smoothstep(-.22,1.,dot(N,sun));
 float rim=pow(1.-clamp(dot(eyeRay,N),0.,1.),3.);
 vec3 scatter=mix(vec3(.14,.31,.36),vec3(.74,.82,.86),.24+.67*density);
 vec3 sky=scatter*ambient*mix(vec3(.49,.61,.79),vec3(.44,.35,.33),dusk)*(.58+.42*reef.b);
 vec3 sunlightOnFoam=sunColor*visible*(.23+diffuse*1.52+rim*.31);
 float shine=pow(max(0.,dot(N,normalize(eyeRay+sun))),61.);
 vec3 col=(sky+sunlightOnFoam)*contact*(.49+.45*f.g+.36*f.a+.24*gas.a);
 col+=sunColor*visible*shine*(.74+f.r*1.55);
 gl_FragColor=vec4(haze(col,range),alpha);
}
`;

