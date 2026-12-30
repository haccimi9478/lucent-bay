import * as T from 'three';
// Sample the same displacement maps as the ocean, to place a skipping pebble on moving water.
export function skipping(world,u,dist,ripple,sound){
 const maps=[u.band0,u.band1,u.band2].map(o=>o.value.image.data);
 const half=T.DataUtils.fromHalfFloat,reef=u.reefMap.value.image.data;
 function sample(i,x,z,a,s,L){
  const fx=(x+Math.sin(a)*u.t.value*s)*512/L-.5,fz=(z+Math.cos(a)*u.t.value*s)*512/L-.5;
  const X=Math.floor(fx),Z=Math.floor(fz),U=fx-X,V=fz-Z,m=maps[i];
  const value=(x,y)=>half(m[((x&511)+(y&511)*512)*4+2]);
  return T.MathUtils.lerp(T.MathUtils.lerp(value(X,Z),value(X+1,Z),U),T.MathUtils.lerp(value(X,Z+1),value(X+1,Z+1),U),V);
 }
 function height(x,z){
  const w=Math.min(2.48,u.wind.value/7.2),d=dist(x,z),p=u.amps.value;
  const t=u.t.value,s=Math.sin,c=Math.cos,ss=T.MathUtils.smoothstep;
  const k=4*(Math.floor((x+19)*1024/38)+1024*Math.floor((z+14)*1024/38));
  const shelter=reef[k+3]/255||0,edge=reef[k+1]/255||1;
  const a=sample(0,x,z,.39,1.83,48)*(.62*w+.37)*p.x;
  const b=(.84*sample(1,x,z,.58,1.17,13)+.43*sample(1,.8*x-.6*z,.6*x+.8*z,.44,1.39,17))*(.85*w+.056)*p.y;
  const r=sample(2,x,z,.19,.60,3.6)*Math.min(1.54,.95*w)*p.z;
  const along=.824*x-.566*z;
  let v=(a+b+r)*(.012+.988*ss(d,-.09,u.shoreWidth.value))*(1-.4*shelter);
  const phi=t*1.75+Math.max(-.1,d)*1.62-.27*x+.21*s(1.31*along)+.56*s(.42*t-.45*along);
  const f=s(phi),packet=.72+.16*s(.69*t-.68*along)+.12*c(t*.84+.94*along);
  v+=(1-ss(d,1.18,4.2))*(.057*w+.054)*(.25+.75*p.x)*packet*(f+.41*f*f+.09*s(2*phi));
  v+=(1-ss(d,-.1,1.75))*.018*s(3.1*t-.58*along+s(along*.73))*(.4+.6*w);
  if(d<1.8){
   const fold=7.12*d+5.69*t+.53*s(2.93*along+1.1*t)+.32*c(4.8*along-t);
   const wrinkle=s(fold)+.36*s(1.85*fold-4.2*along);
   v+=(1-ss(d,.26,1.8))*wrinkle*(.003+.0055*w)*(.25+.75*p.y)*(.77+.23*f);
  }
  v+=(1-ss(Math.abs(edge-.5)*3.125,.015,.7))*(.022+.032*w)*s((edge-.5)*13.-t*3.8+along*1.2);
  return Math.max(v,-Math.max(0,d)*.062-.165*(1-ss(d,.038,.68)));
 }
 const pebble=new T.Mesh(new T.IcosahedronGeometry(.046,1),new T.MeshBasicMaterial({color:0x685750}));
 pebble.scale.y=.53;pebble.visible=false;world.add(pebble);
 const count=74,coords=new Float32Array(count*3),speeds=new Float32Array(count*3);
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.BufferAttribute(coords,3).setUsage(T.DynamicDrawUsage));
 const spray=new T.Points(geo,new T.ShaderMaterial({
  vertexShader:'void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(13./-p.z,1.,6.);}',
  fragmentShader:'void main(){vec2 q=gl_PointCoord-.5;if(dot(q,q)>.23)discard;gl_FragColor=vec4(1.24,1.48,1.58,.76);}',
  transparent:true,depthWrite:false
 }));spray.visible=false;spray.frustumCulled=false;world.add(spray);
 const a=new T.Vector3(),b=new T.Vector3(),dir=new T.Vector3();
 let time=0,duration=0,index=0,life=0;
 function start(origin,aim,x,z){
  dir.copy(aim);a.copy(origin);a.y-=.19;a.x+=.23*dir.z;a.z-=.23*dir.x;
  b.set(x,height(x,z),z);
  duration=.28+.031*a.distanceTo(b);time=0;index=0;pebble.visible=true;
 }
 function update(d){
  if(spray.visible){
   life-=d;
   for(let k=0;k<coords.length;k+=3){speeds[k+1]-=9.81*d;coords[k]+=speeds[k]*d;coords[k+1]+=speeds[k+1]*d;coords[k+2]+=speeds[k+2]*d;}
   geo.attributes.position.needsUpdate=true;spray.visible=life>0;
  }
  if(!pebble.visible)return;
  time+=d;let f=Math.min(1,time/duration);
  b.y=height(b.x,b.z);pebble.position.lerpVectors(a,b,f);
  pebble.position.y+=4.905*duration*duration*f*(1-f);
  pebble.rotation.z+=d*19;
  if(f<1)return;
  ripple(b.x,b.z,1.76-.42*index);sound(index);life=.48;
  for(let k=0;k<coords.length;k+=3){
   const ang=Math.random()*Math.PI*2,v=.41+Math.random()*1.24;
   coords[k]=b.x;coords[k+1]=b.y+.045;coords[k+2]=b.z;
   speeds[k]=v*Math.cos(ang);speeds[k+1]=(.79+Math.random()*1.73)*(1-index*.14);speeds[k+2]=v*Math.sin(ang);
  }
  geo.attributes.position.needsUpdate=true;spray.visible=true;
  a.copy(b);index++;time=0;duration=.392-.048*index;
  b.addScaledVector(dir,duration*4.88);b.y=height(b.x,b.z);
  if(index===3||dist(b.x,b.z)<.28)pebble.visible=false;
 }
 return {update,start,height};
}
