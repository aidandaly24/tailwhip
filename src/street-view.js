import * as T from 'three'
import { surfaceRoad } from './street-road.js'
import { streetLight } from './street-light.js'
import { box, sphere, rod, canvas, place, surface, combine, torus } from './parts.js'
import { coastDetails, sectionLength } from './coastal-bay.js'
import { streetEffects } from './street-effects.js'
import { chaseCamera } from './street-camera.js'
import { terminal } from './terminal.js'
import { landmarks } from './expressway.js'
import { districts } from './night-districts.js'
import { rearMirror, patrolLight } from './pursuit-view.js'
import { instances } from './street-mesh.js'
import { trafficModels } from './street-traffic.js'
import { sportsCar } from './supercars.js'
import { district, cross, barricades, gate, bestGhost, rivalPose, streetPose } from './street.js'
const pi=Math.PI
const unlit=(color,opts)=>new T.MeshBasicMaterial({color,...opts})
const seed=i=> {const v=Math.sin(i*947.74+12.32)*7341.749;return v-Math.floor(v)}
function billboard(text,ink='#fff3c5',base='#151536'){
 return unlit(0xffffff,{map:canvas(512,128,(c,w,h)=>{
   c.fillStyle=base;c.fillRect(0,0,w,h);c.fillStyle=ink
   c.beginPath();c.moveTo(12,113);c.lineTo(34,15);c.lineTo(62,15);c.lineTo(40,113);c.fill()
   c.font='96px Display';c.textAlign='center';c.textBaseline='middle';c.fillText(text.toUpperCase(),282,65,415)
 })})
}
function lightPool(){
 return canvas(96,96,(c,w)=>{
  const g=c.createRadialGradient(48,48,0,48,48,48)
  g.addColorStop(0,'#fff');g.addColorStop(.17,'#ffffff9e');g.addColorStop(.48,'#ffffff35');g.addColorStop(1,'#ffffff00')
  c.fillStyle=g;c.fillRect(0,0,w,w)
 })
}
function facade(i){
 const map=canvas(256,512,(ctx,w,h)=>{
   ctx.fillStyle=['#151942','#211b43','#171d39'][i%3];ctx.fillRect(0,0,w,h)
   for(let y=4;y<h;y+=16)for(let x=4;x<w;x+=16){
    const a=seed(i+x*3.719+y*49)
    ctx.fillStyle=a<.53?'#242b53':a<.65?'#60678b':a<.8?'#ffdc97':a<.91?'#f695b2':'#9ec1f7'
    ctx.fillRect(x,y,10,6)
   }
   ctx.fillStyle=['#0fe8e4','#f94f97','#8964ef'][i%3];ctx.fillRect(2,2,w-4,3);ctx.fillRect(2,2,3,h)
 })
 return unlit(new T.Color(1.8,1.85,2.1),{map})
}
function skyline(scene,show){
 const towers=[[],[],[]]
 for(let j=0;j<108;j++){
  const a=j*2.3999,r=(show?62:350)+seed(j)*101,h=(show?12:28)+seed(j+291)*100
  towers[j%3].push([r*Math.cos(a),h/2-6,r*Math.sin(a),12+seed(j+3)*12,h,15+seed(j+3)*12,0xffffff,a])
 }
 towers.forEach((blocks,i)=>instances(scene,blocks,facade(i)))
}
function showroomScene(scene){
 skyline(scene,true)
 const base=[],lines=[]
 for(let i=0;i<24;i++){
  const a=i*pi/12,x=Math.sin(a),z=Math.cos(a)
  base.push([x*14,3,z*14,.26,6,.26,0x263354,-a])
  lines.push([x*13.85,2.91,z*13.85,.056,5.6,.05,i%3?0x75edff:0xff4666,-a])
  base.push([x*14,.25,z*14,3.75,.46,.22,0x262644,a])
  lines.push([x*13.8,.49,z*13.8,3.67,.06,.08,0xa8bdff,a])
  if(i%4===0){
    base.push([x*5.8,6,z*5.8,.8,.08,11.7,0x161e39,a])
    lines.push([x*6,5.91,z*6,.38,.02,10.83,0xc3fbff,a])
  }
 }
 for(let i=0;i<80;i++){
   const a=pi*2*i/80
   lines.push([Math.sin(a)*3.6,.022,Math.cos(a)*3.6,.105,.018,.042,i%5?0x9da9dd:0xffc646,a])
 }
 for(const r of [3.3,3.38,5.5])torus(scene,unlit(r===3.3?0x91faff:0x6e8bbb),0,.01,0,r,.013,0,pi/2,128)
 instances(scene,lines,unlit(0xffffff));instances(scene,base)
}
// The road-level shopfronts have their own material so the upper windows
// can stay small and the turn landmarks remain legible from a low camera.
function frontage(i,patrol){
 const map=canvas(1024,256,(c,w,h)=>{
   const accent=['#3deeff','#f33b86','#ffd079'][i]
   const vertical=c.createLinearGradient(0,0,0,h)
   vertical.addColorStop(0,'#182247');vertical.addColorStop(.31,'#2c2d47');vertical.addColorStop(1,'#0c0d26')
   c.fillStyle=vertical;c.fillRect(0,0,w,h)
   c.fillStyle='#090d24';c.fillRect(0,77,w,14)
   c.fillStyle=accent;c.fillRect(0,80,w,4)
   for(let x=15;x<w;x+=128){
     c.fillStyle='#10142b';c.fillRect(x,94,113,151)
     const glass=c.createLinearGradient(0,96,0,222)
     glass.addColorStop(0,i===1?'#dd6c60':'#739aca');glass.addColorStop(.52,'#344679');glass.addColorStop(1,'#15234c')
     c.fillStyle=glass;c.fillRect(x+6,101,99,123)
     for(let j=0;j<8;j++){
      const y=112+j*12;c.fillStyle=i===1?'#1010295a':'#13142733'
      c.fillRect(x+6,y,99,3)
     }
     for(let j=0;j<16;j++){
       const height=10+seed(x+j)*44
       c.fillStyle=j%2?'#151634':'#25234c'
       c.fillRect(x+6+j*6,222-height,8,height)
     }
     c.fillStyle='#111323';c.fillRect(x+52,98,6,129);c.fillRect(x+6,137,99,4)
     c.fillStyle='#424879';c.fillRect(x-8,91,5,149)
     c.fillStyle=accent;c.fillRect(x+13,103,82,3)
     if(x%256===15){c.fillStyle='#020820';c.fillRect(x+8,165,43,26);c.fillStyle=accent;c.font='19px Display';c.fillText('OPEN',x+11,185)}
     c.fillStyle='#090d24';c.fillRect(x,15,110,48)
     c.fillStyle='#37466d';for(let j=0;j<11;j++)c.fillRect(x+6+9*j,21,6,33)
   }
   c.fillStyle=accent;c.fillRect(0,3,w,4)
 })
 const mat=unlit(0xffffff,{map})
 if(patrol)patrol.wash(mat)
 return mat
}
function port(scene,opaque,glow){
 // Cargo cranes and shipping stacks sit across the water at the edge of the grid.
 for(let i=-2;i<=2;i++){
   const x=i*district
   for(const sign of [-1,1]){
     const z=sign*264, tint=i%2===0?0xfe7537:0x087b9e
     opaque.push([x,0,z,105,3,32,0x141a36])
     for(let j=-3;j<=3;j++)for(let tier=0;tier<1+Math.floor(seed(i+j*.23+1)*3);tier++){
      const X=x+12.3*j
      opaque.push([X,2.91+2.72*tier,z,11.98,2.63,5.54,[0x92353d,0x3c4575,0x2f9a96,0xb17328][Math.abs(j+tier*5)%4]])
      glow.push([X-3,3.2+2.72*tier,z-sign*2.82,2.27,.34,.07,0xbfb393])
     }
     if(i%2)continue
     for(const k of [-1,1]){
      opaque.push([x+k*5.25,12,z,1.27,24,1.36,tint,0,0,.26*k])
      glow.push([x+k*5.25,12,z-sign*.72,.21,23,.07,0xff8e35,0,0,.26*k])
     }
     opaque.push([x,25,z,2.2,23,2,tint],[x+6,24,z,42,2,2,tint],[x-11,26,z,8,3,4,0x262647])
     for(const k of [-1,1]){
       opaque.push([x+12*k,29.78,z,.26,26,.33,tint,0,0,k*1.11])
       glow.push([x+20+k,19,z,.107,11,.107,0xd49176])
     }
     glow.push([x,37,z,.55,.55,.55,0xff293d],[x+27,25,z,.61,.57,.5,0xffea9e],[x+20,14,z,3.05,.67,.41,0xffb324])
   }
 }
 for(const side of [-1,1]){
  const water=surface(0x242e69,.23,.32)
  place(scene,new T.PlaneGeometry(680,103),water,0,.03,side*274,-pi/2)
  place(scene,new T.PlaneGeometry(103,440),water,side*274,.03,0,-pi/2)
  for(let j=-10;j<=10;j++)for(let edge=0;edge<2;edge++){
    const x=edge?222*side:20*j, z=edge?20*j:222*side
    opaque.push([x,1.03,z,edge?.9:2.59,.55,edge?2.59:.9,0x151435])
    glow.push([x,1.41,z,edge?.46:1.84,.31,edge?1.84:.46,0xffbd62])
  }
 }
}
function cityscape(scene,patrol){
 skyline(scene,false)
 const opaque=[],glow=[],buildings=[[],[],[]],shops=[[],[],[]]
 port(scene,opaque,glow)
 const districtMotion=districts(scene)
 for(let i=-2;i<=1;i++)for(let j=-2;j<=1;j++){
  const x=(i+.5)*district,z=(j+.5)*district
  opaque.push([x,.21,z,77,.42,77,0x40507a])
  glow.push([x,.235,z,77.3,.17,77.3,(i+j)%2?0x54dded:0xfd6194])
  for(let k=0;k<4;k++){
   const X=x+(k%2?1:-1)*18,Z=z+(k>1?1:-1)*18,h=(j===-2?9:19)+seed(411+i*5+j+k*.3)*(j===-2?24:78)
   buildings[k%3].push([X,h/2,Z,31,h,31,0xffffff])
   shops[(k+6+i+j)%3].push([X,3.9,Z,32,7.8,32,0xffffff])
   opaque.push([X,8,Z,33,.47,33,0x4c4f70])
   if(h>34) {
    opaque.push([X,h+1,Z,24,2.5,24,0x181335],[X+3,h+4,Z-3,2.1,8,2,0x182646])
    glow.push([X+3,h+8.2,Z-3,.27,1,.27,0xff3466])
   }
   glow.push([X,7.8,Z,33.2,.22,33.2,k%3===0?0xff438c:0x66feff])
  }
  for(let k=0;k<4;k++){
   const a=k*pi/2,s=Math.sin(a),c=Math.cos(a)
   for(let l=-2;l<=2;l++){
    const X=x+s*37+c*l*15,Z=z+c*37-s*l*15
    opaque.push([X,2.75,Z,.135,5.5,.135,0x121637])
    opaque.push([X,5.52,Z,1.62,.184,.416,0x181f35,a])
     glow.push([X,5.43,Z,1.33,.141,.418,0xffd6a9,a])
     if(Math.abs(l)===2)glow.push([X,3.35,Z,.211,2.74,.211,l>0?0xfbb839:0x36dad8])
   }
  }
 }
 for(let i=-2;i<=2;i++){
  const v=i*district
  for(let j=-26;j<=26;j++){
   const u=8*j
   if(Math.abs(u-Math.round(u/104)*104)<15)continue
   for(let d of [-9,0,9]){
    glow.push([v+d,.014,u,.13,.012,3.6,d?0x7595c6:0xffc05f],[u,.014,v+d,3.6,.012,.13,d?0x7595c6:0xffc05f])
   }
  }
 }
 for(const s of [-1,1]){
  opaque.push([s*222,.5,0,1,1,444,0x34395e],[0,.5,s*222,444,1,1,0x34395e])
  glow.push([s*222,1,0,1,.14,445,0xff4b55],[0,1,s*222,445,.14,1,0xff4b55])
 }
 for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)for(const side of [-1,1]){
   const x=i*district,z=j*district
   for(let k=-4;k<=4;k++){
    if(Math.abs(z+15*side)<220)glow.push([x+k*2.4,.021,z+15*side,1.26,.012,2.37,0x7885a0])
    if(Math.abs(x+15*side)<220)glow.push([x+15*side,.021,z+k*2.4,2.37,.012,1.26,0x7885a0])
   }
 }
 const blockades=barricades.map(b=>{
   const g=new T.Group()
   const red=unlit(new T.Color(0xff4525).multiplyScalar(1.86)),white=unlit(0xffedc4),dark=surface(0x132242)
   const y=b.spike?.18:1
   box(g,dark,0,y*.5,0,11.9,y,.53)
   for(let i=-5;i<=5;i++){
    box(g,i%2?red:white,i,.54*y,0,.81,.86*y,.58,0,0,0,-.39)
    if(b.spike)rod(g,red,.15,[i,.14,0],[i,.47,0],5,.01)
   }
   if(!b.spike){
     for(const x of [-5,5]){
       sphere(g,red,x,1.27,0,.22,.22,.22,7)
       box(g,dark,x,.186,0,1.65,.38,1.38)
       box(g,white,x,1.011,0,1.36,.044,.51)
     }
     box(g,dark,0,1.12,0,3.76,1.43,.735)
     const lateral=b.axis?b.z:b.x
     const side=Math.sign(lateral-cross(lateral))
     for(let i=-1;i<=1;i++)for(const s of [-1,1])
       box(g,white,i*1.13,1.128+s*.252,0,.752,.218,.782,0,0,0,s*side*.69)
     box(g,red,0,1.804,0,3.7,.092,.782)
   }
   g.position.set(b.x,0,-b.z);g.rotation.y=b.axis*pi/2;scene.add(combine(g));return g
 })
 instances(scene,opaque)
 instances(scene,glow,unlit(new T.Color(1.5,1.45,1.7)))
 buildings.forEach((list,i)=>instances(scene,list,facade(i)).layers.enable(1))
 shops.forEach((list,i)=>instances(scene,list,frontage(i,patrol)).layers.enable(1))
 return {blockades,districtMotion}
}
function gateArch(scene){
 const root=new T.Group()
 const orange=unlit(0xffbd34),white=unlit(0xfffbd7),dark=surface(0x141b39)
 for(const s of [-1,1]){
  box(root,dark,11*s,4.4,0,.52,8.8,.77)
  box(root,orange,10.88*s,4.4,.415,.3,8.8,.12)
  for(let i=0;i<3;i++)box(root,white,11*s,.6+i*.8,0,.6,.25,.89)
 }
 box(root,dark,0,8,0,22.7,2,.9);box(root,orange,0,7,0,22.6,.21,.93)
 combine(root)
 const labels=['LEFT','FINISH','RIGHT'].map(t=>billboard(t,'#122348','#ffce30'))
 const plaque=place(root,new T.PlaneGeometry(7.4,1.77),labels[1],0,8,.474)
 scene.add(root)
 return {show(g){
  root.visible=!!g
  if(!g)return
  root.position.set(g.x,0,-g.z)
  root.rotation.y=-g.yaw;plaque.material=labels[g.turn+1]
 },labels}
}

function coastal(scene,width,materials){
 const scenery=new T.Group(),solid=[],lit=[]
 const sites=landmarks(scene,billboard,materials)
 for(let i=0;i<sectionLength/12;i++){
  const z=-12*i-6
  for(const s of [-1,1]){
   const edge=width*s
   solid.push([edge,.51,z,.22,.14,12,0xbcc7ca],[edge,.28,z,.19,.56,.15,0x394249])
   lit.push([edge,.7,z,.24,.24,.24,0xf8fcff])
   if(!(i%2)){
     solid.push([edge+s*.8,4.4,z,.135,8.8,.136,0x1c344b],[edge-.43*s,8.65,z,2.6,.12,.18,0x314364,0,0,.21*s])
     lit.push([edge-1.41*s,8.38,z,.78,.12,.28,0xffedb4])
   }
   if(s<0)solid.push([edge-1.63,.034,z,3.72,.18,12.02,0xdcc5a6])
  }
 }
 coastDetails(scenery,width,materials)
 instances(scenery,solid)
 instances(scenery,lit,unlit(0xffffff))
 scene.add(scenery)
 const next=scenery.clone()
 scene.add(next)
 return z=>{
   const tile=Math.floor((z-22)/sectionLength)
   scenery.position.z=-tile*sectionLength
   next.position.z=scenery.position.z-sectionLength
   next.visible=z-tile*sectionLength>sectionLength-269
   return sites(z)
 }
}
function dispose(graph){
 const unique=new Set()
 const free=x=>{if(x&&!unique.has(x)){unique.add(x);x.dispose?.()}}
 graph.traverse(o=>{if(o.isInstancedMesh)free(o);if(!o.isSprite)free(o.geometry);if(!o.userData.sharedMaps)free(o.material?.map);free(o.material)})
}
export function streetView(view,type,settings){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(52,1,.09,520)
 const showroom=type==='showroom',drag=type==='drag',coast=type==='highway',town=!showroom&&!drag&&!coast
 const renderer=view.renderer
 const fast=settings.quality==='fast'||settings.quality==='auto'&&matchMedia('(pointer:coarse)').matches
 const {sky,sun,look,illuminate}=streetLight(scene,type,view)
 const road=surfaceRoad(scene,type,view)
 if(type==='pursuit'){
   scene.background=new T.Color(0x242554)
   scene.traverse(node=>{if(node.isLight)node.layers.enable(1)})
 }
 const vehicles=[]
 const motionOff=matchMedia('(prefers-reduced-motion: reduce)')
 let previousModel=-1
 let driver,ghost,rival,scenery,cops=[],opponents=[],labels=[]
 const setVehicle=(model,id,low,patrol=false)=>{
  const machine=sportsCar(model,id,low,patrol)
  if(patrol)machine.body.traverse(mesh=>mesh.layers.enable(1))
  scene.add(machine.root);machine.model=model
  return machine
 }
 const points=lightPool()
 const pool=(color,x,z,w,l)=>{
   const mat=unlit(color,{map:points,blending:T.AdditiveBlending,transparent:true,depthWrite:false})
   const mesh=place(scene,new T.PlaneGeometry(w,l),mat,x,.038,z,-pi/2)
   mesh.castShadow=false;return mesh
 }
 const red=pool(0xfd1b2a,0,0,3.4,2.3)
 const beacons=type==='pursuit'||type==='duel'?patrolLight(scene):null
 const rear=type==='pursuit'?rearMirror(renderer,fast,scene,cops):null
 let route,blocks,trafficDraw,districtMotion
 if(showroom)showroomScene(scene)
 else if(town){
   const city=cityscape(scene,beacons)
   blocks=city.blockades
   districtMotion=city.districtMotion
   if(type!=='pursuit'){route=gateArch(scene);labels=route.labels}
 }
 else if(coast)trafficDraw=trafficModels(scene)
 const move=(obj,m,t,offset=0)=>{
   obj.root.position.set(m.x,0,-m.z)
   obj.root.rotation.y=-(m.yaw||0)-(m.slip||0)+offset
   obj.update(m,t,motionOff.matches)
 }
 const effects=showroom?null:streetEffects(scene,fast)
 const follow=chaseCamera(camera,drag,town)
 const forward=new T.Vector3(),relative=new T.Vector3()
 let lastZ=null,lastEvent,lastPacket,age=0
 function draw(p,choice,t,dt,motion){
  const h=p?.street,c=p?.target,driverId=c?.character??10
   const changed=lastEvent!==h
   if(changed){lastEvent=h;lastZ=null;lastPacket=null;age=0}
   const advancing=p?.room&&!p.primary&&!h.count&&!h.reset&&!p.ended&&!c.motor.ended
   age=advancing&&p.time===lastPacket?Math.min(.095,age+dt):0
   lastPacket=p?.time
   const m=age?streetPose(c.motor,age,type):c?.motor
  const model=showroom?choice:m.model
  const cut=changed||previousModel!==model||(!showroom&&lastZ!==null&&
    (Math.abs(m.z-lastZ)>32||Math.abs(m.x-driver.root.position.x)>20))
  previousModel=model
  if(driver?.model!==model){
    if(driver){scene.remove(driver.root);dispose(driver.root)}
    driver=setVehicle(model,driverId,false)
  }
  camera.clearViewOffset()
  const aspect=camera.aspect=innerWidth/innerHeight
  const portrait=aspect<=1
  let cover=0
  if(showroom){
   const a=.758+Math.sin(t*.365)*.32
   const d=portrait?Math.max(6.6,Math.min(12.85,6.35/aspect)):Math.max(6.65,15.6/aspect)
   camera.fov=portrait?Math.max(44,2*Math.atan(3.02/(aspect*d))*180/pi):38
   camera.position.set(-Math.sin(a)*d,(portrait?Math.max(2.11,d*.22):2.37)+.28*Math.sin(t*.57),-Math.cos(a)*d)
   camera.lookAt(0,.585,0)
   camera.setViewOffset(innerWidth,innerHeight,portrait?0:innerWidth*.21,portrait?innerHeight*.215:0,innerWidth,innerHeight)
   red.position.set(0,.037,2.44);red.material.opacity=.39
  }else{
   t=h.clock+age
   if(!town&&!scenery)scenery=drag
     ?terminal(scene,Math.max(9.4,h.line.length*2.35+1.5),billboard)
     :coastal(scene,10.6,view.surfaces)
   if(scenery)cover=scenery(m.z,t,motionOff.matches)
   move(driver,m,t)
   const facingYaw=-driver.root.rotation.y
   red.position.copy(driver.root.position).addScaledVector(forward.set(Math.sin(facingYaw),0,-Math.cos(facingYaw)),-2.32)
   red.position.y=.04;red.rotation.z=-facingYaw
   red.material.opacity=m.brake?.52:.16
   if(coast){
    trafficDraw(age?{seed:h.seed,clock:t,target:h.target,legacyTraffic:h.legacyTraffic}:h,m.z)
    const past=bestGhost(h.ghost,t)
    if(past&&!ghost){
     ghost=setVehicle(h.ghostModel??0,0,true)
     ghost.root.traverse(mesh=>{if(mesh.material){mesh.castShadow=false;mesh.material.transparent=true;mesh.material.opacity=.21;mesh.material.depthWrite=false;mesh.material.color.set(0x7becff)}})
     ghost.shadow.visible=false
    }
    if(ghost){ghost.root.visible=!!past&&Math.abs(m.z-past.z)>3.5;if(past)move(ghost,past,t)}
   }
   if(town){
    districtMotion(t,motionOff.matches)
    blocks.forEach((g,i)=>g.visible=type==='pursuit'&&m.heat>=barricades[i].heat&&!(m.spent&(1<<i)))
    route?.show(gate(h,m.checkpoint))
    if(type==='duel'){
     rival??=setVehicle(1,13,true,true)
     move(rival,rivalPose(h,t),t)
     beacons.update([rival],driver.root.position,t,motionOff.matches)
    }
    if(type==='pursuit'){
     for(let i=m.patrol.length;i<cops.length;i++)cops[i].root.visible=cops[i].glow.visible=false
     for(const [i,pat] of m.patrol.entries()){
       if(!cops[i]){
        cops[i]=setVehicle(1,13,true,true)
        const car=cops[i]
        car.glow=pool(0x428bff,0,0,9,10)
        car.glow.layers.enable(1)
        // Keep the flash readable in the narrow mirror. Depth testing lets
        // buildings and closer vehicles block the light.
        car.halo=new T.Sprite(new T.SpriteMaterial({
          map:points,blending:T.AdditiveBlending,transparent:true,depthWrite:false
        }))
        car.halo.layers.enable(1)
        car.halo.scale.set(4.3,1.64,1)
        car.body.add(car.halo)
       }
       const cop=cops[i]
       cop.glow.visible=true
       move(cop,pat,t)
       cop.glow.position.set(pat.x,.041,-pat.z)
       cop.glow.material.color.set(motionOff.matches?0x8852db:Math.sin(t*11)>0?0xff1537:0x166cff)
       cop.glow.material.opacity=pat.stun>0?.11:.68
       cop.halo.material.color.copy(cop.glow.material.color).multiplyScalar(2.8)
       cop.halo.material.opacity=pat.stun>0?.11:motionOff.matches?.43:.91
       cop.halo.position.set(motionOff.matches?0:Math.sin(t*11)>0?-.32:.32,1.56,.086)
       cop.root.rotation.z=!motionOff.matches&&pat.stun>4.82?Math.sin((pat.stun-4.82)*4.6)*.19:0
     }
     beacons.update(cops,driver.root.position,t,motionOff.matches)
    }
   }
   if(drag||p?.room){
    const others=h.line.filter(a=>a!==c)
    for(const [i,a] of others.entries()){
     const o=opponents[i]??=setVehicle(a.motor.model,a.character,true)
     const dist=Math.hypot(m.x-a.motor.x,m.z-a.motor.z)
     o.root.visible=a.motor.reason!==9&&(drag||!a.motor.ended&&dist>3.6)&&dist<180
     if(o.root.visible)move(o,streetPose(a.motor,age,type),t)
    }
   }
   const anchor=driver.root.position
   const facing=follow(anchor,m,h,t,dt,cut,motion&&!motionOff.matches)
   if(town){
     for(const cop of cops){
       if(!cop.glow.visible)continue
       const v=relative.copy(cop.root.position).sub(anchor)
       const behind=v.dot(facing)
       // A pursuer between the lens and the bumper must not cover the player.
       cop.root.visible=behind>-.6 || Math.abs(v.x*facing.z-v.z*facing.x)>2.8
     }
   }
   effects(m,t,camera,cut,motion&&!motionOff.matches,settings.blur!==false,drag,town)
   lastZ=m.z
  }
  sky.position.copy(camera.position)
  camera.updateProjectionMatrix()
  const focus=driver.root.position
  illuminate(focus,motionOff.matches?0:t,cover)
  vehicles.length=0
  vehicles.push(driver.root)
  if(rival)vehicles.push(rival.root)
  for(const o of opponents)vehicles.push(o.root)
  for(const o of cops)vehicles.push(o.root)
  if(ghost)vehicles.push(ghost.root)
  if(view.street){
    view.street({camera,scene,sun,road,vehicles,focus,car:m||{v:0},look,dt,cut,reduced:motionOff.matches||(!motion&&!showroom),showroom,paused:!!p?.ended})
  }else{
    road.reflect(camera,focus,null,false,false)
    renderer.render(scene,camera)
  }
  rear?.draw(m,t,cut)
 }
 return {type,draw,dispose(){
  rear?.dispose()
  sun.shadow.dispose()
  dispose(scene);for(const m of labels){m.map?.dispose();m.dispose()}
  points.dispose()
 }}
}
