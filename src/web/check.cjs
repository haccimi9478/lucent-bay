const {chromium}=require('playwright-core'),{pathToFileURL}=require('url'),path=require('path');
(async()=>{
let b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-webgl','--enable-gpu','--ignore-gpu-blocklist']});
let p=await b.newPage({viewport:{width:1440,height:810}});
try{
let errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',e=>{if(e.type()==='error'||e.type()==='warning')errors.push(e.text())});
await p.goto(pathToFileURL(path.resolve('琉光湾.html')).href);
await p.waitForSelector('#loader[hidden]',{state:'attached'});
await p.waitForTimeout(800);await p.keyboard.press('h');
const snap=async(tag)=>{await p.waitForTimeout(320);await p.screenshot({path:'work/'+tag+'.png'})};
await snap('pure');
await p.mouse.move(105,345);await p.mouse.down();await p.mouse.move(1088,340,{steps:7});await p.mouse.up();
await snap('inland');
await p.keyboard.press('r');await p.keyboard.press('h');
await p.click('#audio');await p.click('#views');await p.click('#views');await p.click('#views');
await p.waitForTimeout(1920);await snap('aerial');
await p.keyboard.press('r');await p.keyboard.press('i');
await p.setViewportSize({width:1920,height:1080});
const speed=await p.evaluate(async()=>{
 let a=performance.now(); let deltas=[],t=a;
 for(let i=0;i<160;i++){await new Promise(requestAnimationFrame);let now=performance.now();deltas.push(now-t);t=now;}
 return [160000/(t-a),deltas.sort((x,y)=>x-y)[151],document.getElementById('perf').innerText];
});
console.log('HD avg fps / p95 ms / hud',speed);
await p.keyboard.press('i');await p.keyboard.press('h');await p.waitForTimeout(1000);
await p.screenshot({path:'work/HD.png'});
await p.keyboard.press('h');await p.setViewportSize({width:390,height:844});await p.mouse.move(205,400);
await snap('mobile');
console.log('errors',errors);
}finally{await b.close();}
})()
