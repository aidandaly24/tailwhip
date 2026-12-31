import * as T from 'three'
import { instances, beam } from './street-mesh.js'
import { canvas, place } from './parts.js'
import { district } from './street.js'

const luminous=(power,map)=>new T.MeshBasicMaterial({color:new T.Color(power,power,power),map:map||null})
const navy=0x111939,steel=0x445882
const aqua=0x28e6fd,rose=0xff2586,amber=0xffac43
const pi=Math.PI

// A low, luminous ferry terminal, an arcade, a canal with a passing elevated
// train and an observation wheel give the grid four different horizons.
function wheel(parent){
 const group=new T.Group(),frame=[],neon=[],legs=[]
 const radius=31
 const point=(i,r,z=0)=>[r*Math.sin(i*pi/24),r*Math.cos(i*pi/24),z]
 for(let i=0;i<48;i++){
   const color=i%3===0?amber:i%3===1?rose:aqua
   for(const z of [-1.8,1.8]){
     beam(frame,point(i,radius,z),point(i+1,radius,z),.74,navy)
     beam(neon,point(i,radius-.27,z+.34),point(i+1,radius-.27,z+.34),.42,color)
   }
   beam(neon,point(i,26.13,1.8),point(i+1,26.13,1.8),.21,rose)
   if(i%2===0){
     beam(frame,point(i,1,0),point(i,radius,1.8),.32,steel)
     beam(neon,point(i,5,2.13),point(i,26,2.13),.117,aqua)
     const [x,y]=point(i,radius+1.62)
     frame.push([x,y,0,3.77,3.75,5.57,navy,0,0,-pi*i/24])
     neon.push([x,y,0,3.3,1.65,5.85,color,0,0,-pi*i/24])
   }
 }
 for(const s of [-1,1]){
   beam(legs,[s*20,-39,3],[0,0,3],2.8,steel)
   beam(legs,[s*20,-39,-3],[0,0,-3],2.8,steel)
 }
 instances(group,frame)
 instances(group,neon,luminous(3.4))
 const support=new T.Group()
 instances(support,legs)
 support.add(group)
 support.position.set(1,36,-246)
 parent.add(support)
 return group
}
function rail(parent,solid,neon){
 const train=[],windows=[]
 for(let i=-2;i<=2;i++){
   const x=20.34*i
   train.push([x,14.77,49,19.95,3.76,3.61,0xbac1dd],
      [x,12.86,49,18.9,.65,3.32,navy],[x,16.75,49,16,.58,2.51,steel])
   windows.push([x,13.69,49,20.02,.24,3.8,rose])
   for(let k=-4;k<=4;k++)windows.push([x+k*2,15.17,49,1.58,1.36,3.71,k%3?0x67dfff:0xffce87])
 }
 for(let j=-11;j<=11;j++){
   const x=22*j
   solid.push([x,11.89,49,22.01,1.43,6.14,0x343d63])
   neon.push([x,11.44,49,22.01,.17,6.31,0x6cceff])
   if(j%5!==0&&Math.abs(x-Math.round(x/104)*104)>15){
     solid.push([x,5.61,49,1.31,11.29,1.8,steel])
     for(const s of [-1,1])beam(solid,[x,6.76,49],[x+s*4.12,11.29,49],.88,steel)
   }
 }
 const car=new T.Group()
 instances(car,train)
 instances(car,windows,luminous(2.38))
 parent.add(car)
 return car
}
function arcade(parent,x,z,side,solids,neon){
 for(let i=-3;i<=3;i++){
   const Z=z+i*8.15,accent=side?rose:amber
   for(const s of [-1,1]){
     solids.push([x+s*14.91,5.1,Z,.74,10.26,.8,navy])
     beam(solids,[x+s*14.91,9.8,Z],[x+s*9,13.5,Z],.63,steel)
     beam(neon,[x+s*14.91,9.34,Z],[x+s*9,13.02,Z],.24,accent)
   }
   neon.push([x,13.08,Z,18.27,.23,.32,i%2?accent:0xffdfae])
   solids.push([x,13.48,Z,18.26,.46,.52,navy])
   if(i%2===0)for(let k=-2;k<=2;k++){
     const h=k%2?11.56:10.7
     solids.push([x+k*3.38,(h+13.3)*.5,Z,.051,13.3-h,.051,navy])
     neon.push([x+k*3.38,h,Z,.69,1.21,.67,k%2?0xffb948:0xff6541])
   }
 }
}
function marqueeAtlas(){
 return canvas(1024,512,(c,w,h)=>{
   const words=['Reef','Rocket','Ember','Midnight','Marina','Pulse','Sakura','Apex']
   const sub=['SURF  CLUB','MOTORS','RECORDS','ARCADE','FERRY  TERMINAL','ELECTRIC','NIGHT  MARKET','RACING  TEAM']
   const colors=['#59eaff','#ff9149','#ff5e95','#9c87ff','#30fff0','#ff498b','#ff8955','#ffe594']
   for(let i=0;i<8;i++){
     const x=i%2*512,y=Math.floor(i/2)*128
     c.save()
     c.translate(x,y)
     const base=c.createLinearGradient(0,0,500,128)
     base.addColorStop(0,colors[i]);base.addColorStop(.45,'#131636');base.addColorStop(1,'#0c0d23')
     c.fillStyle=base;c.fillRect(0,0,512,128)
     c.strokeStyle=colors[i];c.lineWidth=4;c.strokeRect(5,5,502,118)
     c.fillStyle='#131632'
     c.beginPath();c.arc(72,65,52,0,2*pi);c.fill()
     c.strokeStyle='#fff2df';c.lineWidth=9
     for(let j=0;j<3;j++){
      c.beginPath();c.moveTo(39+16*j,44);c.lineTo(59+16*j,65);c.lineTo(39+16*j,86);c.stroke()
     }
     c.textAlign='center'
     c.fillStyle='#fffae6';c.font='78px Display';c.fillText(words[i].toUpperCase(),308,79,330)
     c.fillStyle=colors[i];c.font='bold 23px Barlow';c.fillText(sub[i],303,111,320)
     c.restore()
   }
 })
}
function marquees(scene,signs){
 const pos=[],uv=[],index=[]
 for(const [x,y,z,a,w,id]of signs){
   const u=id%2*.5,v=.75-Math.floor(id/2)*.25,o=pos.length/3
   for(const i of [0,1,2,3]){
     const r=i%2,f=i>1?1:0,off=(r-.5)*w
     pos.push(x+Math.cos(a)*off,y+(f-.5)*w*.25,z-Math.sin(a)*off)
     uv.push(u+.002+r*.496,v+.004+f*.242)
   }
   index.push(o,o+1,o+2,o+2,o+1,o+3)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(index)
 const ads=place(scene,g,luminous(1.96,marqueeAtlas()))
 ads.castShadow=ads.receiveShadow=false
}
export function districts(scene){
 const bodies=[],lights=[],signs=[]
 const ferris=wheel(scene)
 const train=rail(scene,bodies,lights)
 arcade(scene,104,-52,false,bodies,lights)
 arcade(scene,-104,156,true,bodies,lights)
 // Two different crossing structures on the starting avenue.
 for(const z of [-36,153]){
   const tint=z>0?aqua:rose
   bodies.push([0,12.85,z,39,4.1,7.1,navy])
   for(const s of [-1,1]){
     for(let k=-8;k<=8;k++){
       lights.push([k*2.15,13.04,z+s*3.61,1.83,2.35,.092,k%4?tint:0xffdda8])
       beam(bodies,[k*2.15-1,11.43,z+s*3.75],[k*2.15+1,14.56,z+s*3.75],.125,navy)
     }
     lights.push([0,10.81,z+s*3.58,38.62,.191,.34,tint])
     lights.push([0,10.72,z+s*1.3,37.1,.086,.37,0xffe0c1])
   }
 }
 for(let i=-2;i<=1;i++)for(let j=-2;j<=1;j++){
   const x=(i+.5)*district,z=(j+.5)*district
   const accent=[rose,aqua,amber,0x8755ff][(i+j*2+6)%4]
   for(let k=0;k<4;k++){
     const a=k*pi/2,s=Math.sin(a),c=Math.cos(a)
     const X=x+s*34.93,Z=z+c*34.93
     const id=(k+4*i+j+12)%8
     signs.push([X,5.63,Z,a,13.8,id])
     if((j+k)%2===0)signs.push([X+20*c,13.9,Z-20*s,a,17.3,(id+3)%8])
     for(const f of [-1,1]){
       const x=X+30*c*f,z=Z-30*s*f
       bodies.push([x,10.6,z,1.33,20.7,1.4,navy,a])
       lights.push([x+.81*s,10.65,z+.81*c,.53,18.6,.3,accent,a])
       const u=X+19*c*f,v=Z-19*s*f
       bodies.push([u,3.57,v,14,.55,2.62,0x152441,a])
       lights.push([u+1.34*s,3.52,v+1.34*c,14,.169,.13,accent,a])
     }
   }
 }
 // High mast lights span intersections, leaving turning gates unobstructed.
 for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
   const x=i*104,z=j*104
   for(const s of [-1,1]){
     if(Math.abs(x+s*14)>221||Math.abs(z+s*14)>221)continue
     const X=x+14.4*s,Z=z+14.4*s
     bodies.push([X,4.53,Z,.26,9.06,.26,navy],[X-s*5.28,9.07,Z,10.72,.16,.16,steel])
     beam(bodies,[X,7.6,Z],[X-s*5,9,Z],.1,steel)
     for(let k=0;k<2;k++){
       const x=X-s*(6.19+k*3.9)
       bodies.push([x,8.22,Z,.72,1.78,.73,navy])
       lights.push([x,7.78,Z,.39,.39,.76,aqua])
     }
   }
 }
 instances(scene,bodies)
 instances(scene,lights,luminous(2.75))
 marquees(scene,signs)
 return (t,still)=>{
  train.position.x=still?18:(t*17+194)%650-325
  ferris.rotation.z=still?0:t*.061
 }
}
