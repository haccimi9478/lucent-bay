const path=require('path'),fs=require('fs'),{chromium}=require('playwright-core'),{pathToFileURL}=require('url');
(async()=>{
 const dir=path.resolve('work/only-html');fs.mkdirSync(dir,{recursive:true});
 const file=path.join(dir,'琉光湾.html');fs.copyFileSync('琉光湾.html',file);
 const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-webgl','--enable-gpu','--ignore-gpu-blocklist']});
 try{
 const c=await b.newContext({offline:true,viewport:{width:1366,height:768}});
 const p=await c.newPage();let errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('console',e=>{if(e.type()==='error'||e.type()==='warning')errors.push(e.text())});
 p.on('request',q=>{if(/^https?:/.test(q.url()))errors.push(q.url())});
 await p.goto(pathToFileURL(file).href);await p.waitForSelector('#loader[hidden]',{state:'attached'});
 await p.click('#wind');
 for(let id of ['shore','white','fine','swell','chop','caustics','slider']){
  await p.locator('#'+id).press('ArrowRight');
 }
 console.log('Controls',await p.locator('#sw').innerText(),await p.locator('#fw').innerText(),await p.locator('#windval').innerText());
 for(let i of [1,2,0]){
  await p.click('[data-light="'+i+'"]');
  if(await p.getAttribute('[data-light="'+i+'"]','aria-pressed')!=='true')errors.push('preset '+i);
 }
 await p.click('#wind');
 await p.click('#help');await p.click('#dive');await p.waitForTimeout(300);
 if(await p.textContent('#dive')!=='返回水面')errors.push('dive control');
 await p.keyboard.down('w');await p.keyboard.down('q');await p.waitForTimeout(390);
 await p.keyboard.up('w');await p.keyboard.up('q');await p.keyboard.press('u');
 if(await p.textContent('#dive')!=='潜入水下')errors.push('return from dive');
 await p.click('#audio');await p.press('body','p');await p.press('body','f');await p.press('body','p');
 await p.keyboard.down('e');await p.waitForTimeout(140);await p.keyboard.up('e');await p.press('body','r');await p.mouse.click(805,492,{button:'right'});
 await p.waitForTimeout(610);await p.screenshot({path:'work/onlyTest.png'});
 await p.waitForTimeout(530);console.log('Offline test',errors,'files',fs.readdirSync(dir));if(errors.length)process.exitCode=1;
 }finally{await b.close()}
})()
