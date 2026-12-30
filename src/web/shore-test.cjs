// Step through one repeatable approach and retreat, then inspect different winds.
const {chromium}=require('playwright-core'),{pathToFileURL}=require('url'),path=require('path'),fs=require('fs');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--enable-webgl','--ignore-gpu-blocklist']});
 try{
  const tag=process.argv[2]||'shore',all=process.argv.includes('--all'),wide=process.argv.includes('--wide');
  fs.mkdirSync('work',{recursive:true});
  const p=await browser.newPage({viewport:wide?{width:1840,height:910}:{width:1366,height:768},offline:true});
  const errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
  p.on('console',e=>{if(e.type()==='error'){errors.push(e.text());console.error(e.text().slice(0,1450))}});
  await p.addInitScript(()=>{
   const raf=requestAnimationFrame.bind(window);
   let remaining=1,stamp=0,done;
   window.advance=n=>new Promise(resolve=>{remaining=n;done=resolve});
   window.requestAnimationFrame=fn=>{
    function tick(now){
     if(remaining===0){raf(tick);return;}
     remaining--;stamp=stamp?stamp+50:now;fn(stamp);
     if(!remaining&&done)raf(done);
    }
    return raf(tick);
   };
  });
  await p.goto(pathToFileURL(path.resolve('琉光湾.html')).href);
  await p.waitForSelector('#loader[hidden]',{state:'attached',timeout:35000});
  const key=k=>p.keyboard.press(k);
  await key('h');
  async function shot(id,frames,clip){
   await p.evaluate(n=>window.advance(n),frames);
   const frame=await p.screenshot({path:'work/'+tag+'-'+id+'.png',clip});
   if(frame.length<16000)throw Error('Empty frame: '+id);
   console.log(id,errors.length);
  }
  if(process.argv.includes('--storm')){
   const wave=async parameters=>p.evaluate(params=>{
    for(let [id,val] of Object.entries(params)){
     const el=document.getElementById(id);
     el.value=val;el.dispatchEvent(new Event('input'));
    }
   },parameters);
   const drag=async(dx,dy)=>{await p.mouse.move(530,290);await p.mouse.down();await p.mouse.move(530+dx,290+dy);await p.mouse.up()};
   await wave({slider:18,swell:1.65});
   await shot('onshore',27);await shot('break',13);
   await key('c');await shot('top',12);
   await key('c');await shot('side',8);
   await drag(76,96);await shot('side2',8);
   await key('c');await shot('air',9);
   await drag(120,-63);await shot('sea',6);
   await wave({chop:1.65,fine:1.65});
   await key('r');await shot('extreme',6);
   await key('c');await key('c');await shot('extreme2',8);
   if(errors.length)throw Error(errors.length+' browser errors');
   return;
  }
  if(wide){
   await p.mouse.move(800,400);await p.mouse.down();await p.mouse.move(821,407);await p.mouse.up();
   for(let [id,n] of [['incoming',8],['drain',11],['low',17],['front',24],['wash',9]])await shot(id,n);
   if(errors.length)throw Error(errors.length+' browser errors');
   return;
  }
  const strip={x:0,y:390,width:1366,height:378};
  await shot('shore',8);
  await shot('ebb',24,strip);
  await shot('turn',18,strip);
  await shot('rush',23,strip);
  if(all){
   await p.mouse.move(820,320);await p.mouse.down();await p.mouse.move(848,452);await p.mouse.up();
   await shot('sand',12);
   await key('1');await shot('calm',27);
   await key('3');await shot('wind',31);
   await key('r');await key('l');await key('l');await shot('sunset',20);
   await key('u');await shot('under',3);
   await key('u');await key('l');await key('2');await key('g');await shot('fish',17);
   await key('g');await p.setViewportSize({width:390,height:844});await shot('phone',5);
  }
  if(errors.length)throw Error(errors.length+' browser errors');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
