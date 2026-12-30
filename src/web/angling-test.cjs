const {chromium}=require('playwright-core'),{pathToFileURL}=require('url'),assert=require('node:assert/strict');
const path=require('path'),fs=require('fs');
(async()=>{
 fs.mkdirSync('work',{recursive:true});
 const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-webgl','--enable-gpu','--ignore-gpu-blocklist']});
 const errors=[];
 try{
  const c=await b.newContext({offline:true,viewport:{width:1366,height:768}});
  const p=await c.newPage(),key=k=>p.keyboard.press(k);
  p.on('pageerror',e=>{errors.push(e.message);console.error(e)});
  p.on('console',e=>{if(e.type()==='error'||e.type()==='warning'){console.log(e.text());if(e.type()==='error')errors.push(e.text())}});
  p.on('request',q=>{if(/^https?:/.test(q.url()))errors.push(q.url())});
  const shot=async name=>{await p.waitForTimeout(140);await p.screenshot({path:'work/fish-'+name+'.png'});};
  const phase=async name=>{await p.waitForSelector('#angling[data-phase="'+name+'"]',{state:'attached',timeout:45000});console.log(name);};
  await p.goto(pathToFileURL(path.resolve('琉光湾.html')).href);
  await p.waitForSelector('#loader[hidden]',{state:'attached',timeout:30000});
  await key('KeyM');await p.click('#angle');await phase('ready');await p.mouse.move(543,440);
  await p.waitForTimeout(460);await shot('ready');
  await p.mouse.down();await phase('charge');
  await p.waitForFunction(()=>+document.querySelector('#meter').getAttribute('aria-valuenow')>=35);
  await p.mouse.up();await phase('wait');await shot('wait');
  await phase('nibble');await phase('bite');await shot('bite');
  await p.mouse.down();await phase('fight');
  let held=true,done=false,took=false,close=false,breaks=0;
  for(let i=0;i<720;i++){
   const [s,x,d,h]=await p.evaluate(()=>[document.querySelector('#angling').dataset.phase,+document.querySelector('#meter').getAttribute('aria-valuenow'),parseFloat(document.querySelector('#reading').textContent),document.querySelector('#hint').textContent]);
   if(s==='landed'){done=true;break;}
   if(s==='failed'){console.log('lost',h);break;}
   if(held&&(x>73||h.includes('冲刺'))){await p.mouse.up();held=false;}
   else if(!held&&x<42){await p.mouse.down();held=true;}
   if(!held&&h.includes('让鱼')&&breaks<2){await shot('run-'+breaks++);}
   if(!close&&d<2.91&&s==='fight'){close=true;await shot('close');}
   if(!took&&d<3.73&&s==='fight'){took=true;await shot('reel');}
   await p.waitForTimeout(80);
  }
  if(held)await p.mouse.up();
  assert(done,'Expected to land a fish');
  await phase('landed');await p.waitForTimeout(680);await shot('landed');
  await p.click('#releaseFish');await phase('ready');
  await key('Space');await phase('wait');await key('Space');await phase('failed');
  await key('Digit3');await key('KeyL');
  await p.keyboard.down('Space');await phase('charge');
  await p.waitForFunction(()=>+document.querySelector('#meter').getAttribute('aria-valuenow')===100);await p.keyboard.up('Space');
  await phase('wait');await shot('strong');await phase('bite');await p.keyboard.down('Space');await phase('fight');
  await phase('failed');await p.keyboard.up('Space');console.log(await p.locator('#phase').textContent());
  assert((await p.locator('#phase').textContent()).includes('断'));
  await key('Digit1');await key('Space');await phase('wait');
  await key('KeyP');const r=await p.locator('#reading').textContent();await p.waitForTimeout(400);assert.equal(await p.locator('#reading').textContent(),r);await key('KeyP');
  await phase('bite');await phase('failed');assert((await p.locator('#phase').textContent()).includes('错过'));console.log('missed bite');
  await key('Space');await phase('bite');await key('Space');await phase('fight');
  await phase('failed');assert((await p.locator('#phase').textContent()).includes('脱钩'));console.log('slack line');
  await key('Escape');await phase('off');await key('KeyU');await p.waitForTimeout(500);await shot('dive');
  await p.close();
  const touch=await b.newContext({offline:true,hasTouch:true,isMobile:true,viewport:{width:390,height:844}});
  const phone=await touch.newPage();
  phone.on('pageerror',e=>errors.push(e.message));
  await phone.goto(pathToFileURL(path.resolve('琉光湾.html')).href);
  await phone.waitForSelector('#loader[hidden]',{state:'attached'});
  await phone.tap('#angle');await phone.waitForTimeout(750);await phone.screenshot({path:'work/fish-mobile.png'});
  await phone.touchscreen.tap(155,487);
  await phone.waitForSelector('#angling[data-phase="wait"]',{state:'attached'});
  await phone.tap('#angle');assert.equal(await phone.getAttribute('#angling','data-phase'),'off');
  assert.deepEqual(errors,[]);
  console.log('Passed full cycle / early strike / snapped line / swim / portrait');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
