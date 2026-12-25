// Fixed simulation step and camera for visual regression review.
const {chromium}=require('playwright-core'), {pathToFileURL}=require('url'), path=require('path');
(async()=>{
const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--enable-webgl','--ignore-gpu-blocklist']});
try{
 const args=process.argv.slice(2),tag=args[0]||'now',filename=args[1]||'琉光湾.html';
 const p=await b.newPage({viewport:{width:1440,height:810},offline:true});
 p.on('pageerror',e=>console.log(e.message));p.on('console',e=>{if(e.type()==='error')console.log(e.text().slice(0,600))});
 await p.addInitScript(()=>{
  const raf=window.requestAnimationFrame.bind(window);
  let n=0,t=0,stop=0;
  window.advance=async count=>{
   stop=n+count;
   return new Promise(resolve=>{
    function wait(now){
     if(n===stop){resolve(n);return}
     raf(wait);
    }
    raf(wait)
   })
  };
  window.requestAnimationFrame=fn=>{
    function tick(now){
     if(n>=stop){raf(tick);return;}
     t=n===0?performance.now():t+1000/60;n++;fn(t);
    }
    return raf(tick)
  }
 });
 await p.goto(pathToFileURL(path.resolve(filename)).href);
 await p.keyboard.press('h');
 async function shot(id,frames){
  await p.evaluate(n=>window.advance(n),frames);
  await p.screenshot({path:'work/'+tag+id+'.png'});
 }
 await shot(1,35);await shot(2,102);await p.keyboard.press('3');await shot(3,105);
 console.log('Recorded',tag);
}finally{await b.close();}
})()
