import * as T from 'three'
import { instances, beam } from './street-mesh.js'
import { sectionLength } from './coastal-bay.js'
import { place, surface, box, rod, combine } from './parts.js'

// The coast and the landmarks have different repeat periods. The road and
// all traffic stay straight. Every structure leaves the shoulders unobstructed.
const lap=sectionLength*3
const white=0xf2ede2,blue=0x29536b,navy=0x20304d,red=0xea4825
const lights=()=>new T.MeshBasicMaterial({color:new T.Color(2.27,2.16,2.35)})
function board(parent,sign,title,x,y,z,w,shade='#007065'){
 const mat=sign(title,'#fffad9',shade)
 const panel=place(parent,new T.PlaneGeometry(w,w*.225),mat,x,y,z)
 panel.castShadow=false
}
function suspension(g,solid,lit){
 for(const z of [52,-52]){
   for(const s of [-1,1]){
     const foot=[s*12.55,-1,z],top=[s*9.14,34,z]
     beam(solid,foot,top,1.72,red,2.35)
     beam(lit,[s*12.32,1,z+1.21],[s*9.24,33,z+1.21],.112,0xff8742)
     solid.push([s*9.23,33.81,z,2.12,2.4,2.31,red])
     lit.push([s*9.23,35.19,z,.37,.43,.41,0xff4e12])
     for(const d of [-1,1])for(let j=0;j<7;j++){
       const from=[s*(9.36+j*.09),33.25-j*.99,z+d*.92]
       beam(solid,from,[s*10.94,.67,z+d*(49-j*6.1)],.115,white)
     }
   }
   solid.push([0,26.7,z,19.7,1.72,2.16,red],[0,21.27,z,20.88,.73,1.81,red])
   for(let i=-3;i<3;i++)beam(solid,[i*3.31,i%2?26:21.5,z],[(i+1)*3.31,i%2?21.5:26,z],.41,red)
   lit.push([0,20.87,z,19.2,.105,1.45,0xff9e5e])
 }
 for(const s of [-1,1]){
  solid.push([s*10.91,1.12,0,.24,.31,202,white])
  for(let j=-25;j<=25;j++)solid.push([s*10.92,.75,j*4,.16,1.13,.15,red])
 }
}
function interchange(g,solid,lit,sign){
 // A pair of sweeping concrete viaducts on different levels.
 for(const s of [-1,1]){
   const pt=i=>[i*9,8+(s+1)*2.87+i*.129,20*s+Math.sin(i*.31)*17*s]
   for(let i=-9;i<9;i++){
     const a=pt(i),b=pt(i+1)
     beam(solid,a,b,10.86,0x758aa1,1.47)
     for(const k of [-1,1]){
       const at=([x,y,z])=>[x,y+1.1,z+k*4.39]
       beam(solid,at(a),at(b),.52,white,.88)
       const strip=([x,y,z])=>[x,y+.39,z+k*4.63]
       beam(lit,strip(a),strip(b),.44,0x32cfda,.18)
     }
     if(i%3===0&&i!==0){
       solid.push([a[0],a[1]/2-2,a[2],2.34,a[1]+4,3.22,0xb1c6d3],
        [a[0],a[1]-1.07,a[2],2.95,.93,9,0xcad7d7])
     }
   }
 }
 board(g,sign,'MARINA',4.8,8.57,24,7.55)
}
function rockGallery(g,solid,lit,sign,materials){
 const wall=surface(0x334360,.78,.04,{side:T.DoubleSide})
 const trim=surface(0xc3cdd1)
 const roof=new T.Group()
 // Continuous vaulted concrete with recessed ribs and an open exit.
 for(let i=0;i<12;i++){
   const a=i*Math.PI/12,b=(i+1)*Math.PI/12
   const p=angle=>[11.99*Math.cos(angle),2.45+9.15*Math.sin(angle)]
   const [x,y]=p(a),[X,Y]=p(b)
   box(roof,wall,(x+X)/2,(y+Y)/2,0,Math.hypot(X-x,Y-y)+.15,.55,92,0,0,0,Math.atan2(Y-y,X-x))
   for(const z of [-45.9,45.9]){
    box(roof,trim,(x+X)/2,(y+Y)/2,z,Math.hypot(X-x,Y-y)+.42,1.12,1.47,0,0,0,Math.atan2(Y-y,X-x))
   }
 }
 for(const s of [-1,1]){
   solid.push([s*11.9,1.23,0,.54,2.64,92,0x355267],[s*11.79,1.04,0,.41,.85,92,0xc2c6bf])
   lit.push([s*11.51,1.33,0,.13,.113,91,0xf8ad43],[s*9.82,7.21,0,.22,.2,90,0x53d2f9])
   for(let j=-5;j<=5;j++){
     solid.push([s*11.26,2.92,8.33*j,.51,5.71,.54,0x243658])
     beam(solid,[s*11.31,5.3,8.33*j],[s*8.59,8.52,8.33*j],.5,0x243658)
     beam(solid,[s*8.59,8.52,8.33*j],[s*4.83,10.43,8.33*j],.5,0x243658)
     lit.push([s*5.2,9.71,j*8.33,.59,.182,3.7,0xffd196],
       [s*10.9,2.28,j*8.33,.11,.76,.25,0xfe9949])
   }
 }
 combine(roof)
 g.add(roof)
 // An unbroken cliff wraps around the vault. The first ring follows the
 // concrete reveal exactly. Each subsequent ring pulls back into the cliff.
 const rock=materials.rock
 const rockSkin=surface(0xffffff,.95,.015,{side:T.DoubleSide,vertexColors:true,map:rock.map,normalMap:rock.normalMap})
 rockSkin.normalScale.setScalar(.78)
 const v=[],idx=[],uv=[],colors=[]
 const N=33
 for(const end of [-1,1])for(let ring=0;ring<7;ring++)for(let i=0;i<N;i++){
   const a=(i-4)*Math.PI/24, t=Math.max(0,Math.min(Math.PI,a))
   const x=Math.cos(t)*12.16,y=2.45+Math.sin(t)*9.35-Math.max(0,Math.abs(i-16)-12)*1.04
   const n=Math.sin(i*8.7+.83*ring)+.7*Math.sin(5.75*i+ring)
   const outer=[0,.04,.22,.36,.67,1,1.09][ring]
   const r=ring<2?0:n
   const X=x*(1+outer*3.38)+r*.84
   const Y=y+outer*(14.86+8*t+Math.sin(5.74*t)*3)*Math.sin(t)+r*1.15
   const z=end*(46.31-[0,.42,1.71,1.22,4.61,8,46.31][ring]+r*.61*(ring===6?0:1))
   const k=v.length/3
   v.push(X,Y,z)
   uv.push(X/17,(Y+.52*Math.abs(z))/15)
   const ink=new T.Color([0xb79178,0xe9bd8d,0xaa7b63,0xda9c73,0xf7c399,0x56a659,0x2c754d][ring]).multiplyScalar(1.76+n*.19)
   colors.push(ink.r,ink.g,ink.b)
   if(ring&&i)idx.push(k-N-1,k-N,k,k-N-1,k,k-1)
 }
 const shell=new T.BufferGeometry()
 shell.setAttribute('position',new T.Float32BufferAttribute(v,3))
 shell.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 shell.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 shell.setIndex(idx)
 shell.computeVertexNormals()
 const cliff=place(g,shell,rockSkin)
 cliff.userData.sharedMaps=true
 cliff.castShadow=false
 board(g,sign,'NORTH PASS',0,12.11,46.88,10.8,'#115b66')
}
function harbor(g,solid){
 // The marina is marked by a striped lighthouse and a ferry pier.
 const tower=new T.Group()
 const a=surface(white),b=surface(red),dark=surface(navy)
 const x=-26,z=4
 for(let i=0;i<5;i++)rod(tower,i%2?b:a,4.45-.44*i,[x,i*4-1,z],[x,i*4+3,z],14,4.01-.44*i)
 rod(tower,dark,3.55,[x,18.8,z],[x,19.52,z],20)
 rod(tower,lights(),1.73,[x,19.5,z],[x,22.52,z],12)
 rod(tower,b,2.5,[x,22.48,z],[x,24.93,z],14,.23)
 for(let i=0;i<8;i++){
  const t=i*Math.PI/4
  solid.push([x+1.81*Math.sin(t),21,z+1.81*Math.cos(t),.18,3.33,.18,navy])
 }
 combine(tower)
 g.add(tower)
 for(let i=0;i<3;i++){
   const z=-46+i*33
   solid.push([-36,.49,z,48,.64,5.79,0xc69269])
   for(let j=0;j<7;j++)solid.push([-16-j*6,0,z,1.06,2.78,1.2,blue])
 }
 for(let i=0;i<4;i++){
   const x=-52-i*7,z=21-i*9
   solid.push([x,.6,z,4.12,1.69,13,white],[x,2,z-.7,3.42,1.38,7,blue],
    [x,3.08,z-.4,3.79,.79,7.78,white],[x,5,z,.11,4,.11,navy])
 }
}
export function landmarks(scene,sign,materials){
 const sites=[]
 const add=(z,range,design)=>{
   const root=new T.Group(),structure=[],glow=[]
   design(root,structure,glow,sign,materials)
   const mesh=instances(root,structure)
   if(mesh)mesh.castShadow=true
   instances(root,glow,lights())
   sites.push({root,z,range})
   scene.add(root)
 }
 add(112,103,suspension)
 add(296,48,rockGallery)
 add(428,62,harbor)
 add(566,58,interchange)
 add(702,62,harbor)
 add(850,103,suspension)
 add(1030,48,rockGallery)
 add(1187,58,interchange)
 return z=>{
   let tunnel=0
   for(const site of sites){
     // Recycle only on the far side of the fog. The next portal becomes
     // visible before the old one leaves the camera's rear boundary.
     const position=site.z+lap*Math.ceil((z-site.z-site.range-27)/lap)
     const delta=position-z
     site.root.visible=delta-site.range<267
     site.root.position.z=-position
     if(site.range===48)tunnel=Math.max(tunnel,1-T.MathUtils.smoothstep(Math.abs(delta),38,53))
   }
   return tunnel
 }
}
