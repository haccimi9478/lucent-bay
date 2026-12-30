import * as T from 'three';
import {tackle} from './tackle.js';
import {floatAndSpray} from './barramundi.js';

const {clamp,damp,smoothstep}=T.MathUtils;
const $=id=>document.getElementById(id);
const V=T.Vector3,rand=(a,b)=>a+Math.random()*(b-a);
export function fishing({cam,world,fishModel,u,height,ripple,bed,sfx,mobile}){
 const gear=tackle(u),{fish,swim}=fishModel;
 const {float,drops,splash,update}=floatAndSpray(world,u,ripple);
 const trophy=fish.clone();gear.scene.add(trophy);world.add(fish);
 const tailPoint=new V(),spot=new V(.62,1.53,-.91),anchor=new V(),target=new V(),origin=new V();
 const state={phase:'off',age:0,clock:0,tension:0,charge:0,reeling:false,anchor:null};
 let previous=null,heading=.239,bearing=0,range=0,flight=0,delay=0,held=false;
 let length=0,weight=0,stamina=1,slack=0,stress=0,run=0,nextRun=0,thrash=0,sign=1;
 let strike=0,shake=0,click=0,foam=0,best=0,reason='',released=0;
 const hud=$('angling'),bar=$('meter'),hint=$('hint'),label=$('phase'),reading=$('reading');
 const button=$('angle'),card=$('catchInfo');
 try{best=+localStorage.getItem('bay.barramundi')||0;}catch{}
 function phase(name){
  if(name!=='fight')u.fishWake.value.w=0;
  state.phase=name;hud.dataset.phase=name;state.age=0;
  card.hidden=name!=='landed';trophy.visible=name==='landed';
  if(name!=='fight')state.reeling=false;
  if(name==='ready'||name==='off'){
   state.tension=state.charge=0;held=false;state.anchor=null;float.visible=false;
  }
  if(name==='off'||name==='landed'||name==='failed')fish.visible=false;
 }
 function enter(){
  previous={pos:cam.position.clone(),rot:cam.quaternion.clone(),fov:cam.fov};
  cam.position.copy(spot);cam.rotation.set(-.192,Math.PI+heading+.093,0,'YXZ');
  cam.fov=44;cam.updateProjectionMatrix();
  document.body.classList.add('angling');$('angleText').textContent='收竿';
  button.title='离开钓位 G';phase('ready');
 }
 function leave(){
  if(!previous)return;
  released=0;
  cam.position.copy(previous.pos);cam.quaternion.copy(previous.rot);cam.fov=previous.fov;cam.updateProjectionMatrix();
  previous=null;document.body.classList.remove('angling');$('angleText').textContent='海钓';
  button.title='前往岸边钓鱼 G';phase('off');
 }
 function aim(change){
  if(['ready','charge','failed'].includes(state.phase))heading=clamp(heading+change,.069,.74);
 }
 function place(p,r,a){
  p.x=spot.x+Math.sin(a)*r;p.z=spot.z+Math.cos(a)*r;p.y=height(p.x,p.z);return p;
 }
 function cast(){
  const power=state.charge;
  range=5.6+power*9.9-u.wind.value*.046;
  flight=.69+power*.48;
  // The prevailing wind blows toward the beach from the right.
  bearing=heading-.0019*u.wind.value*flight;
  place(target,range,bearing);
  origin.copy(spot);origin.y+=.38;
  origin.x+=Math.sin(heading+.26)*1.18;origin.z+=Math.cos(heading+.26)*1.18;
  length=rand(39,61)+power*rand(8,13);
  weight=.0000146*length**3*rand(.91,1.08);
  fish.scale.setScalar(length/64.31);trophy.scale.copy(fish.scale);
  delay=rand(2.55,5.55)+u.wind.value*.053;
  phase('flight');sfx('cast');
 }
 function breakOff(msg){
  reason=msg;phase('failed');state.tension=0;state.anchor=null;
  float.visible=false;held=false;splash(target,.78);sfx('escape');
 }
 function hook(){
  stamina=1;slack=stress=thrash=0;nextRun=rand(1.85,2.85);run=0;
  sign=Math.random()<.5?-1:1;click=foam=0;
  state.tension=.43;shake=.18;phase('fight');
  splash(target,1.24);sfx('strike');
 }
 function land(){
  phase('landed');held=false;state.anchor=null;float.visible=false;
  const record=length>best;
  if(record){best=length;try{localStorage.setItem('bay.barramundi',String(best));}catch{}}
  $('size').textContent=length.toFixed(1)+' cm';
  $('mass').textContent=weight.toFixed(2)+' kg';
  $('record').textContent=record?'个人新纪录':'最长 '+best.toFixed(1)+' cm';
  sfx('land');
 }
 function release(){
  if(state.phase!=='landed')return;
  splash(target,1.08);sfx('strike');released=1.36;phase('ready');
 }
 function down(){
  if(held)return;held=true;
  switch(state.phase){
   case 'ready':case 'failed':
    state.charge=0;released=0;phase('charge');break;
   case 'bite':hook();break;
   case 'nibble':case 'wait':breakOff('扬竿过早，鱼饵已收回');break;
   case 'landed':release();break;
  }
 }
 function up(cancel=false){
  held=false;
  if(state.phase==='charge'){if(cancel)phase('ready');else cast();}
 }
 function fight(dt){
  const t=state.age,heavy=clamp((length-39)/35,0,1);
  if((nextRun-=dt)<=0&&stamina>.08){
   run=rand(1.52,1.91)+heavy*.4;nextRun=run+rand(1.65,3.1);
   sign*=-1;shake=.13;thrash=.64;sfx('strike');
  }
  run=Math.max(0,run-dt);
  const sprint=smoothstep(run,0,.51)*(.51+.49*stamina);
  const force=(.096+.093*heavy+.039*Math.sin(t*4.37)+sprint*.46)*(.61+.39*stamina);
  // Line stretch rises as the spool draws line against a running fish. Allow drag to slip.
  const reel=held&&t>.15;
  state.reeling=reel;
  const before=state.tension;
  const desired=force+(reel?.284+.28*sprint:0)+.019*Math.sin(t*9)+.0024*u.wind.value;
  state.tension=clamp(damp(before,desired,reel?3.66:2.6,dt),0,1.14);
  const load=state.tension;
  stress=clamp(stress+dt*(load>.865?1:-1.8),0,1.5);
  slack=clamp(slack+dt*(load<.217&&!held?1:-2),0,3);
  if(stress>.92){breakOff('拉力过大，鱼线断了');return;}
  if(slack>1.9){breakOff('鱼线过松，尖吻鲈脱钩了');return;}
  stamina=clamp(stamina-dt*(.012+.038*load+.060*sprint)/(1+heavy*.32),0,1);
  const lineOut=.075*stamina+.93*sprint+.48*Math.max(0,load-.81);
  const windIn=reel?(1.69-.38*heavy-.42*stamina)*(1-.72*sprint):0;
  range=clamp(range+dt*(lineOut-windIn),2.24,23);
  bearing=clamp(bearing+dt*(sign*(.18+.48*sprint)*(.65+.35*stamina)+Math.sin(2*t)*.1)/range,-.084,.92);
  if(range<=2.25&&reel&&load<.82){land();return;}
  if((click-=dt)<0&&(reel||sprint>.35)){
   click=reel?.105:.077;sfx(reel?'reel':'drag');
  }
  const near=1-smoothstep(range,2.6,7.3);
  place(target,range,bearing);
  const breach=Math.max(0,Math.sin(t*3.34+.61))**4;
  const jump=Math.sin(Math.PI*clamp((.64-thrash)/.64,0,1))*(.12+.12*near);
  thrash=Math.max(0,thrash-dt);
  const depth=.125-.055*near+.05*Math.sin(t*2.4);
  fish.position.copy(target);fish.position.y+=jump+.128*breach-depth+.036;
  fish.position.y=Math.max(bed(target.x,target.z)+.067,fish.position.y);
  fish.rotation.set(.13+.17*Math.sin(7.7*t)+jump*.88,bearing-sign*(1.09+.27*Math.sin(t*3.2)),.32*Math.sin(t*7)+.36*breach,'YXZ');
  fish.visible=true;swim(dt,.47+.34*sprint+.17*breach);
  anchor.copy(fish.position);state.anchor=anchor;
  float.visible=false;
  // Follow the moving caudal fin instead of emitting particles at the mouth.
  tailPoint.set(0,.012,length*.0081).applyQuaternion(fish.quaternion).add(fish.position);
  tailPoint.y=height(tailPoint.x,tailPoint.z);
  const active=clamp(.21+near*.29+breach*.38+sprint*.42+jump*1.86,0,1);
  u.fishWake.value.set(tailPoint.x,tailPoint.z,length*.0065,active);
  if((foam-=dt)<0&&(jump>.01||breach>.23||near>.26)){
   foam=rand(.115,.22);splash(tailPoint,.54+.74*active,.38);
  }
 }
 function lure(dt){
  const t=state.age;
  float.visible=true;float.scale.setScalar(1);float.rotation.set(0,0,0);
  if(state.phase==='flight'){
   const x=Math.min(1,t/flight);
   float.position.lerpVectors(origin,place(target,range,bearing),x);
   float.position.y+=4.905*flight*flight*x*(1-x);float.rotation.x=-t*9;
   fish.visible=false;
   if(x>=1){splash(target,.77);sfx('splash');phase('wait');}
  }else{
   bearing-=dt*.00059*u.wind.value;
   range-=dt*(.019+.006*u.wind.value);
   place(target,range,bearing);
   const bite=state.phase==='bite',nibble=state.phase==='nibble';
   const dip=bite?.27*smoothstep(t,0,.24):nibble?.112*Math.max(0,Math.sin(t*10))**2:0;
   float.position.copy(target);float.position.y-=dip;
   float.rotation.z=.102*Math.sin(state.clock*4.6)-dip*2.9;float.rotation.x=.108*Math.cos(state.clock*2);
   const away=nibble||bite?0:Math.max(0,delay-t);
   fish.visible=away<2.52;
   fish.position.copy(target);
   fish.position.x+=away*.66;fish.position.z+=away*.46;
   fish.position.y=Math.max(bed(fish.position.x,fish.position.z)+.14,target.y-.28-.13*away+dip*.57);
   fish.rotation.set(.16,.94+.21*Math.sin(3*state.clock),.14*Math.cos(state.clock*5),'YXZ');
   swim(dt,bite?.92:.28);
   if(state.phase==='wait'&&t>delay){phase('nibble');ripple(target.x,target.z,.6);}
   if(nibble&&t>1.18){phase('bite');strike=rand(1.85,2.37);splash(target,.69);sfx('splash');}
   if(bite&&t>strike){breakOff('错过咬口，鱼饵被叼走了');return;}
  }
  anchor.set(0,.17,0).applyEuler(float.rotation).add(float.position);state.anchor=anchor;
 }
 function showCatch(dt){
  const t=state.age;
  swim(dt,.038,true);
  const width=Math.min(.53,.88/cam.aspect);
  const z=length*.01/(width*cam.aspect*2*Math.tan(23*Math.PI/180));
  trophy.position.copy(gear.point(.5+width*.47,.447+.005*Math.sin(t*2),z+.18*(1-smoothstep(t,0,.53))));
  trophy.rotation.set(.039,1.81+.13*Math.sin(t*.97),.048*Math.cos(t*1.43),'YXZ');
  trophy.visible=true;
 }
 function ambience(dt){
  swim(dt,.16);
  fish.visible=!!u.submerged.value;
  if(!fish.visible)return;
  const a=state.clock*.46;
  fish.position.set(2.75+1.42*Math.sin(a),-.898+.069*Math.sin(a*2),9.03+.64*Math.cos(a));
  fish.rotation.set(.025,Math.atan2(-1.42*Math.cos(a),.64*Math.sin(a)),.064*Math.sin(a),'YXZ');
  fish.scale.setScalar(.86);
 }
 function draw(){
  const p=state.phase;
  let msg='',sub='',num='',value=-1;
  const action=mobile?'点按':'点击';
  switch(p){
   case 'ready':msg=released?'已放流':'准备抛竿';sub=mobile?'按住海面蓄力，左右滑动瞄准，松开抛竿':'按住左键或空格蓄力，松开抛竿　·　A D 瞄准';break;
   case 'charge':msg='蓄力';value=state.charge;num=(5.6+9.9*value-u.wind.value*.046).toFixed(1)+' m';sub='松开抛竿';break;
   case 'flight':msg='抛竿';break;
   case 'wait':msg='等漂';sub='留意浮漂，完全沉下时扬竿';break;
   case 'nibble':msg='试探';sub='浮漂轻颤，先别扬竿';break;
   case 'bite':msg='咬钩';sub='现在'+action+'扬竿！';value=1-state.age/strike;break;
   case 'fight':
    msg='张力';value=state.tension;
    sub=stress>.08||value>.72||run>.38&&held?'正在冲刺，松手卸力':slack>.32?'鱼线变松，立即收线':held?'保持收线，进入橙区时松手':run>.3?'让鱼出线':'按住收线';
    break;
   case 'failed':msg=reason;sub='按住重新抛竿';break;
  }
  if(['flight','wait','nibble','bite','fight'].includes(p))num=range.toFixed(1)+' m';
  const set=(o,s)=>{if(o.textContent!==s)o.textContent=s;};
  set(hint,sub);set(label,msg);set(reading,num);
  bar.hidden=value<0;reading.hidden=!num;
  hud.classList.toggle('alert',p==='bite'||p==='fight'&&(value>.77||slack>.62));
  if(value>=0){
   bar.style.setProperty('--level',clamp(value*100,0,100).toFixed(2)+'%');
   bar.setAttribute('aria-valuenow',Math.round(100*clamp(value,0,1)));
  }
 }
 function step(dt){
  state.age+=dt;state.clock+=dt;update(dt);
  if(!previous){ambience(dt);return;}
  const p=state.phase;
  if(p==='flight'||p==='wait'||p==='nibble'||p==='bite')lure(dt);
  else if(p==='fight')fight(dt);
  else if(p==='ready'&&released>0){
   released=Math.max(0,released-dt);fish.visible=true;swim(dt,.59);
   place(fish.position,range+1.55*(1.36-released),bearing);
   fish.position.y-=.16+.16*(1.36-released);fish.rotation.set(-.21,bearing+Math.PI,0,'YXZ');
  }else{
   fish.visible=false;
   if(p==='charge')state.charge=clamp(state.age/1.23,0,1);
  }
  const inPlay=['flight','wait','nibble','bite','fight'].includes(state.phase);
  const deltaAim=Math.min(.139,.078*cam.aspect);
  const yaw=(inPlay?bearing:heading)+deltaAim;
  let pitch=inPlay?-Math.atan2(spot.y,range)+(p==='fight'?.126:.069):-.192;
  if(p==='flight')pitch+=.149*Math.sin(Math.PI*Math.min(1,state.age/flight));
  if(p==='landed')pitch=-.219;
  shake=Math.max(0,shake-dt);
  cam.rotation.set(damp(cam.rotation.x,pitch+shake*.066*Math.sin(state.clock*61),6,dt),
   damp(cam.rotation.y,yaw+Math.PI,6,dt),shake*.033*Math.sin(state.clock*46),'YXZ');
  cam.updateMatrixWorld();
  gear.update(dt,cam,state);
  if(state.phase==='landed')showCatch(dt);
  draw();
 }
 return {step,gear,enter,leave,aim,down,up,release,get active(){return !!previous},fish,float,drops};
}

