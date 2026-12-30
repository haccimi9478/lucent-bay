import * as T from 'three';
import {bakeFoam} from './foam.js';
import {bakeClouds} from './atmosphere.js';
import * as S from './shaders.js';
import {breakerSpray} from './spray.js';
import {duneGrass} from './dunes.js';
import {barramundi} from './barramundi.js';
import {controls} from './play.js';
const $=s=>document.querySelector(s), A=window.bayAssets;
const read=k=>{let v=atob(A[k]);A[k]=null;let b=new Uint8Array(v.length);for(let i=0;i<v.length;i++)b[i]=v.charCodeAt(i);return b.buffer};
function fail(e){$('#loader').hidden=false;$('#loader').textContent='WebGL 2 加载失败 · '+(e.message||e);console.error(e)}
window.addEventListener('error',e=>fail(e.error||e.message));
async function start(){
 const canvas=$('#world');
 const r=new T.WebGLRenderer({canvas,alpha:false,antialias:false,powerPreference:'high-performance'});
 r.autoClear=false;r.info.autoReset=false;
 if(!r.extensions.has('EXT_color_buffer_float'))throw Error('请打开浏览器硬件加速后重新载入');
 const mobile=matchMedia('(pointer:coarse)').matches;
 const world=new T.Scene(),sea=new T.Scene(),quad=new T.Scene();
 const cam=new T.PerspectiveCamera(41.7,1,.04,1250),refcam=cam.clone();
 const ortho=new T.OrthographicCamera(-1,1,1,-1,0,2);
 const target=(w,h,z=false,depthTexture=false)=>new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthBuffer:z,depthTexture:depthTexture?new T.DepthTexture(w,h,T.UnsignedIntType):null});
 const size=mobile?512:768;
 const atlas=[target(size,size),target(size,size)];
 const history=[target(size,size),target(size,size)];
 const froth=target(size,size);
 const reef=new T.DataTexture(new Uint8Array(read('reef')),1024,1024,T.RGBAFormat,T.UnsignedByteType);
 reef.minFilter=reef.magFilter=T.LinearFilter;reef.needsUpdate=true;
 const focusSize=mobile?320:768,focus=target(focusSize,focusSize);
 focus.texture.generateMipmaps=true;
 focus.texture.minFilter=T.LinearMipMapLinearFilter;
 const terrain=target(8,8,true,true),mirror=target(8,8,true,true),lake=target(8,8,true,true),mist=target(8,8);
 // An independent orthographic radiance/height buffer for rays leaving the camera frustum.
 const bedSize=mobile?448:768;
 const seafloor=target(bedSize,bedSize,true);
 const downward=new T.OrthographicCamera(-12,12,12,-12,.1,42);
 downward.up.set(0,0,-1);downward.position.set(0,16,5);downward.lookAt(0,0,5);downward.layers.set(1);
 const shadowRT=new T.WebGLRenderTarget(2048,2048,{depthTexture:new T.DepthTexture(2048,2048,T.UnsignedIntType)});
 const cloudLight=target(mobile?1536:3072,mobile?384:768);
 cloudLight.texture.wrapS=T.RepeatWrapping;cloudLight.texture.generateMipmaps=true;
 cloudLight.texture.minFilter=T.LinearMipMapLinearFilter;
 function volume(id,w,h,d,tile){
  const tex=new T.Data3DTexture(new Uint8Array(read(id)),w,h,d);
  tex.format=T.RedFormat;tex.type=T.UnsignedByteType;
  tex.minFilter=tex.magFilter=T.LinearFilter;
  if(tile)tex.wrapS=tex.wrapT=tex.wrapR=T.RepeatWrapping;
  tex.unpackAlignment=1;tex.needsUpdate=true;return tex;
 }
 const uniforms={};
 const set=(k,v)=>uniforms[k]={value:v};
 const rings=Array.from({length:6},()=>new T.Vector4(0,0,9,0));
 Object.entries({sun:new T.Vector3(),sunColor:new T.Vector3(),dusk:0,cloudsDrift:new T.Vector2(),
  vapor:volume('vapor',128,128,128,true),reefDistance:volume('reefDistance',256,256,96,false),cloudLight:cloudLight.texture,
  fishWake:new T.Vector4(0,0,0,0),submerged:0,waterZ:lake.depthTexture,mist:mist.texture,worldFromClip:new T.Matrix4(),eye:cam.position,
  floorBuffer:seafloor.texture,overhead:0,t:.61,dt:.016,wind:7.2,shoreWidth:3.2,threshold:.85,gain:1,amps:new T.Vector3(1,1,1),mirror:0,atlasSize:size,rings,
  viewport:new T.Vector2(),opaque:terrain.texture,zBuf:terrain.depthTexture,reflection:mirror.texture,mirrorDepth:mirror.depthTexture,mirrorVP:new T.Matrix4(),shade:shadowRT.depthTexture,
  aeration:froth.texture,field:atlas[0].texture,last:atlas[1].texture,reefMap:reef,tide:history[0].texture,caustic:focus.texture,focusSize,init:1,sunMatrix:new T.Matrix4()}).forEach(([k,v])=>set(k,v));
 for(let i=0;i<5;i++){
  let tex=new T.DataTexture(new Uint16Array(read('band'+i)),512,512,T.RGBAFormat,T.HalfFloatType);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;
  tex.minFilter=T.LinearMipMapLinearFilter;tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
  set(i<3?'band'+i:'caus'+(i-3),tex);
 }
 const loader=new T.TextureLoader();
 const textures={};
 await Promise.all(['diff0','diff1','diff2','nor_gl0','nor_gl1','nor_gl2'].map(async k=>{
  const url=URL.createObjectURL(new Blob([read(k)],{type:'image/jpeg'}));
  let tex=await loader.loadAsync(url);URL.revokeObjectURL(url);
  if(k.startsWith('diff'))tex.colorSpace=T.SRGBColorSpace;
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;
  textures[k]=tex;
 }));
 const shader=(v,f,props={},u={})=>new T.ShaderMaterial({vertexShader:v,fragmentShader:f,uniforms:{...uniforms,...u},...props});
 const fullscreen=f=>shader(S.flat,f,{depthWrite:false,depthTest:false},{pic:{value:null}});
 const integrateClouds=fullscreen(bakeClouds);
 const aerate=fullscreen(S.aerate);
 const beams=fullscreen(S.beams),simulate=fullscreen(S.spectrum),remember=fullscreen(S.backwash),copy=fullscreen(S.copy),finish=fullscreen(S.post);
 const highlight=fullscreen(S.extract),soften=fullscreen(S.diffuse),bloom=[target(2,2),target(2,2)];
 soften.uniforms.stepUV={value:new T.Vector2()};
 finish.uniforms.halo={value:bloom[0].texture};
 const plane=new T.Mesh(new T.PlaneGeometry(2,2),simulate);plane.frustumCulled=false;quad.add(plane);
 function blit(material,where,source){
  plane.material=material;material.uniforms.pic.value=source?.texture||null;r.setRenderTarget(where);r.render(quad,ortho);
 }
 // Bake the foam sheet once, not once per frame. Keep the map offline and mip-filtered.
 const sheetSize=mobile?512:1024;
 const foamSheet=new T.WebGLRenderTarget(sheetSize,sheetSize,{
  depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipMapLinearFilter,
  wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping
 });
 const bake=fullscreen(bakeFoam);
 blit(bake,foamSheet);
 set('foamSheet',foamSheet.texture);
 set('foamDensity',sheetSize*.483);
 bake.dispose();
 // Forward-map the refracted rays onto a 20 m patch of seabed. Add illuminance where ray footprints overlap.
 const focusScene=new T.Scene(),rays=mobile?192:400;
 const beam=new T.Mesh(new T.PlaneGeometry(2,2,rays,rays),shader(S.focusVert,S.focusFrag,{
  transparent:true,depthWrite:false,depthTest:false,side:T.DoubleSide,forceSinglePass:true,blending:T.AdditiveBlending
 }));
 beam.frustumCulled=false;focusScene.add(beam);
 const backdrop=new T.Mesh(new T.BoxGeometry(2,2,2),shader(S.skVert,S.skFrag,{side:T.BackSide,depthWrite:false}));
 backdrop.frustumCulled=false;backdrop.renderOrder=-100;world.add(backdrop);
 function lit(k,i){return shader(S.solidVert,S.solidFrag,{side:T.DoubleSide},{kind:{value:k},albedo:{value:textures['diff'+i]},nor:{value:textures['nor_gl'+i]}})}
 const materials=[lit(1,0),lit(1,1),lit(2,0),lit(3,0),lit(3,0)];
 const geometries=[];
 for(let i=0;i<5;i++){
  let buf=read('mesh'+i),[n,m]=new Int32Array(buf,0,2),vs=new Float32Array(buf,8,8*n),ids=new Uint32Array(buf,8+32*n,m);
  for(let k=0;k<vs.length;k+=8){
   let y=vs[k+1];vs[k+1]=vs[k+2];vs[k+2]=y;
   y=vs[k+4];vs[k+4]=vs[k+5];vs[k+5]=y;
  }
  for(let j=0;j<ids.length;j+=3){let tmp=ids[j+1];ids[j+1]=ids[j+2];ids[j+2]=tmp;}
  let g=new T.BufferGeometry(),a=new T.InterleavedBuffer(vs,8);
  for(let [key,s,h] of [['position',3,0],['normal',3,3],['uv',2,6]])g.setAttribute(key,new T.InterleavedBufferAttribute(a,s,h));
  g.setIndex(new T.BufferAttribute(ids,1));g.computeBoundingSphere();geometries.push(g);
 }
 const colliders=[],shoals=[];
 set('shoals',shoals);
 for(const m of materials)m.uniforms.shoals=uniforms.shoals;
 const buried=geometries[0].clone();
 const a=buried.getAttribute('position');
 for(let k=0;k<a.count;k++)a.setY(k,a.getY(k)-3.12*Math.max(.48-a.getY(k),0.));
 buried.computeBoundingSphere();buried.computeVertexNormals();

 function rock(id,xyz,scale,ang,name){
  const o=new T.Mesh(name==='Cape'||name==='Shoal'?buried:geometries[id],materials[id]);o.name=name;
  o.scale.set(...scale);o.position.set(...xyz);o.rotation.y=ang;o.updateMatrixWorld();world.add(o);if(id<=2)o.layers.enable(1);
  if(id<2)colliders.push(o);
 }
 for(let o of A.world.objects){
  const swap=([x,y,z])=>[x,z,y];
  rock(+o.mesh.at(-1),swap(o.pos),swap(o.scale),-o.ang,o.name);
 }
 // Submerged outcrops use the Blender scan, with the base buried below the local slope.
 for(const [x,z,s,h,a] of [[1.25,7.85,.335,.546,.93],[1.63,7.42,.127,.20,-.46],
   [3.87,8.73,.505,.789,2.8],[3.24,8.32,.17,.32,1.3],[2.92,8.04,.085,.11,.02],
   [3.35,7.30,.091,.127,.8],[-.08,9.2,.48,.53,-.2]]){
  shoals.push(new T.Vector3(x,z,s));
  rock(0,[x,bed(x,z)-h*.615,z],[s,h,s*.89],a,'Shoal');
 }
 // The scanned cliff does not include geology below the tide line.
 rock(0,[-2.58,-1.617,12.76],[2.35,1.29,1.96],-.628,'Shoal');
 rock(0,[-.27,-1.757,13.26],[1.22,1.37,1.09],.63,'Shoal');
 // Extend the cove behind the starting camera so the player can turn inland.
 for(let [x,z,s,h,ad] of [[-11,0,2.1,3.6,.5],[-14,-4,3.8,4.,1.4],[11,-15,3,4.8,.9],[16,-11,3.1,4,1.6],[-7.4,-17.3,4.1,4.4,2.3],[4.5,-20.,4.7,5.2,-1.7],[-16,-11,4.2,4.5,1.4],[1.4,-13.7,1.4,1.6,.04],[-4.4,-9.8,1.28,1.52,-.61],[7.33,-11.,2.35,2.04,.41]]){
  rock(0,[x,bed(x,z)-h*.552,z],[s,h,s],ad,'Cape');
 }
 function dist(x,z){return (z+.72*x-.095-.32*Math.sin(1.33*x+.2)-.095*Math.sin(x*3.75+.15)-.035*Math.sin(x*7.4+z*1.7))/1.23;}
 function bed(x,z){
  let d=dist(x,z),s=Math.sin;
  return -d*(.122+.065*Math.min(1,Math.max(0,d/8)))+(s(1.74*x+.3*z)*.027+.015*Math.cos(2*z+x*.8)+s(x*4+z*2.4)*.009)*Math.min(1,Math.abs(d))+.002*s(x*15+z*3.1)*s(z*10)+Math.min(1,Math.max(0,(-d-5)/10))*(2+.69*s(x*.61)+.72*s(.42*z)+.22*s(1.3*x+.35*z));
 }
 function grid(n,l,tail,water){
  const endpoints=[];
  for(let i=-n-tail;i<=n+tail;i++){
   let d=Math.abs(i);endpoints.push(Math.sign(i)*(d<n?l*d/n:l+.56*(Math.exp((d-n)/(tail)*(water?7.6:4.9))-1)));
  }
  const m=endpoints.length,vs=new Float32Array(m*m*3),ix=new Uint32Array((m-1)**2*6);
  for(let z=0,v=0,j=0;z<m;z++)for(let x=0;x<m;x++){
   let X=endpoints[x],Z=endpoints[z]+(water?4.:0.);
   vs[v++]=X;vs[v++]=water?0:bed(X,Z);vs[v++]=Z;
   if(x<m-1&&z<m-1){let a=z*m+x;ix[j++]=a;ix[j++]=a+m;ix[j++]=a+1;ix[j++]=a+1;ix[j++]=a+m;ix[j++]=a+m+1;}
  }
  let g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(vs,3));g.setIndex(new T.BufferAttribute(ix,1));
  if(!water)g.computeVertexNormals();return g;
 }
 const beach=new T.Mesh(grid(178,16,44,false),lit(0,2));world.add(beach);beach.layers.enable(1);
 const swell=new T.Mesh(grid(mobile?176:284,14,80,true),shader(S.seaVert,S.seaFrag,{side:T.DoubleSide}));
 swell.frustumCulled=false;sea.add(swell);
 // Render a separate, raised and perforated mesh over the actual water.
 const crestMaterial=shader(S.crestVert,S.crestFrag,{
  side:T.DoubleSide,transparent:true,depthWrite:true,forceSinglePass:true
 });
 const whitewater=new T.Group();
 const vertices=swell.geometry.attributes.position,indices=swell.geometry.index.array;
 const side=Math.sqrt(vertices.count),step=mobile?56:84;
 // Reuse water vertices and cull whole patches behind the camera or on dry land.
 // Split only the index buffer. Conservative bounds include the moving wave tips.
 for(let z=0;z<side-1;z+=step)for(let x=0;x<side-1;x+=step){
  const h=Math.min(step,side-z-1),w=Math.min(step,side-x-1);
  const x0=Math.max(-19.5,vertices.getX(x)),x1=Math.min(19.5,vertices.getX(x+w));
  const z0=Math.max(-14.5,vertices.getZ(z*side)),z1=Math.min(24.5,vertices.getZ((z+h)*side));
  if(x0>=x1||z0>=z1||z1+.72*x1<-5.5)continue;
  const patch=new T.BufferGeometry(),cells=new Uint32Array(w*h*6);
  for(let j=0;j<h;j++){
   const start=((z+j)*(side-1)+x)*6;
   cells.set(indices.subarray(start,start+w*6),j*w*6);
  }
  patch.setAttribute('position',vertices);
  patch.setIndex(new T.BufferAttribute(cells,1));
  patch.boundingSphere=new T.Sphere(new T.Vector3((x0+x1)*.5,0,(z0+z1)*.5),Math.hypot(x1-x0,z1-z0)*.5+2.4);
  const tile=new T.Mesh(patch,crestMaterial);tile.renderOrder=1;whitewater.add(tile);
 }
 sea.add(whitewater);
 breakerSpray(sea,uniforms,mobile);
 duneGrass(world,bed,dist,uniforms);
 // A sparse distribution of suspended grains, never rendered above the interface.
 const sediment=new Float32Array(3*870);
 for(let i=0;i<sediment.length;i++)sediment[i]=(Math.sin((i+1)*173.381)*15476.573%1+1)%1;
 const moteShape=new T.BufferGeometry();
 moteShape.setAttribute('position',new T.Float32BufferAttribute(sediment,3));
 const motes=new T.Points(moteShape,shader(S.motesVert,S.motesFrag,{transparent:true,depthWrite:false}));
 motes.frustumCulled=false;motes.renderOrder=6;sea.add(motes);
 const light=new T.OrthographicCamera(-24,24,24,-24,.1,108);
 const occluders=new T.MeshDepthMaterial({side:T.DoubleSide});
 let currentLight=-1;
 function relight(mode){
  currentLight=mode;
  const [x,y,z,rgb,dusk]=[
   [-.0183586,.4851899,.8742161,[1.,.892,.728],.0],
   [.44,.87,.41,[1.,.983,.948],.0],
   [.226,.117,.97,[1.28,.58,.224],1.]
  ][mode];
  uniforms.sun.value.set(x,y,z).normalize();
  uniforms.sunColor.value.fromArray(rgb);uniforms.dusk.value=dusk;
  light.position.copy(uniforms.sun.value).multiplyScalar(55);light.lookAt(0,0,0);light.updateMatrixWorld();
  uniforms.sunMatrix.value.multiplyMatrices(light.projectionMatrix,light.matrixWorldInverse);
  backdrop.visible=false;world.overrideMaterial=occluders;
  const moving=[input.angling.fish,input.angling.float,input.angling.drops].filter(o=>o.visible);
  for(const o of moving)o.visible=false;
  r.setRenderTarget(shadowRT);r.clear();r.render(world,light);world.overrideMaterial=null;backdrop.visible=true;
  for(const o of moving)o.visible=true;
  blit(integrateClouds,cloudLight);
 }
 const fishModel=await barramundi(read('fish'),uniforms);
 const input=controls({fishModel,canvas,cam,uniforms,rings,bed,dist,colliders,world,audio:read('audio'),mobile});
 let resolution=1,frames=0,flip=0,avg=16;
 function resize(){
  const w=innerWidth,h=innerHeight;
  cam.aspect=w/h;cam.updateProjectionMatrix();
  let ratio=Math.min(devicePixelRatio,Math.sqrt((mobile?1100000:2450000)/(w*h)))*resolution*(mobile?.84:.92);
  r.setSize(Math.round(w*ratio),Math.round(h*ratio),false);
  const W=canvas.width,H=canvas.height;
  terrain.setSize(W,H);lake.setSize(W,H);mist.setSize(Math.ceil(W/3),Math.ceil(H/3));
  for(let b of bloom)b.setSize(Math.ceil(W/4),Math.ceil(H/4));
  mirror.setSize(Math.ceil(W*.52),Math.ceil(H*.52));
  uniforms.viewport.value.set(W,H);
 }
 let resizePending=false;
 resize();window.addEventListener('resize',()=>{resizePending=true;});
 const look=new T.Vector3();
 let prev=performance.now();
 function frame(now){
  const elapsed=now-prev;prev=now;const delta=Math.min(.066,Math.max(.001,elapsed*.001));
  // Resizing clears the backbuffer. Always follow it with a render in this same frame.
  if(resizePending){resize();resizePending=false;}
  r.info.reset();input.step(delta);
  const U=uniforms;
  if(currentLight!==input.light)relight(input.light);
  U.cloudsDrift.value.set(.31*Math.sin(U.t.value*.011),.26*Math.sin(U.t.value*.016));
  U.dt.value=input.paused?0:delta;
  if(!input.paused)U.t.value+=delta*(.66+.047*U.wind.value);
  flip=1-flip;U.last.value=atlas[1-flip].texture;
  blit(simulate,atlas[flip]);U.field.value=atlas[flip].texture;
  U.tide.value=history[1-flip].texture;
  blit(remember,history[flip]);U.tide.value=history[flip].texture;U.init.value=0;
  whitewater.visible=!U.submerged.value;
  if(whitewater.visible)blit(aerate,froth);
  r.setRenderTarget(focus);r.clear();r.render(focusScene,ortho);
  U.overhead.value=1;r.setRenderTarget(seafloor);r.clear();r.render(world,downward);U.overhead.value=0;
  cam.getWorldDirection(look);
  refcam.position.copy(cam.position);refcam.position.y*=-1;
  refcam.projectionMatrix.copy(cam.projectionMatrix);refcam.up.set(0,-1,0);
  look.y*=-1;refcam.lookAt(look.add(refcam.position));
  U.mirror.value=1;r.setRenderTarget(mirror);r.clear();r.render(world,refcam);
  U.mirrorVP.value.multiplyMatrices(refcam.projectionMatrix,refcam.matrixWorldInverse);
  U.mirror.value=0;r.setRenderTarget(terrain);r.clear();r.render(world,cam);
  r.setRenderTarget(lake);r.clear();blit(copy,lake,terrain);r.render(sea,cam);
  U.worldFromClip.value.multiplyMatrices(cam.matrixWorld,cam.projectionMatrixInverse);
  blit(beams,mist);
  if(input.angling.active){
   const {scene,camera}=input.angling.gear;
   r.setRenderTarget(lake);r.clearDepth();r.render(scene,camera);
  }
  blit(highlight,bloom[0],lake);
  soften.uniforms.stepUV.value.set(1/bloom[0].width,0);blit(soften,bloom[1],bloom[0]);
  soften.uniforms.stepUV.value.set(0,1/bloom[0].height);blit(soften,bloom[0],bloom[1]);
  r.setRenderTarget(null);r.clear();blit(finish,null,lake);
  if(frames===0)$('#loader').hidden=true;
  if(elapsed<145)avg=avg*.94+.06*elapsed;
  if(++frames%90===0){
   if(avg>22&&resolution>.64){resolution-=.12;resizePending=true;}
   else if(avg<17.55&&resolution<.999){resolution+=.12;resizePending=true;}
   $('#perf').textContent=Math.round(1000/avg)+' FPS  ·  '+canvas.width+' × '+canvas.height;
  }
  requestAnimationFrame(frame);
 }
 for(let target of [...atlas,...history]){r.setRenderTarget(target);r.setClearColor(0,0);r.clear();}
 requestAnimationFrame(frame);
}
start().catch(fail);
