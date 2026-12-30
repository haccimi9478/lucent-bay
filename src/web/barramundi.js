import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';

// Microsoft BarramundiFish (CC0). Model local -Z points toward the mouth.
// Use the same mesh in the camera, reflection, height map and catch display.
export async function barramundi(buffer,u){
 const gltf=await new GLTFLoader().parseAsync(buffer,'');
 const source=gltf.scene.children[0],m=source.material;
 const tail={value:0},effort={value:.15},display={value:0};
 const mat=new T.ShaderMaterial({
  uniforms:{sun:u.sun,sunColor:u.sunColor,albedo:{value:m.map},norm:{value:m.normalMap},surface:{value:m.roughnessMap},
    overhead:u.overhead,mirror:u.mirror,caustic:u.caustic,gain:u.gain,tail,effort,display},
  vertexShader:`
   attribute vec4 tangent;
   uniform float tail,effort,display;
   varying vec2 st;varying vec3 wp,N,A,B,localP;
   void main(){
    vec3 p=position-vec3(0.,.114,-.318);
    float s=p.z/.643;
    float a=.022+effort*.122;
    float beat=tail-s*5.36;
    float slope=a*(2.*s*sin(beat)-s*s*5.36*cos(beat))/.643;
    p.x+=s*s*a*sin(beat);
    p.y+=s*.01*effort*sin(tail*.63);
    p.z-=s*s*s*a*(.11+.059*cos(beat*2.));
    float c=inversesqrt(1.+slope*slope);
    mat3 bend=mat3(vec3(c,0.,-slope*c),vec3(0.,1.,0.),vec3(c*slope,0.,c));
    st=uv;localP=position;
    N=normalize(mat3(modelMatrix)*bend*normal);
    A=normalize(mat3(modelMatrix)*bend*tangent.xyz);
    B=normalize(cross(N,A))*tangent.w;
    wp=(modelMatrix*vec4(p,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
   }`,
  fragmentShader:`
   uniform vec3 sun,sunColor;
   uniform sampler2D albedo,norm,surface,caustic;
   uniform float overhead,mirror,display,gain;
   varying vec2 st;varying vec3 wp,N,A,B,localP;
   void main(){
    if(mirror>.5&&wp.y<-.016)discard;
    vec3 v=normalize(cameraPosition-wp);
    vec3 map=texture2D(norm,st).xyz*2.-1.;
    vec3 n=normalize(N*map.z+.76*(A*map.x+B*map.y));
    vec3 base=texture2D(albedo,st).rgb;
    vec3 orm=texture2D(surface,st).rgb;
    vec3 L=normalize(mix(sun,vec3(.43,.7,.47),display));
    float deep=max(0.,-wp.y)*(1.-display);
    float focus=texture2D(caustic,(wp.xz-vec2(0.,5.))*.05+.5).r;
    float beams=mix(1.,clamp(focus,.43,2.5),smoothstep(.03,.39,deep)*clamp(gain,0.,1.));
    float lambert=max(0.,dot(n,L)),nh=max(dot(n,normalize(v+L)),0.);
    float rim=pow(max(0.,1.-dot(n,v)),3.);
    vec3 env=mix(vec3(.36,.35,.28),vec3(.84,1.12,1.31),.5+.5*n.y);
    float glint=pow(nh,125.-orm.g*82.)*1.88+pow(nh,15.)*.21;
    vec3 c=base*(env*mix(1.45,1.18,display)+sunColor*lambert*1.86*beams)*(.49+.51*orm.r);
    c+=sunColor*glint*beams+env*(.255*rim+.023+.06*orm.b);
    // Wet scale reflections and a corneal highlight over the painted eye.
    vec3 r=reflect(-v,n);
    float wet=pow(max(0.,1.-abs(r.y-.48)),8.);
    c+=vec3(.32,.57,.78)*wet*(.22+.47*orm.b)*(.52+.53*orm.r);
    vec2 eye=vec2((localP.z+.28355)*1.04,(localP.y-.12415)*1.43);
    float radius=length(eye);
    if(radius<.0115&&abs(localP.x)>.011){
     vec3 iris=mix(vec3(.008,.011,.014),vec3(.56,.365,.14),smoothstep(.0041,.0056,radius));
     iris*=1.-.94*smoothstep(.0075,.0091,radius);
     iris+=1.81*exp(-dot(eye-vec2(.001,.003),eye-vec2(.001,.003))/.0000021);
     c=mix(c,iris,1.-smoothstep(.0087,.0115,radius));
    }
    c*=exp(-vec3(.86,.27,.17)*deep);
    gl_FragColor=vec4(c,overhead>.5?wp.y:1.);
   }`
 });
 const fish=new T.Mesh(source.geometry,mat);
 fish.frustumCulled=false;fish.layers.enable(1);fish.visible=false;
 function swim(dt,power,show=false){
  tail.value+=dt*(4.9+power*17);
  effort.value=power;display.value=show?1:0;
 }
 return {fish,swim};
}

export function floatAndSpray(world,u,ripple){
 const float=new T.Group();world.add(float);float.visible=false;
 const stem=[[-.093,.007,0x151b20],[-.04,.029,0xfcf8d8],[0,.034,0xfcf8d8],[.038,.028,0xff340b],
  [.06,.01,0xff340b],[.096,.008,0x171912],[.128,.008,0xfff9bc],[.15,.008,0x101619],[.206,.011,0xff3505]];
 const positions=[],colors=[],idx=[];
 for(let i=0;i<stem.length;i++){
  const [y,r,c]=stem[i];
  for(let j=0;j<16;j++){
   const a=j*Math.PI/8,k=i*16+j,k2=i*16+(j+1)%16;
   positions.push(Math.sin(a)*r,y,Math.cos(a)*r);
   const tint=new T.Color(c).multiplyScalar(.94+.56*Math.cos(a));
   colors.push(tint.r,tint.g,tint.b);
   if(i)idx.push(k-16,k2-16,k,k,k2-16,k2);
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(idx);
 float.add(new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})));
 const count=192,loc=new T.BufferAttribute(new Float32Array(3*count),3).setUsage(T.DynamicDrawUsage);
 const motion=new Float32Array(3*count),life=new T.BufferAttribute(new Float32Array(count),1).setUsage(T.DynamicDrawUsage);
 const spray=new T.BufferGeometry();spray.setAttribute('position',loc);spray.setAttribute('life',life);
 const drops=new T.Points(spray,new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{viewport:u.viewport,sunColor:u.sunColor},
  vertexShader:`attribute float life;varying float alpha;uniform vec2 viewport;
   void main(){
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    alpha=smoothstep(0.,.18,life);
    gl_PointSize=clamp(viewport.y*(.006+.017*life)/max(.4,gl_Position.w),1.4,6.);
   }`,
  fragmentShader:`varying float alpha;uniform vec3 sunColor;
   void main(){
    vec2 d=gl_PointCoord-.5;
    gl_FragColor=vec4(vec3(.57,.76,.88)+sunColor*2.28,alpha*(1.-smoothstep(.035,.25,dot(d,d))));
   }`
 }));drops.frustumCulled=false;drops.visible=false;world.add(drops);
 let cursor=0;
 function splash(p,strength,waves=.98){
  ripple(p.x,p.z,strength*waves);
  for(let j=0;j<Math.min(count,122*strength);j++){
   const theta=Math.random()*Math.PI*2,speed=(.25+1.22*Math.random())*strength;
   const i=cursor++%count;
   loc.setXYZ(i,p.x+Math.sin(theta)*.054,p.y+.025,p.z+Math.cos(theta)*.054);
   motion[3*i]=speed*Math.sin(theta);motion[3*i+1]=(.74+Math.random()*2.51)*strength;motion[3*i+2]=speed*Math.cos(theta);
   life.setX(i,.19+Math.random()*.43);
  }
  drops.visible=true;
 }
 function update(dt){
  if(!drops.visible)return;
  let live=false;
  for(let i=0;i<count;i++)if(life.getX(i)>0){
   live=true;motion[i*3+1]-=9.81*dt;
   for(let j=0;j<3;j++)loc.array[3*i+j]+=motion[3*i+j]*dt;
   life.setX(i,Math.max(0,life.getX(i)-dt));
  }
  loc.needsUpdate=life.needsUpdate=true;drops.visible=live;
 }
 return {float,splash,update,drops};
}

