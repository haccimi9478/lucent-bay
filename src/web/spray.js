import * as T from 'three';
import {sprayVert, sprayFrag, plumeVert} from './shaders.js';

// Group droplets into short-lived jets at actual waterline crossings of the Blender mesh.
export function breakerSpray(scene,u,mobile){
 const map=u.reefMap.value.image,src=map.data,candidates=[];
 const n=map.width;
 let seed=3301;
 function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
 for(let j=1;j<n-1;j++)for(let i=1;i<n-1;i++){
  const k=4*(i+n*j)+1,x=(i+.5)*38/n-19,z=(j+.5)*38/n-14;
  if(src[k]<131||src[k]>144||z+.72*x<.57)continue;
  const dx=src[k+4]-src[k-4],dz=src[k+n*4]-src[k-n*4];
  const l=Math.hypot(dx,dz);
  if(l<.5||(dx*.46+dz*.88)/l<-.8&&rand()<.83)continue;
  candidates.push([x,z,dx/l,dz/l]);
 }
 // Small bursts, not continuous sheets of particles. Give nearby emitters
 // more samples and skip the offshore patch beyond the breaking zone.
 const patches=mobile?2900:8800,drops=mobile?5:8;
 const origins=[],jitter=[];
 for(let j=0;j<patches;j++){
  const a=rand()*Math.PI*2,range=.34+Math.sqrt(rand())*9.5;
  const x=Math.sin(a)*range,z=Math.cos(a)*range+3.52,phase=rand();
  if(.72*x+z<-1.75)continue;
  for(let k=0;k<drops;k++){
   origins.push(x+(rand()-.5)*.075,phase,z+(rand()-.5)*.075);
   jitter.push(rand(),rand(),rand(),rand());
  }
 }
 const emitter=new T.BufferGeometry();
 emitter.setAttribute('position',new T.Float32BufferAttribute(origins,3));
 emitter.setAttribute('randoms',new T.Float32BufferAttribute(jitter,4));
 const plume=new T.Points(emitter,new T.ShaderMaterial({
  uniforms:u,vertexShader:plumeVert,fragmentShader:sprayFrag,transparent:true,depthTest:true,depthWrite:false
 }));
 plume.frustumCulled=false;plume.renderOrder=3;scene.add(plume);
 if(candidates.length===0)return;
 const groups=mobile?232:490,per=mobile?18:30,count=groups*per;
 const points=new Float32Array(3*count),random=new Float32Array(4*count),direction=new Float32Array(count*2);
 for(let g=0;g<groups;g++){
  const [x,z,dx,dz]=candidates[Math.floor(rand()*candidates.length)],clock=rand();
  for(let i=0;i<per;i++){
   let k=g*per+i;
   points.set([x,clock,z],k*3);direction.set([dx,dz],k*2);
   random.set([rand(),rand(),rand(),i===0?1:rand()*.92],k*4);
  }
 }
 const geo=new T.BufferGeometry();
 for(let [key,data,sz] of [['position',points,3],['spraySeed',random,4],['outward',direction,2]])geo.setAttribute(key,new T.BufferAttribute(data,sz));
 const spray=new T.Points(geo,new T.ShaderMaterial({
  uniforms:u,vertexShader:sprayVert,fragmentShader:sprayFrag,transparent:true,depthTest:true,depthWrite:false
 }));
 spray.frustumCulled=false;spray.renderOrder=4;scene.add(spray);
}
