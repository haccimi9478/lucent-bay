const {chromium}=require('playwright-core'), {pathToFileURL}=require('url'),path=require('path');
(async()=>{
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--enable-gpu','--disable-background-timer-throttling']});
try{
 const p=await browser.newPage({viewport:{width:1280,height:720}});
 p.on('pageerror',e=>console.log('PAGE',e));p.on('console',msg=>console.log(msg.type(),msg.text().slice(0,2000)));
 await p.goto(pathToFileURL(path.resolve('琉光湾.html')).href,{waitUntil:'load',timeout:60000});
 await p.waitForSelector('#loader[hidden]',{state:'attached',timeout:20000});
 await p.keyboard.press('i');
 await p.waitForTimeout(900);
 console.log(await p.evaluate(()=>{let gl=document.querySelector('canvas').getContext('webgl2');return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}));
 const shot=async tag=>p.screenshot({path:'work/'+tag+'.png',timeout:25000});
 await shot('web');
 if(process.argv.includes('short'))return;
 await p.click('#wind');await p.click('[data-wind="13"]');await p.waitForTimeout(1650);await shot('high');
 await p.click('#wind');await p.keyboard.press('c');await p.keyboard.press('1');await p.waitForTimeout(1900);await shot('webclose');
 await p.keyboard.press('c');await p.keyboard.press('3');await p.waitForTimeout(1700);await shot('weblow');
 await p.keyboard.press('r');await p.keyboard.down('w');await p.waitForTimeout(1200);await p.keyboard.up('w');await p.mouse.move(700,400);await p.mouse.down();await p.mouse.move(873,455,{steps:5});await p.mouse.up();await p.keyboard.press('Space');await p.waitForTimeout(400);await shot('walk');
 console.log('stats',await p.locator('#perf').innerText());
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
