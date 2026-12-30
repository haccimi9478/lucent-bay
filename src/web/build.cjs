const fs=require('fs'),esbuild=require('esbuild'),path=require('path');
process.chdir(__dirname);
const encoded=file=>fs.readFileSync(file).toString('base64');
const data={world:JSON.parse(fs.readFileSync('../runtime/world.json','utf8'))};
for(let i=0;i<5;i++)for(let kind of ['mesh','band'])data[kind+i]=encoded('../runtime/'+kind+i+'.raw');
for(let [id,tag] of ['coast_rocks_05','coast_land_rocks_03','damp_beach_sand'].entries()){
 for(let flavor of ['diff','nor_gl'])data[flavor+id]=encoded('../assets/textures/'+tag+'_'+flavor+'_2k.jpg');
}
data.fish=encoded('../assets/BarramundiFish.glb');
data.audio=encoded('../../renders/Surf.wav');
for(const name of ['reef','reefDistance','vapor'])data[name]=encoded('../runtime/'+name+'.raw');
const code=esbuild.buildSync({absWorkingDir:__dirname,entryPoints:['main.js'],bundle:true,write:false,minify:true,legalComments:'inline',target:'es2021'}).outputFiles[0].text;
let page=fs.readFileSync('shell.html','utf8').replace('/*__CODE__*/',()=>code.replaceAll('</script','<\\/script')).replace('/*__ASSETS__*/',()=>JSON.stringify(data));
const license=fs.readFileSync('THREE-LICENSE.txt','utf8');
fs.writeFileSync('../../琉光湾.html',page+'\n<!-- Three.js\n'+license+'\n-->');
console.log('Compiled',Math.round(page.length/1048576),'MiB');
