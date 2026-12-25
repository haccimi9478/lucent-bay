const {chromium}=require('playwright-core'), {pathToFileURL}=require('url'), path=require('path');
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--enable-webgl','--ignore-gpu-blocklist']});
 try{
 const hi=process.argv.includes('hd');
 const p=await b.newPage({viewport:hi?{width:1920,height:1080}:{width:1280,height:720},offline:true});
 p.on('pageerror',e=>console.log(e.message));p.on('console',e=>{if(['warning','error'].includes(e.type()))console.log(e.text().slice(0,850))});
 await p.goto(pathToFileURL(path.resolve('琉光湾.html')).href);
 await p.waitForSelector('#loader[hidden]',{state:'attached',timeout:30000});
 await p.keyboard.press('h');
 const wait=ms=>p.waitForTimeout(ms), key=k=>p.keyboard.press(k);
 const snap=async(tag,ms=310)=>{await wait(ms);await p.screenshot({path:'work/'+tag+'.png'});console.log('Shot',tag)};
 async function look(x,y){
   await p.mouse.move(440,350);await p.mouse.down();await p.mouse.move(440+x,350+y,{steps:4});await p.mouse.up();
 }
 await snap('day',950);await key('u');await snap('diving',535);await key('u');await look(10,-145);await snap('sky');
 await key('r');await key('l');await snap('noon',655);
 await key('1');await key('c');await snap('benthos',1850);
 await key('p');await p.locator('#caustics').evaluate(e=>{e.value=0;e.dispatchEvent(new Event('input'))});
 await snap('causticsOff');await p.locator('#caustics').evaluate(e=>{e.value=1;e.dispatchEvent(new Event('input'))});
 await key('p');await key('u');await snap('below',640);await look(116,-281);await snap('window');await key('u');await key('2');await key('r');await key('l');await snap('sunset',1890);
 await look(60,-47);await snap('sunsky');await key('c');await key('c');await key('3');await snap('sunlow',1700);
 }finally{await b.close();}
})()
