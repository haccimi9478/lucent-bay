import * as T from 'three';

// First-person view model. Screen coordinates are normalized after the bay's horizontal flip.
const V=T.Vector3,TAU=Math.PI*2;
export function tackle(u){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(46,1,.01,6);
 const span=2*Math.tan(23*Math.PI/180);
 const point=(x,y,z)=>new V((.5-x)*span*z*camera.aspect,(.5-y)*span*z,-z);
 const painted=new Map();
 function coat(hex,metal=0,grain=0){
  const key=[hex,metal,grain].join('/');
  if(!painted.has(key))painted.set(key,new T.ShaderMaterial({
   uniforms:{base:{value:new T.Color(hex)},metal:{value:metal},grain:{value:grain},sunColor:u.sunColor,dusk:u.dusk},
   vertexShader:`
    varying vec3 N,V; varying vec2 st;
    void main(){
     vec4 p=modelViewMatrix*vec4(position,1.);
     V=-p.xyz; N=normalMatrix*normal;st=uv; gl_Position=projectionMatrix*p;
    }`,
   fragmentShader:`
    varying vec3 N,V; varying vec2 st;
    uniform vec3 base,sunColor;
    uniform float metal,grain,dusk;
    float h(vec2 a){vec3 p=fract(a.xyx*.1031);p+=dot(p,p.yzx+31.32);return fract((p.x+p.y)*p.z);}
    void main(){
     vec3 n=normalize(N),v=normalize(V),r=reflect(-v,n);
     vec3 c=base;
     float d=dot(n,normalize(vec3(.58,.76,.32)))*.5+.5;
     float gl=pow(1.-max(dot(v,n),0.),3.);
     if(grain==1.){
      vec2 g=st*vec2(85.,179.);
      float pores=h(floor(g/vec2(2.,1.)));
      c*=.73+.34*h(floor(g))+.19*h(floor(g*.3))-.5*step(.94,pores);
     } else if(grain==2.){
      vec2 f=vec2(st.x*26.,st.y*18.);
      float a=cos((f.x+f.y)*6.283)*cos((f.x-f.y)*6.283);
      c*=.8+.33*a;
     } else if(grain==3.){
      c*=.76+.27*sin(st.y*175.+st.x*6.28);
     } else if(grain==4.){
      vec2 f=st*vec2(11.,105.);
      c*=.96+.34*cos((f.x+f.y)*6.28)*cos((f.x-f.y)*6.28);
     }
     vec3 env=mix(vec3(.10,.09,.075),vec3(.53,.72,.93),smoothstep(.0,.12,r.y));
     env+=vec3(.78,.85,.87)*pow(max(0.,1.-abs(r.y-.21)),12.);
     env*=.46+.54*smoothstep(-.53,-.15,r.x);
     float bright=pow(max(dot(r,normalize(vec3(.37,.68,-.41))),0.),56.)*6.;
     bright+=pow(max(dot(r,normalize(vec3(.68,.53,.56))),0.),38.)*1.6;
     bright+=pow(max(1.-abs(r.x-.81),0.),25.)*.87;
     vec3 outC=c*(.22+1.06*d*d)*mix(vec3(1.),sunColor,.43);
     outC=mix(outC,c*(.076+env*1.85),metal)+(.018+.25*metal+gl*.35)*env;
     outC+=bright*(.069+metal)*mix(vec3(1.),sqrt(c),metal*.8)*sunColor;
     gl_FragColor=vec4(outC*(1.-.35*dusk),1.);
    }`
  }));
  return painted.get(key);
 }
 const black=coat(0x22282c,.58),carbon=coat(0x252a32,.41,4),steel=coat(0xb5bfc4,.98),gold=coat(0xe4ad60,.97);
 const cork=coat(0xe8b37c,.01,1),grip=coat(0x23201d,.04,2),thread=coat(0x147c78,.27,3);
 const part=(parent,g,m)=>{let mesh=new T.Mesh(g,m);parent.add(mesh);return mesh};
 function cylinder(parent,y0,y1,r0,r1,m){
  const o=part(parent,new T.CylinderGeometry(r1,r0,y1-y0,40),m);o.position.y=(y0+y1)*.5;return o;
 }
 function tube(parent,points,r,m){
  return part(parent,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(q=>new V(...q))),Math.max(8,points.length*3),r,8),m);
 }
 const handle=new T.Group();scene.add(handle);
 // Local units in fractions of viewport height along the grip.
 for(let row of [
  [-.932,-.158,.049,.044,cork],[-.16,-.15,.045,.046,black],[-.15,-.134,.047,.047,steel],
  [-.134,-.131,.048,.048,gold],[-.131,-.104,.047,.043,black],[-.104,-.1,.044,.044,gold],
  [-.1,-.091,.046,.046,steel],[-.091,.025,.045,.038,grip],[.025,.056,.037,.034,cork],
  [.056,.064,.034,.034,gold],[.064,.082,.033,.024,black],[.082,.116,.024,.021,carbon],
  [.116,.121,.022,.022,gold],[.121,.139,.021,.017,black]
 ])cylinder(handle,...row);
 const reel=new T.Group();handle.add(reel);reel.position.set(.119,-.153,-.018);reel.rotation.x=-.32;
 const body=part(reel,new T.SphereGeometry(1,32,20),black);body.scale.set(.062,.084,.051);body.position.y=-.037;
 tube(handle,[[.015,-.111,0],[.045,-.135,0],[.055,-.207,-.01],[.11,-.215,-.012],[.139,-.203,0]],.015,steel);
 tube(handle,[[.019,-.111,.008],[.04,-.135,.009],[.05,-.205,.003],[.097,-.221,-.002]],.008,black);
 for(let row of [[-.025,.017,.054,.065,black],[.017,.025,.066,.066,steel],[.024,.053,.05,.048,black],[.046,.157,.017,.017,steel]])cylinder(reel,...row);
 const spool=new T.Group();reel.add(spool);
 for(let row of [[.046,.052,.072,.072,gold],[.052,.073,.072,.07,black],[.073,.076,.071,.071,gold],[.076,.085,.07,.069,steel],[.085,.088,.071,.071,gold],[.088,.137,.065,.064,thread],[.137,.142,.072,.072,gold],[.142,.145,.071,.069,steel],[.145,.15,.065,.036,black],[.15,.16,.032,.028,gold]])cylinder(spool,...row);
 const bail=new T.Group();reel.add(bail);
 for(let s of [-1,1]){
  tube(bail,[[.025*s,.008,0],[.077*s,.014,0],[.089*s,.041,0],[.09*s,.082,0]],.009,steel);
  const eye=part(bail,new T.SphereGeometry(.014,16,10),black);eye.position.set(.09*s,.086,0);
 }
 tube(bail,[[.092,.083,0],[.09,.12,.038],[.052,.155,.065],[0,.164,.074],[-.058,.15,.06],[-.091,.119,.036],[-.09,.085,0]],.0034,steel);
 const crank=new T.Group();reel.add(crank);crank.position.set(.014,-.036,.036);crank.rotation.x=1.28;
 for(let row of [[0,.015,.038,.036,steel],[.015,.02,.032,.032,gold],[.02,.041,.03,.021,black],[.041,.047,.021,.021,gold]])cylinder(crank,...row);
 tube(crank,[[0,.039,0],[.02,.058,0],[.083,.075,0],[.108,.087,0]],.009,steel);
 const knob=cylinder(crank,.078,.131,.014,.022,grip);knob.position.x=.107;
 const end=cylinder(crank,.131,.136,.021,.02,black);end.position.x=.107;
 const boss=cylinder(crank,.136,.138,.009,.009,steel);boss.position.x=.107;
 const inset=cylinder(crank,.047,.049,.016,.016,steel);
 cylinder(crank,.049,.05,.012,.012,black);
 const sinker=new T.Group();scene.add(sinker);
 const red=coat(0xff421b,.11),ivory=coat(0xece2c3,.1);
 cylinder(sinker,-.041,-.016,.001,.002,black);
 cylinder(sinker,-.016,-.001,.002,.008,ivory);
 cylinder(sinker,-.001,.011,.008,.004,red);
 cylinder(sinker,.011,.026,.004,.002,red);
 cylinder(sinker,.026,.036,.002,.002,black);
 cylinder(sinker,.036,.045,.002,.002,red);
 cylinder(sinker,-.099,-.041,.00046,.00046,ivory);
 tube(sinker,[[0,-.099,0],[0,-.109,0],[.004,-.113,0],[.009,-.111,0],[.009,-.104,0]],.00095,steel);
 const bait=part(sinker,new T.SphereGeometry(1,12,8),gold);bait.position.y=-.098;bait.scale.set(.0038,.009,.004);
 // A circular tapered blank with an independently deformable centerline.
 const N=64,K=14,verts=new Float32Array((N+1)*(K+1)*3),uv=[],index=[];
 for(let i=0;i<=N;i++)for(let j=0;j<=K;j++){
  uv.push(j/K,i/N);
  const a=i*(K+1)+j;if(i<N&&j<K)index.push(a,a+K+1,a+1,a+1,a+K+1,a+K+2);
 }
 const blank=new T.BufferGeometry();blank.setAttribute('position',new T.BufferAttribute(verts,3).setUsage(T.DynamicDrawUsage));
 blank.setAttribute('uv',new T.Float32BufferAttribute(uv,2));blank.setIndex(index);
 const rod=part(scene,blank,carbon);rod.frustumCulled=false;carbon.side=T.DoubleSide;
 const guides=[.23,.41,.56,.685,.79,.88,.95,1].map((t,i)=>{
  const g=new T.Group();scene.add(g);
  const f=1-t,r=.0038+.017*f*f,offset=.004+.031*f+r;
  const hoop=part(g,new T.TorusGeometry(r,.00135+.0015*f,7,24),gold);hoop.position.y=-offset;
  const ceramic=part(g,new T.TorusGeometry(r*.85,.001+.0012*f,6,20),black);ceramic.position.y=-offset;
  const thick=.002+.016*(1-t)**2;
  const collar=cylinder(g,-.008,.008,thick,thick,gold);collar.rotation.z=Math.PI/2;
  const trim=cylinder(g,-.005,.005,thick*1.04,thick*1.04,black);trim.rotation.z=Math.PI/2;
  tube(g,[[-.008,0,0],[0,-offset*.53,0],[0,-offset+r,0]],.0014+f*.0014,steel);
  return {g,t,hoop,offset};
 });
 // Line runs from the bail roller through every guide, then out to the wave sample.
 const lineGeo=new T.BufferGeometry();
 const linePos=new T.BufferAttribute(new Float32Array(3*(1+guides.length+32)),3).setUsage(T.DynamicDrawUsage);
 lineGeo.setAttribute('position',linePos);
 const line=new T.Line(lineGeo,new T.LineBasicMaterial({color:0xf8f1d4,transparent:true,opacity:.68,depthWrite:false}));
 line.frustumCulled=false;scene.add(line);
 let flex=0,spin=0,shift=0;
 function update(dt,cam,state){
  const {clock,tension,phase,age,charge,reeling,anchor}=state;
  camera.aspect=cam.aspect;camera.updateProjectionMatrix();
  const aspect=cam.aspect,scale=Math.min(1,aspect/.98),depth=.63,S=span*depth*scale;
  const compact=aspect<1;
  const flick=phase==='flight'?Math.exp(-age*5)*Math.cos(age*11):0;
  const lift=phase==='fight'?Math.exp(-age*5):0;
  const pull=phase==='fight'?tension:phase==='bite'?.22:phase==='charge'?charge*.19:.018;
  flex=T.MathUtils.damp(flex,pull,14,dt);
  shift=T.MathUtils.damp(shift,phase==='landed'?.38:0,5.5,dt);
  spin+=(reeling?4.7:phase==='flight'?-3:phase==='fight'&&tension>.76?-.84:0)*dt;
  crank.rotation.y=spin;bail.rotation.y=spin*3.85;spool.position.y=.008*Math.sin(spin*2);
  const back=phase==='charge'?charge:flick*charge;
  const bob=Math.sin(clock*1.8)*.005+(reeling?.003*Math.sin(spin*3):0);
  const twist=.696-.4*Math.min(.78,flex)-back*.32-.1*lift+.014*Math.sin(clock*1.68);
  handle.position.copy(point((compact?.85:.907)+shift,.643+bob-.078*back-.04*lift,depth));
  handle.scale.setScalar(S);handle.rotation.z=-twist;
  handle.updateMatrixWorld(true);
  const base=handle.localToWorld(new V(0,.132,0));
  const sway=.0035*Math.sin(clock*3.4)+.012*flex*Math.sin(clock*15);
  const endY=.372+.236*flex+.065*flex*flex+back*.18-sway;
  const reach=Math.min(.65,aspect*.344)/scale;
  const curve=new T.CubicBezierCurve3(
   base,base.clone().addScaledVector(new V(Math.sin(twist),Math.cos(twist),0),S*(.224+.47*flex)),
   base.clone().addScaledVector(new V(reach*.61-back*.36,endY-.093+.32*flex+.077*back,0),S),
   base.clone().addScaledVector(new V(reach+.047*flex-.4*back,endY-.547*flex-.13*back,0),S)
  );
  const p=new V(),v=new V(),across=new V(),z=new V(0,0,1);
  for(let i=0;i<=N;i++){
   const t=i/N,r=S*(.00145+.016*(1-t)**2);
   curve.getPoint(t,p);curve.getTangent(t,v);across.crossVectors(v,z).normalize();
   for(let j=0;j<=K;j++){
    const a=j*TAU/K,k=3*(i*(K+1)+j);
    verts[k]=p.x+r*Math.cos(a)*across.x;verts[k+1]=p.y+r*Math.cos(a)*across.y;verts[k+2]=p.z+r*Math.sin(a);
   }
  }
  blank.attributes.position.needsUpdate=true;blank.computeVertexNormals();
  let k=0;
  const write=w=>linePos.setXYZ(k++,w.x,w.y,w.z);
  write(bail.localToWorld(new V(.09,.086,0)));
  for(let {g,t,hoop} of guides){
   curve.getPoint(t,g.position);curve.getTangent(t,v);
   g.scale.setScalar(S);g.rotation.z=Math.atan2(v.y,v.x)-1.08;
   g.updateMatrixWorld(true);write(hoop.getWorldPosition(p));
  }
  for(let obj of [handle,rod,...guides.map(row=>row.g),line])obj.visible=phase!=='landed';
  sinker.visible=!anchor&&phase!=='landed'||phase==='fight';
  const target=anchor?anchor.clone().project(cam):null;
  const end=target&&target.z<1&&target.z>-1?point((1-target.x)*.5,(1-target.y)*.5,depth):p.clone().add(new V(.056*S*Math.sin(clock*2.9),-.227*S,0));
  sinker.scale.setScalar(S*(phase==='fight'?Math.min(.41,1.5/Math.max(1,cam.position.distanceTo(anchor))):.92));
  const turn=phase==='fight'?Math.atan2(p.y-end.y,p.x-end.x)-Math.PI*.5:Math.sin(clock*2.9)*.23;
  sinker.rotation.z=turn;
  sinker.position.copy(end).add(new V(0,(phase==='fight'?.107:-.044)*sinker.scale.y,0).applyEuler(sinker.rotation));
  for(let j=1;j<=32;j++){
   const t=j/32,q=t*(1-t);
   v.lerpVectors(p,end,t);
   const loose=phase==='fight'?.041*(1-flex):anchor?.103:.019;
   v.y-=q*loose*S;v.x+=q*loose*S*(.5+.018*u.wind.value)*Math.sin(clock*1.7);
   write(v);
  }
  linePos.needsUpdate=true;
 }
 return {scene,camera,point,update};
}

