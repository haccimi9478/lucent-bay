import * as T from 'three';
// One draw call for wind-swept blades and dry seed stems.
export function duneGrass(world,bed,shore,uniforms){
 let seed=828;
 const rnd=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
 const v=[],c=[],heights=[],ix=[];
 for(let j=0;j<460;j++){
  let midx=rnd()*34.-17,midz=rnd()*20.-17.8;
  let d=shore(midx,midz);
  if(d> -3.5||d<-13||(Math.abs(midx)<2.7&&midz> -7.8))continue;
  for(let k=0;k<6+rnd()*18;k++){
   let x=midx+(rnd()-.5)*2.18,z=midz+(rnd()-.5)*1.8;
   let y=bed(x,z),h=(.105+rnd()*.34)*Math.min(1,(-shore(x,z)-2.4)/3);
   if(h<.1)continue;
   let green=rnd(),sun=.52+.45*rnd();
   for(let i=0;i<14;i++){
    let a=rnd()*Math.PI*2,s=Math.sin(a),f=Math.cos(a);
    let r=rnd()*.085,H=h*(.4+rnd()*.9),width=.006+rnd()*.014,lean=.07+rnd()*.25;
    let V=v.length/3;
    for(let l=0;l<3;l++){
     let b=l*.5,rad=r+b*b*lean;
     let X=x+rad*s-H*b*b*.22,Z=z+rad*f-H*b*b*.33,Y=y-.04+H*b;
     let W=width*(1-b*.97);
     for(let sign of [-1,1]){
      v.push(X+sign*f*W,Y,Z-sign*s*W);
      let light=(.13+.87*b)*sun*(.79+.25*rnd());
      c.push((.53-.32*green+.11*b)*light,(.372-.124*green+.15*b)*light,(.092-.05*green+.061*b)*light);
      heights.push(H*b*b);
     }
    }
    ix.push(V,V+1,V+2,V+1,V+3,V+2,V+2,V+3,V+4,V+3,V+5,V+4);
   }
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setAttribute('tint',new T.Float32BufferAttribute(c,3));geo.setAttribute('bend',new T.Float32BufferAttribute(heights,1));geo.setIndex(ix);
 const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms,vertexShader:`
 attribute vec3 tint;attribute float bend;uniform float wind,t;varying vec3 blade;
 void main(){
 vec3 p=position;float a=sin(dot(p.xz,vec2(1.82,2.05))+t*3.7)*.11+.043*sin(p.x*6.+t*5.7)-.055;
 p.xz+=vec2(.48,1.)*bend*a*(wind/7.2);blade=tint;
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`,fragmentShader:`varying vec3 blade;void main(){gl_FragColor=vec4(blade,1.);}`});
 world.add(new T.Mesh(geo,mat));
}
