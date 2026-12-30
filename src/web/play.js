import * as T from 'three';
import {fishing} from './fishing.js';
import {skipping} from './skip.js';
export function controls({fishModel,canvas,cam,uniforms:u,rings,bed,dist,colliders,audio,mobile,world}){
 const $=id=>document.getElementById(id);
 let yaw=.027,pitch=-.184,height=2.03-bed(.26,-4),mode=0,goal=7.2,paused=false,held={},pilot=false,ring=0,lastStep=0,idle=0,drag=null;
 const pos=cam.position,dir=new T.Vector3(),velocity=new T.Vector3(),walk=new T.Vector3(),origin=new T.Vector3();
 const cast=new T.Raycaster(),hits=[];
 const underwaterRocks=colliders.filter(o=>o.name==='Shoal');
 const down=new T.Vector3(0,-1,0);
 pos.set(.26,2.03,-4);
 const shots=[[.26,2.03,-4,.027,-.184],[1.24,2.79,1.24,-.16,-1.276],[.15,.81,-1.5,.178,-.118],[3.5,8.85,-4.3,-.113,-.865]];
 let prior=null;
 function dive(){
  if(angling.active)angling.leave();
  if(prior){
   pos.copy(prior.position);({yaw,pitch,height,pilot,mode}=prior);
   cam.fov=prior.fov;prior=null;u.submerged.value=0;
   notice('返回水面');
  }else{
   prior={position:pos.clone(),yaw,pitch,height,pilot,mode,fov:cam.fov};
   pos.set(2.85,-.666,6.42);yaw=-.214;pitch=-.393;cam.fov=64;pilot=false;
   u.submerged.value=1;notice('水下  /  U 返回');
  }
  $('dive').innerText=prior?'返回水面':'潜入水下';
  velocity.set(0,0,0);cam.updateProjectionMatrix();
 }
 $('dive').onclick=()=>{dive();panels('');};
 function view(i){
  if(angling.active)angling.leave();
  if(prior)dive();
  mode=(i+4)%4;let [x,y,z,h,v]=shots[mode];
  pos.set(x,y,z);yaw=h;pitch=v;cam.fov=mode===0?41.7:mode===1?34:mode===2?36:51;
  cam.updateProjectionMatrix();pilot=mode===3||mode===1;height=y-bed(x,z);velocity.set(0,0,0);
  notice(['岸边  /  潮线','俯看  /  浅滩','低机位  /  浪峰','自由飞行  /  海湾'][mode]);
 }
 let timer;
 function notice(s){$('notice').innerText=s;$('notice').classList.add('on');clearTimeout(timer);timer=setTimeout(()=>$('notice').classList.remove('on'),1650);}
 let ctx,gain,node,sample;
 const skip=skipping(world,u,dist,ripple,index=>{if(!ctx||!sample||!gain.gain.value)return;
 const voice=ctx.createBufferSource(),vol=ctx.createGain();voice.buffer=sample;voice.playbackRate.value=1.+.09*index;vol.gain.value=.27/(1+index*.4);voice.connect(vol);vol.connect(gain);voice.start();});
 function sound(){
  if(!ctx){
   ctx=new AudioContext();gain=ctx.createGain();gain.gain.value=.36;gain.connect(ctx.destination);
   sample=ctx.createBuffer(1,Math.round(ctx.sampleRate*.32),ctx.sampleRate);
   const sig=sample.getChannelData(0);
   for(let i=0;i<sig.length;i++){
    let s=i/ctx.sampleRate;
    sig[i]=(Math.sin(6.283*s*(332+2600*s))*.51+(Math.random()*2-1)*.61)*Math.min(1,s*450)*Math.exp(-s*20);
   }
   ctx.decodeAudioData(audio).then(b=>{
    const overlap=Math.round(b.sampleRate*.65);
    for(let c=0;c<b.numberOfChannels;c++){
     const x=b.getChannelData(c);
     for(let i=0;i<overlap;i++){
      const a=i/overlap*Math.PI*.5;
      x[x.length-overlap+i]=Math.cos(a)*x[x.length-overlap+i]+Math.sin(a)*x[i];
     }
    }
    node=ctx.createBufferSource();node.buffer=b;node.loop=true;node.loopStart=overlap/b.sampleRate;node.connect(gain);node.start();});
  }else gain.gain.value=gain.gain.value>.01?0:.36;
  ctx.resume();$('audio').classList.toggle('on',gain.gain.value>0);
 }
 function sfx(name){
  if(!ctx||!gain.gain.value)return;
  const reel=name==='reel'||name==='drag';
  const len=reel?.031:name==='cast'?.34:name==='escape'?.13:.27;
  const buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*len),ctx.sampleRate);
  const values=buffer.getChannelData(0);
  for(let i=0;i<values.length;i++){
   const t=i/values.length,sec=i/ctx.sampleRate;
   const env=name==='cast'?Math.sin(Math.PI*t)**2:Math.exp(-t*(reel?7:4.6))*Math.min(1,sec*500);
   values[i]=env*(.85*(Math.random()*2-1)+(reel?.52*Math.sin(sec*14322):0));
  }
  const voice=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),vol=ctx.createGain();
  voice.buffer=buffer;filter.type='bandpass';filter.Q.value=reel?2.4:.72;
  filter.frequency.value=reel?(name==='drag'?2850:1870):name==='cast'?1930:name==='escape'?3650:1210;
  if(!reel)filter.frequency.exponentialRampToValueAtTime(name==='cast'?530:295,ctx.currentTime+len);
  vol.gain.value=reel?.24:name==='strike'?.95:.56;
  voice.connect(filter);filter.connect(vol);vol.connect(gain);voice.start();
 }
 const angling=fishing({cam,world,fishModel,u,height:skip.height,ripple,bed,sfx,mobile});
 let castPointer=null;
 function toggleFishing(){
  panels('');drag=null;joy=null;ax=az=0;castPointer=null;velocity.set(0,0,0);
  document.body.classList.remove('look','hide');
  if(angling.active)angling.leave();
  else {if(prior)dive();paused=false;angling.enter();}
 }
 $('angle').onclick=toggleFishing;
 $('releaseFish').onclick=()=>{if(!paused)angling.release();};
 let light=0;
 const names=['晴日  /  海岸','正午  /  浅滩','日落  /  海面'];
 function sunlight(mode){
  light=mode%3;
  for(const b of document.querySelectorAll('[data-light]')){
   b.classList.toggle('active',+b.dataset.light===light);
   b.setAttribute('aria-pressed',''+(+b.dataset.light===light));
  }
  notice(names[light]);
 }
 for(const b of document.querySelectorAll('[data-light]'))b.onclick=()=>sunlight(+b.dataset.light);
 function wind(n){
  goal=Math.max(0,Math.min(18,+n));$('slider').value=goal;$('windval').textContent=goal.toFixed(1);
  $('slider').style.setProperty('--amount',(goal/18*100)+'%');
  document.querySelectorAll('[data-wind]').forEach(b=>b.classList.toggle('active',+b.dataset.wind===goal));
 }
 function wake(){idle=0;document.body.classList.remove('quiet');}
 function panels(id){
  for(let name of ['panel','guide'])$(name).hidden=name!==id||!$(name).hidden;
  wake();
 }
 $('wind').onclick=()=>panels('panel');$('help').onclick=()=>panels('guide');
 $('audio').onclick=sound;$('slider').oninput=e=>wind(e.target.value);
 for(let b of document.querySelectorAll('[data-wind]'))b.onclick=()=>wind(b.dataset.wind);
 $('views').onclick=()=>view(mode+1);
 $('screen').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.();
 $('home').onclick=()=>view(0);$('stone').onclick=()=>throwStone(.5,.55);
 $('fly').onclick=()=>fly();
 function fly(){if(angling.active)angling.leave();if(prior)dive();pilot=!pilot;notice(pilot?'自由飞行  ·  Q 降低  E 升高':'步行模式');height=1.72;}
 for(let [id,key] of [['swell','x'],['chop','y'],['fine','z']])$(id).oninput=e=>u.amps.value[key]=+e.target.value;
 $('shore').oninput=e=>{u.shoreWidth.value=+e.target.value;$('sw').textContent=(+e.target.value).toFixed(1)+' m';};
 $('white').oninput=e=>{u.threshold.value=+e.target.value;$('fw').textContent=(+e.target.value).toFixed(2);};
 $('caustics').oninput=e=>u.gain.value=+e.target.value;
 function ripple(x,z,strength){rings[ring].set(x,z,0,strength);ring=(ring+1)%rings.length;}
 function throwStone(x,y){
  if(prior){notice('按 U 回到水面投石');return;}
  dir.set(1-x*2,1-y*2,.45).unproject(cam).sub(pos).normalize();
  let len=Math.min(13,pos.y/Math.max(.06,-dir.y));
  let X=pos.x+dir.x*len,Z=pos.z+dir.z*len;
  if(dist(X,Z)<.48||dir.y>.08){notice('朝海面投石');return;}
  skip.start(pos,dir,X,Z);
 }
 window.addEventListener('keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey)return;
  held[e.code]=true;if(e.repeat)return;
  if(e.code==='KeyG')toggleFishing();
  if(e.code==='Space'){e.preventDefault();if(angling.active){if(!paused)angling.down();}else throwStone(.5,.555);}
  if(e.code==='KeyR')view(0);
  if(e.code==='KeyU')dive();
  if(e.code==='KeyL')sunlight(light+1);
  if(e.code==='KeyC')view(mode+1);
  if(e.code==='KeyF')fly();
  if(e.code==='KeyH')document.body.classList.toggle('hide');
  if(e.code==='KeyM')sound();
  if(e.code==='KeyP'){if(angling.active)angling.up(true);paused=!paused;notice(paused?'海面已暂停':'海面已恢复');}
  if(e.code==='KeyI')$('perf').hidden=!$('perf').hidden;
  if(e.code==='Escape'){if(angling.active)toggleFishing();panels('');document.body.classList.remove('hide');}
  if(e.code==='Equal'||e.code==='Minus'){wind(goal+(e.code==='Equal'?.5:-.5));wake();}
  if(['Digit1','Digit2','Digit3'].includes(e.code)){wind([2.6,7.2,13][+e.key-1]);wake();}
 });
 window.addEventListener('keyup',e=>{held[e.code]=false;if(e.code==='Space'&&angling.active)angling.up(paused);});
 window.addEventListener('blur',()=>{held={};drag=null;joy=null;castPointer=null;if(angling.active)angling.up(true);ax=az=0;});
 canvas.addEventListener('contextmenu',e=>e.preventDefault());
 let joy=null,ax=0,az=0;
 canvas.addEventListener('pointerdown',e=>{
  panels('');canvas.focus();canvas.setPointerCapture(e.pointerId);
  if(angling.active){
   if(!paused&&castPointer===null){
    castPointer={id:e.pointerId,x:e.clientX,act:e.button===0};
    if(castPointer.act)angling.down();
   }
   return;
  }
  if(e.button===2){throwStone(e.clientX/innerWidth,e.clientY/innerHeight);return;}
  if(mobile&&e.clientX<innerWidth*.36&&e.clientY>innerHeight*.35){
   joy={id:e.pointerId,x:e.clientX,y:e.clientY};return;
  }
  drag={id:e.pointerId,x:e.clientX,y:e.clientY};
  document.body.classList.add('look');
 });
 window.addEventListener('pointermove',e=>{
  if(angling.active&&castPointer?.id===e.pointerId){
   if(!paused)angling.aim((e.clientX-castPointer.x)*.0022);
   castPointer.x=e.clientX;return;
  }
  if(joy&&joy.id===e.pointerId){
   ax=T.MathUtils.clamp((e.clientX-joy.x)/48,-1,1);az=T.MathUtils.clamp((joy.y-e.clientY)/48,-1,1);return;
  }
  if(!drag||e.pointerId!==drag.id){wake();return;}
  yaw+=(e.clientX-drag.x)*.0032;pitch=T.MathUtils.clamp(pitch-(e.clientY-drag.y)*.0032,-1.54,1.38);
  drag.x=e.clientX;drag.y=e.clientY;
 });
 function up(e){
  if(castPointer?.id===e.pointerId){
   if(angling.active&&castPointer.act)angling.up(paused||e.type==='pointercancel');
   castPointer=null;
  }
  if(joy&&e.pointerId===joy.id){ax=az=0;joy=null;}
  if(drag&&drag.id===e.pointerId){drag=null;document.body.classList.remove('look');}
 }
 window.addEventListener('pointerup',up);window.addEventListener('pointercancel',up);
 canvas.addEventListener('wheel',e=>{if(angling.active)return;cam.fov=T.MathUtils.clamp(cam.fov+Math.sign(e.deltaY)*2.5,22,78);cam.updateProjectionMatrix();},{passive:true});
 const key=k=>held[k]?1:0;
 function block(dx,dz){
  if(Math.abs(dx)+Math.abs(dz)<.0001)return false;
  dir.set(dx,0,dz).normalize();origin.copy(pos);origin.y=Math.max(.26,pos.y-.94);
  cast.set(origin,dir);cast.far=.38+Math.abs(dx)+Math.abs(dz);hits.length=0;
  cast.intersectObjects(colliders,false,hits);return !!hits.length;
 }
 function step(d){
  idle+=d;
  if(idle>5&&$('panel').hidden&&$('guide').hidden&&!document.body.matches(':has(button:hover)'))document.body.classList.add('quiet');
  u.wind.value=T.MathUtils.damp(u.wind.value,goal,2.9,d);
  if(node)node.playbackRate.value=.86+.018*u.wind.value;
  if(!paused){for(let q of rings)q.z+=d;skip.update(d);}
  if(angling.active&&!paused)angling.aim(d*.51*(key('KeyD')+key('ArrowRight')-key('KeyA')-key('ArrowLeft')));
  angling.step(paused?0:d);
  if(angling.active)return;
  yaw+=d*1.5*(key('ArrowRight')-key('ArrowLeft'));
  pitch=T.MathUtils.clamp(pitch+d*(key('ArrowUp')-key('ArrowDown')),-1.54,1.42);
  let f=key('KeyW')-key('KeyS')+az,l=key('KeyD')-key('KeyA')+ax;
  walk.set(Math.sin(yaw)*f+Math.cos(yaw)*l,pilot?key('KeyE')-key('KeyQ'):0,Math.cos(yaw)*f-Math.sin(yaw)*l);
  walk.clampLength(0,1).multiplyScalar(prior?1.25:(held.ShiftLeft?5.8:2.5)*(pilot?1.55:1.));
  velocity.lerp(walk,1-Math.exp(-d*10));
  if(velocity.lengthSq()>.00015){
   const dx=velocity.x*d,dz=velocity.z*d;
   if(prior||pilot||!block(dx,0))pos.x+=dx;
   if(prior||pilot||!block(0,dz))pos.z+=dz;
   pos.x=T.MathUtils.clamp(pos.x,-9,11);pos.z=T.MathUtils.clamp(pos.z,-10,15.5);
   if(!pilot)height=T.MathUtils.damp(height,1.72,4,d);
   if(!pilot&&!prior&&dist(pos.x,pos.z)>.12&&(lastStep-=d)<0){ripple(pos.x,pos.z,.74);lastStep= .39;}
  }
  if(prior){
   pos.x=T.MathUtils.clamp(pos.x,.16,7.6);pos.z=T.MathUtils.clamp(pos.z,6.22,10.45);
  }
  let floor=bed(pos.x,pos.z);
  if(prior){
   if(velocity.lengthSq()>.0001||key('KeyQ')){
    cast.set(origin.set(pos.x,0.,pos.z),down);cast.far=4;hits.length=0;
    cast.intersectObjects(underwaterRocks,false,hits);
    if(hits.length)floor=Math.max(floor,hits[0].point.y);
   }
   pos.y=T.MathUtils.clamp(pos.y+d*.8*(key('KeyE')-key('KeyQ')),floor+.195,-.55);
  }
  else if(pilot)pos.y=T.MathUtils.clamp(pos.y+velocity.y*d,Math.max(.76,floor+.32),18.);
  else pos.y=Math.max(.78,floor+height);
  cam.rotation.set(pitch,yaw+Math.PI,0,'YXZ');
 }
 wind(goal);
 return {step,angling,get light(){return light},get paused(){return paused}};
}
