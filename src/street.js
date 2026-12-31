// Independent fixed-step events. Never modify a circuit distance, grid, or lap here.
import { pursuitId, highwayId, dragId, keyOf } from './party-rules.js'
export const fleet = [
  { name:'Viper GT', body:'Twin-turbo V10', note:'Top speed', max:89, launch:13.9, turn:1.08, color:'#fa4225' },
  { name:'Phantom', body:'Straight six', note:'Tight turns', max:82, launch:14.9, turn:1.3, color:'#8a68ff' },
  { name:'Riptide', body:'Open-top V8', note:'Quick launch', max:78, launch:16.3, turn:1.14, color:'#09dfc4' },
]
export const pavement = ['Neon Quay','Coast Express','Terminal 09']
export const streetGame = event => event.discipline==='drag'?dragId:event.discipline==='highway'?highwayId:pursuitId
export const district = 104, roadWidth = 13, cityEdge = district*2+roadWidth
export const gears = [0,21,34,47,61,76,98], finishLine=520
export const green = r => r>=0.76 && r<=0.93
export const laneX = lane => (lane-1.5)*4.3
export const cross = n => Math.round(n/district)*district
export const clamp = (n,a,b)=>Math.max(a,Math.min(b,n))
export const angleDiff = a => Math.atan2(Math.sin(a),Math.cos(a))
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const hash=n=>{n=Math.imul(n^(n>>>16),0x45d9f3b);n=Math.imul(n^(n>>>16),0x45d9f3b);return ((n^(n>>>16))>>>0)/4294967296}
export const routes = [
 [[0,-1],[1,-1],[1,0],[2,0],[2,2],[0,2],[0,1],[-2,1],[-2,0],[0,0]],
 [[0,0],[-1,0],[-1,1],[-2,1],[-2,2],[1,2],[1,0],[2,0],[2,-2],[0,-2]],
 [[0,-1],[-1,-1],[-1,1],[1,1],[1,0],[2,0],[2,-2],[0,-2]],
].map(list=>list.map(([x,z])=>({x:x*district,z:z*district})))
export function gate(h,i){
 const g=h.route[i]
 if(!g)return null
 const prev=h.route[i-1]||{x:0,z:-2*district}
 const next=h.route[i+1]
 const yaw=Math.atan2(g.x-prev.x,g.z-prev.z)
 return {...g,yaw,turn:next?Math.sign(Math.round(angleDiff(Math.atan2(next.x-g.x,next.z-g.z)-yaw)*2/Math.PI)):0}
}
export function rivalPose(h,t){
 const path=[{x:0,z:-2*district},...h.route]
 let left=clamp(t/h.limit,0,1)*h.length
 for(let i=1;i<path.length;i++){
  const a=path[i-1], b=path[i], len=distance(a,b)
  if(left<=len||i===path.length-1){
   const yaw=Math.atan2(b.x-a.x,b.z-a.z)
   return {x:a.x+Math.sin(yaw)*left+2.6*Math.cos(yaw), z:a.z+Math.cos(yaw)*left-2.6*Math.sin(yaw),yaw}
  }
  left-=len
 }
}
export const notices=['','Perfect start','Wheelspin','Slow launch','Perfect shift','Early shift','Late shift','Nitro','Close pass','Against traffic','Patrol down','Roadblock cleared','Spikes','Gate clear','In sight','Out of sight','Boost ready','Heat up','Turn back','Bridge clear']
export const endings=['','Escaped','Busted','Contact','Finish','Time up','Set won','Set lost','Rex wins','Disconnected']
const flash=(m,id,life=.95)=>{m.msg=id;m.hold=life}
const clampModel=n=>Number.isInteger(n)&&n>=0&&n<fleet.length?n:0
const spawn = (h,c,i,model)=>{
 const drag=h.kind==='drag', express=h.kind==='highway'
 const x=drag?(i-(h.line.length-1)/2)*4.7:express?laneX(2):h.kind==='duel'?-2.6:0
 return {model:clampModel(model),x,z:drag||express?0:-2*district,yaw:0,v:0,steer:0,slip:0,lateral:0,gear:1,rpm:.13,
  gearTime:0,points:0,bank:0,near:0,hits:0,cleanRun:1,perfect:0,margin:0,top:0,heat:1,hidden:0,pinned:0,
  travel:0,checkpoint:0,wins:0,ended:0,qualified:0,reason:0,msg:0,hold:0,boost:0,nos:1,hit:0,multi:1,chain:0,
  shift:false,nitro:false,started:false,brake:false,launch:0,best:0,finish:0,patrol:[],spent:0,
  trail:new Set(),trace:[],lastSample:-1,id:keyOf(c)}
}
export function startStreet(p, options={}){
 const event=options.event, kind=event?.discipline|| (p.id===pursuitId?'pursuit':p.id===highwayId?'highway':'drag')
 const route=routes[kind==='duel'?2:event?.target===2?1:0], target=event?.target||0
 const line=p.room?p.ordered.filter(c=>!c.bot):[p.target]
 if(!p.room&&kind==='drag')line.push(p.cars[1])
 const stage=options.stage??-1
 const h=p.street={kind,event,target,stage,line,round:1,count:kind==='drag'?3:2.2,clock:0,reset:0,winner:-1,
  route,length:route.reduce((sum,g,i)=>sum+distance(g,route[i-1]||{x:0,z:-2*district}),0),
  limit:kind==='duel'?52:kind==='sprint'?(target===2?60:83):p.room?150:target?180:kind==='pursuit'?240:0,
  seed:p.room?(Math.floor(p.room.epoch/1000)%100000):options.seed??(event?(kind==='highway'?(target===650?10:19):73+target):Math.floor(Math.random()*100000))}
 if(!p.room&&event)p.target.character=event.cast[0]
 if(!p.room&&kind==='drag')line[1].character=event?.cast[1]??([10,12,13,14,15][stage]??13)
 for(const [i,c] of line.entries()){
  c.done=0
  c.motor=spawn(h,c,i,p.room?c.body:i?(stage===4?2:(stage+2)%3):options.model)
  if(kind==='pursuit'){
   c.motor.heat=Math.max(1,target)
   c.motor.z=-district
   c.motor.patrol.push({x:1.85,z:-district-14,v:1,yaw:0,cool:0,stun:0})
   // Later chapters intercept from side streets as well as behind the player.
   if(target>=2)c.motor.patrol.push({x:-district+29,z:0,v:11,yaw:Math.PI/2,cool:0,stun:0})
   if(target===3)c.motor.patrol.push({x:district,z:district,v:16,yaw:Math.PI,cool:0,stun:0})
  }
 }
 return h
}
// The two Story challenges have authored traffic and a fixed finish.
// Endless runs tighten spacing on the road itself. Never rescale the cars
// already around the driver when the HUD passes a distance marker.
const bands=[0,500,1200,2100,3500,5500,8500]
const spacing=[100,85,72,61,52,45,39]
export const highwayLevels=bands.length
export function highwayLevel(metres){
 let level=1
 while(level<bands.length&&metres>=bands[level])level++
 return level
}
// Generate a small window of a staggered two-lane stream in each direction.
// Offset the stations for the different closing speeds at highway pace.
// A pair always uses both lanes, but never places two vehicles abreast.
// The last band repeats indefinitely. Its IDs never wrap back to the start.
const streams=[-26,18,0].map((v,s)=>{
 const list=[]
 let first=0
 for(const [i,z] of bands.entries()){
   const interval=spacing[i]*(s===2?2.33:s===0?1.13:1)
   const start=z*(1-v/81)
   const count=i===bands.length-1?Infinity:Math.round((bands[i+1]-z)/interval)
   const step=Number.isFinite(count)?(bands[i+1]-z)*(1-v/81)/count:interval*(1-v/81)
   list.push({start,step,first,count})
   first+=count
 }
 return {v,list}
})
function endlessTraffic(h,z,visit,behind,ahead){
 const t=h.clock, wave=3.6*Math.sin(t*.86), change=3.096*Math.cos(t*.86)
 for(let s=0;s<streams.length;s++){
  const {v,list}=streams[s], offset=v*t, lo=z-behind-offset,hi=z+ahead-offset
  for(let j=0;j<list.length;j++){
   const {start,step,first,count}=list[j]
   if(start>hi+4)break
   if(start+step*count<lo-4)continue
   const stop=Math.min(count,Math.floor((hi+4-start)/step)+1)
   for(let n=Math.max(0,Math.floor((lo-4-start)/step));n<stop;n++){
     const row=n+first, id=row*3+s, key=Math.imul(id,7919)+h.seed
     const side=(hash(Math.imul(row>>1,919)+s*523+h.seed)>.5?1:0)^(row&1)
     const passing=s!==2&&side&&row!==0
     const pos=start+(n+.71+.15*hash(key))*step+offset+(passing?wave:0)
     if(pos<lo+offset||pos>hi+offset)continue
     const truck=s!==2&&hash(key+137)<.09+j*.039
     // Modest lane variation prevents an endless straight run straddling
     // the paint. The shoulder always leaves the outer lane centre clear.
     const x=s===2?(side?-9.31:9.31):laneX(s*2+side)+(hash(key+321)-.5)*(.57+j*.081)
     visit(id,x,pos,v+(passing?change:0),truck,Math.floor(hash(key+61)*5))
   }
  }
 }
}
// Traffic is a deterministic function of road position and race time. Rendering
// and contact tests can enumerate different windows without a shared object pool.
export function traffic(h,z,visit,behind=30,ahead=225){
 if(!h.target&&!h.legacyTraffic)return endlessTraffic(h,z,visit,behind,ahead)
 for(let lane=0;lane<5;lane++){
  const speed=[-26,-19,18,26,0][lane],gap=[140,117,121,136,284][lane]
  const offset=[190,124,72,106,220][lane]+h.clock*speed
  const first=Math.floor((z-behind-offset)/gap)
  for(let n=first;n<=first+Math.ceil((behind+ahead)/gap)+1;n++){
   if(n<0)continue
   const id=5*n+lane, f=hash(id+h.seed), truck=f>.77&&lane!==4
   const pos=n*gap+offset+gap*.28*f
   if(pos<z-behind||pos>z+ahead)continue
   const x=lane===4?(f<.5?-9.35:9.35):laneX(lane)
   visit(id,x,pos,speed,truck,Math.floor(f*7)%5)
  }
 }
}
function stop(c,h,reason,qualified=false){
 const m=c.motor
 if(m.ended)return
 m.ended=c.done=Math.max(.001,h.clock)
 m.qualified=+qualified
 m.reason=reason
 m.bank=reason===2||reason===9||h.kind==='pursuit'&&!qualified?0:Math.floor(m.points)
}
function award(m,points,id){
 m.chain=4.25
 m.multi=Math.min(6,m.multi+1)
 m.points+=points*m.multi
 flash(m,id)
}
function highway(h,c,k,dt){
 const m=c.motor, car=fleet[m.model]
 m.v=clamp(m.v+(k.brake?-34:k.gas?car.launch*(1-.78*m.v/car.max):-8)*dt,0,car.max)
 m.steer+=(k.steer-m.steer)*Math.min(1,dt*14)
 m.lateral+=(m.steer*Math.min(13.6,m.v*.44)*car.turn -m.lateral)*Math.min(1,14*dt)
 m.x=clamp(m.x+m.lateral*dt,-8.95,8.95)
 m.yaw=Math.atan2(m.lateral,Math.max(24,m.v))*.65
 m.z+=m.v*dt
 m.travel=m.z
 m.brake=!!k.brake
 m.gear=gears.findIndex(s=>s>m.v)
 m.rpm=m.v/gears[m.gear]
 if(m.z-m.lastSample>=5){
  m.lastSample=m.z
  if(m.trace.length<6000)m.trace.push([Math.round(h.clock*100),Math.round(m.x*100),Math.round(m.z*10)])
 }

 traffic(h,m.z,(id,x,z,speed,truck)=>{
  const d=Math.abs(x-m.x),gap=Math.abs(z-m.z)
  // Symmetric test at 120 Hz. Max relative displacement is below a metre.
  if(gap<(truck?6.35:4.12)&&d<(truck?2.17:1.93)){m.hit=1;stop(c,h,3);return}
  if(!m.ended&&gap<1.1&&d<3.43&&m.v>18&&m.v>speed+3&&!m.trail.has(id)){
   m.near++
   award(m,speed<0?140:70,speed<0?9:8)
   m.trail.add(id)
  }

 },15,15)
 if(m.trail.size>60)m.trail.delete(m.trail.values().next().value)
 if(m.ended)return
 m.points+=m.v*dt*(.3+m.v/160)*m.multi*(m.x<0?2:1)
 if(h.target&&m.z>=h.target)stop(c,h,4,true)
}
export function bestGhost(trace,t){
 if(!trace?.length||t*100>trace.at(-1)[0]||t*100<trace[0][0])return
 let a=0,b=trace.length-1
 while(b-a>1){const i=(a+b)>>1;if(trace[i][0]<t*100)a=i;else b=i}
 const u=trace[a],v=trace[b],f=(t*100-u[0])/Math.max(1,v[0]-u[0])
 return {x:(u[1]+(v[1]-u[1])*f)/100,z:(u[2]+(v[2]-u[2])*f)/10,yaw:Math.atan2((v[1]-u[1])*.1,v[2]-u[2])*.65}
}

// Inner-city routes share a street grid. All sizes below are in metres.
export const barricades = [
 [0, -46, 0, 1, 1], [58,104,1,1,2],[-104,162,0,-1,2],
 [104,-155,0,-1,3],[-63,-104,1,1,3],[-208,-47,0,1,4],
 [152,0,1,-1,4],[208,156,0,1,5],[52,208,1,-1,5],[-154,0,1,-1,5]
].map(([x,z,axis,side,heat],i)=>({x:x+(axis?0:side*4),z:z+(axis?side*4:0),axis,heat,spike:i%3===2,i}))
export const cityClear = (x,z) => Math.max(Math.abs(x),Math.abs(z))<=cityEdge &&
 Math.min(Math.abs(x-cross(x)),Math.abs(z-cross(z)))<=roadWidth
function visible(a,b){
 const d=distance(a,b)
 if(d>79)return false
 for(let t=7;t<d;t+=7)if(!cityClear(a.x+(b.x-a.x)*t/d,a.z+(b.z-a.z)*t/d))return false
 return true
}
function moveCity(m,dt){
 const dx=Math.sin(m.yaw)*m.v*dt,dz=Math.cos(m.yaw)*m.v*dt
 let force=0
 if(cityClear(m.x+dx,m.z))m.x+=dx
 else force=Math.abs(dx)
 if(cityClear(m.x,m.z+dz))m.z+=dz
 else force=Math.max(force,Math.abs(dz))
 return force/dt
}
function streetDrive(m,k,dt){
 const car=fleet[m.model]
 m.brake=!!k.brake
 const speedCap=car.max*.64
 const speed=Math.abs(m.v), command=clamp(k.steer||0,-1,1)
 const drift=k.drift&&m.v>9, counter=command*m.slip<-.025
 // yaw is the path of travel. Slip is the angle between the nose and the
 // velocity vector. Releasing or countersteering catches the rear first.
 const weight=clamp((m.v-9)/16,0,1)
 const steerRate=counter?24:command?16:23
 m.steer+=(command-m.steer)*(1-Math.exp(-dt*steerRate))
 const slideRequest=drift&&!counter?m.steer*weight*(.30+.19*weight):0
 m.slip+=(slideRequest-m.slip)*(1-Math.exp(-dt*(counter?19:drift&&command?10:13)))
 if(Math.abs(m.slip)<.0003)m.slip=0
 const slide=Math.abs(m.slip)/.49
 const throttle=k.brake?-34:k.gas?car.launch*(1-.74*speed/speedCap):-Math.sign(m.v)*Math.min(8,speed/dt)
 m.v=clamp(m.v+(throttle-slide*speed*.31)*dt,-11,speedCap)
 const grip=(2.03-.61*clamp(speed/speedCap,0,1))*car.turn
 const turn=grip*m.steer + m.slip*3.1
 const agility=Math.min(1,speed/6)
 m.yaw=angleDiff(m.yaw+turn*agility*dt*(m.v<0?-1:1))
 // Catch a near-square exit without snapping the car to the road.
 const axis=Math.round(m.yaw/(Math.PI/2))*(Math.PI/2),diff=angleDiff(axis-m.yaw)
 if(!command&&Math.abs(diff)<.54&&speed>1)m.yaw=angleDiff(m.yaw+diff*(1-Math.exp(-dt*9)))
 const force=moveCity(m,dt)
 if(force>0){
  m.slip*=Math.exp(-dt*19)
  if(force>8&&!m.hit){m.cleanRun=0;m.hit=.45;m.v*=.59}
  // Release a nose buried in a barrier even when auto-accelerating.
  if(force>Math.abs(m.v)*.45){
   const facing=Math.abs(Math.sin(m.yaw))>.707
   const isEnd=Math.max(Math.abs(m.x),Math.abs(m.z))>cityEdge-1
   const parallelX=isEnd?Math.abs(m.z)>Math.abs(m.x):Math.abs(m.z-cross(m.z))<Math.abs(m.x-cross(m.x))
   const dir=parallelX?Math.sin(m.yaw):Math.cos(m.yaw)
   const aim=parallelX?(dir<0?-Math.PI/2:Math.PI/2):(dir<0?Math.PI:0)
   m.yaw=angleDiff(m.yaw+clamp(angleDiff(aim-m.yaw),-4.7*dt,4.7*dt))
   if(facing!==parallelX)m.v*=1-dt*2
  }
 }
 m.gear=gears.findIndex(s=>s>m.v*1.5&&s>0)
 m.rpm=Math.abs(m.v)*1.5/gears[m.gear]
}
// One definition of a live sighting for the pursuit clock, radar and audio.
export function spots(m,r){
 return r.stun<=0 && distance(m,r)<51+1.6*m.heat && visible(m,r)
}
export function radar(m){
 let closest=null,metres=Infinity,seen=false,units=0
 for(const r of m.patrol){
   if(r.stun>0)continue
   units++
   const d=distance(r,m),tracked=spots(m,r)
   if((tracked&&!seen)||(tracked===seen&&d<metres)){closest=r;metres=d;seen=tracked}
 }
 if(!closest)return {units,seen,metres,bearing:0}
 return {units,metres,seen,bearing:angleDiff(Math.atan2(closest.x-m.x,closest.z-m.z)-m.yaw)}
}
// Back-up comes in from a cross street, outside detection range. Aim
// for the next intersection rather than spawning on the player's bumper.
function dispatch(m){
 const sx=Math.sin(m.yaw),sz=Math.cos(m.yaw),across=Math.abs(sx)>.707
 const side=m.patrol.length%2?1:-1
 const next=n=>clamp(cross(n),-district*2,district*2)
 const x=next(m.x+sx*65),z=next(m.z+sz*65)
 for(const sign of [side,-side]){
   const unit={x:x+(across?0:sign*district),z:z+(across?sign*district:0),
     yaw:across?(sign>0?Math.PI:0):-sign*Math.PI/2,v:25,cool:0,stun:0}
   if(cityClear(unit.x,unit.z)&&distance(m,unit)>79&&m.patrol.every(o=>distance(o,unit)>13)){
     m.patrol.push(unit)
     return
   }
 }
}
function patrol(h,m,dt,pace){
 const threshold=escapeDistance(h)
 const pressure=m.travel+m.hits*67
 const heat=m.hidden?m.heat:h.target?Math.min(5,h.target+Math.floor(pressure/440)):
   pressure<190?1:pressure<430?2:pressure<740?3:pressure<1100?4:5
 if(heat!==m.heat){m.heat=heat;flash(m,17)}
 if(m.patrol.length<heat&&!m.hidden)dispatch(m)
 for(const b of barricades){
  if(b.heat>heat||m.spent&(1<<b.i))continue
  const dx=Math.abs(m.x-b.x),dz=Math.abs(m.z-b.z)
  if((b.axis?dz:dx)<7&&(b.axis?dx:dz)<2.9){
   m.spent|=1<<b.i
   m.hit=.38
   m.v*=b.spike?.3:.8
   if(b.spike){flash(m,12);m.chain=0}
   else{m.hits++;award(m,145,11)}
  }
 }
 let spotted=false,blocked=false
 for(const r of m.patrol){
  r.cool=Math.max(0,r.cool-dt)
  if(r.stun>0){r.stun=Math.max(0,r.stun-dt);r.yaw+=dt*3;r.v*=1-dt*3;continue}
  let d=distance(r,m)
  // A stopped target can be pinned bumper-to-bumper. A minimum chase
  // speed here would carry the cruiser straight through a stationary car.
  if(d<4.25&&pace<5){
   r.v=0
   blocked=spotted=true
   continue
  }
  const sees=visible(r,m)
  let tx=m.x+Math.sin(m.yaw)*m.v*.07,tz=m.z+Math.cos(m.yaw)*m.v*.07
  // After a blind turn patrols check the last sighting instead of
  // steering through the corner towards an invisible player.
  if(sees){
   r.lastX=tx;r.lastZ=tz
  }else if(m.hidden>.7&&r.lastX!==undefined){
   tx=r.lastX;tz=r.lastZ
   if(Math.hypot(tx-r.x,tz-r.z)<10){r.v*=Math.exp(-dt*4);continue}
  }else{
   const x=cross(r.x),z=cross(r.z),dx=cross(m.x)-x,dz=cross(m.z)-z
   const atX=Math.abs(x-r.x)<10,atZ=Math.abs(z-r.z)<10
   if(!atZ||atX&&Math.abs(dz)>Math.abs(dx)){tx=x;tz=z+Math.sign(dz||m.z-r.z)*district}
   else {tz=z;tx=x+Math.sign(dx||m.x-r.x)*district}
  }
  const turn=angleDiff(Math.atan2(tx-r.x,tz-r.z)-r.yaw)
  const tailGap=Math.cos(m.yaw)*(m.z-r.z)+Math.sin(m.yaw)*(m.x-r.x)
  // A cruiser already committed behind a sliding car runs wide. It has
  // to straighten out before another drift can fool it at the next block.
  if(r.committed>0)r.committed-=dt
  else if(Math.abs(m.slip)>.25&&sees&&d<23&&r.v>18&&tailGap>3&&!r.late){
   r.committed=.8
   r.late=true
  }else if(Math.abs(m.slip)<.01)r.late=false
  const lock=dt*(r.committed>0?.35:clamp(29/Math.max(1,r.v)+.033*heat,.8,2.45))
  r.yaw=angleDiff(r.yaw+clamp(turn,-lock,lock))
  const chasing=sees&&tailGap>1&&Math.abs(turn)<.85
  const top=(h.target?26:30)+1.85*heat
  const close=chasing?Math.max(9,m.v+(d-13)*.57+heat*.57):top
  const speed=Math.min(top,close,pace<5?Math.max(0,d-3.9)*2.7:top)*(Math.abs(turn)>1.2?.39:Math.abs(turn)>.65?.71:1)
  r.v+=clamp(speed-r.v,-dt*14,dt*(11.1+heat*.48))
  if(moveCity(r,dt)>0)r.v*=.93
  d=distance(r,m)
  if(d>10)r.passed=false
  if(d<4.15&&!r.cool){
    const closing=Math.cos(m.yaw)*(r.z-m.z)+Math.sin(m.yaw)*(r.x-m.x)
    if(m.v>16&&closing>-.9){
      r.stun=5.5;r.cool=6;m.hits++;award(m,190,10)
      m.v*=.84
      continue
    }
    r.cool=.95
    r.v*=.17
    m.v*=.57
    m.hit=.35
  }else if(d<6.7&&!r.cool&&!r.passed&&m.v>15){
    r.passed=true;m.near++;award(m,65,8)
  }
  if(d<8.6&&pace<6)blocked=true
  if(spots(m,r))spotted=true
 }
 if(!spotted&&m.travel>=threshold){
  if(!m.hidden)flash(m,15)
  m.hidden+=dt
 }else{
  if(m.hidden>.7)flash(m,14)
  m.hidden=0
 }
 m.blocked=blocked
 m.pinned=clamp(m.pinned+(blocked?1:-1.85)*dt,0,3)
 if(m.v>0)m.points+=dt*pace*.54*m.heat*m.multi
}
export const escapeDistance=h=>[560,180,410,645][h.target]??560
function city(h,c,k,dt){
 const m=c.motor,ox=m.x,oz=m.z
 streetDrive(m,k,dt)
 const moved=Math.hypot(m.x-ox,m.z-oz)
 m.travel+=moved
 if(h.kind==='pursuit'){
  patrol(h,m,dt,moved/dt)
  if(m.pinned>=3)stop(c,h,2)
  if(m.hidden>=5){m.points+=m.heat*320;stop(c,h,1,true)}
 }else{
  const g=h.route[m.checkpoint]
  if(distance(m,g)<16){
   m.checkpoint++
   m.points+=125
   flash(m,13,.65)
   if(m.checkpoint===h.route.length){
    m.margin=Math.max(0,h.limit-h.clock)
    m.points+=m.margin*22
    stop(c,h,4,true)
   }
  }
 }
}
function drag(h,c,k,dt){
 const m=c.motor,car=fleet[m.model]
 if(m.finish)return
 if(h.count>0){
  m.rpm=clamp(m.rpm+(k.gas?1.16:-.82)*dt,.13,1)
  m.shift=k.use
  return
 }
 if(!m.started){
  m.started=true
  m.launch=green(m.rpm)?1:m.rpm>.93?-1:0
  m.v=m.launch===1?7:m.launch<0?1:2.5
  flash(m,m.launch===1?1:m.launch<0?2:3,.64)
 }
 const rpm=m.v/gears[m.gear]
 if(k.use&&!m.shift&&m.gear<6&&rpm>.32){
  m.gear++
  if(green(rpm)){
   m.gearTime=.055;m.perfect++;m.points+=120;m.v+=2.8;flash(m,4,.54)
  }else{
   m.gearTime=rpm>.93?.31:.46;m.v*=rpm>.93?.985:.87
   flash(m,rpm>.93?6:5,.48)
  }
 }
 if(k.drift&&!m.nitro&&m.nos&&m.gear>=2){m.nos=0;m.boost=1.74;flash(m,7,.55)}
 m.nitro=!!k.drift
 m.shift=!!k.use
 m.gearTime=Math.max(0,m.gearTime-dt)
 const lim=gears[m.gear]
 const accel=(car.launch-.95*(m.gear-1))*(.76+.24*Math.min(1,rpm*1.3))
 if(!m.gearTime)m.v=Math.min(lim,car.max+(m.boost>0?7:0),m.v+(accel+(m.boost>0?10:0))*dt)
 m.rpm=m.v/lim
 m.z+=m.v*dt
 m.travel+=m.v*dt
 if(m.z>=finishLine){
  m.finish=h.clock-(m.z-finishLine)/Math.max(1,m.v)
  m.best=m.best?Math.min(m.finish,m.best):m.finish
 }
}
function dragResult(p,dt){
 const h=p.street
 if(h.reset>0){
  h.reset=Math.max(0,h.reset-dt)
  if(h.reset>0)return
  h.round++;h.count=2.5;h.clock=0;h.winner=-1
  for(const [i,c]of h.line.entries()){
   if(c.motor.ended)continue
   const {model,wins,perfect,points,best,top,travel,active}=c.motor
   c.motor={...spawn(h,c,i,model),wins,perfect,points,best,top,travel,active}
  }
  return
 }
 const order=h.line.filter(c=>!c.motor.ended).sort((a,b)=>(a.motor.finish||99)-(b.motor.finish||99)||b.motor.z-a.motor.z)
 if(!order.length)return
  const leader=order[0].motor
 if(!leader.finish){
  if(h.clock<22)return
  for(const c of order)stop(c,h,5)
  return
 }
 if(leader.finish&&h.clock-leader.finish<1.65&&order.some(c=>!c.motor.finish))return
 h.winner=leader.id;leader.wins++;leader.points+=300
 leader.margin=Math.max(0,(order[1]?.motor.finish||h.clock)-leader.finish)
 if(leader.wins===2||h.round===3||order.length===1){
  const winner=[...order].sort((a,b)=>b.motor.wins-a.motor.wins||(a.motor.best||99)-(b.motor.best||99))[0]
  h.winner=winner.motor.id
  for(const c of order)stop(c,h,c===winner?6:7,c===winner)
 }else h.reset=1.85
}
export function motorBot(p,c){
 const h=p.street,m=c.motor
 if(!c.bot&&p.room)return {steer:0,brake:m.v>0}
 if(h.kind==='drag'){
   const stage=c.bot?Math.max(0,h.stage>=0?h.stage:h.event?h.target:1):5
   const target=[.986,.958,.941,.91,.867,.8][stage]
   const launch=stage>4?.815:stage>2?.72:.58
   return {gas:m.rpm<launch,use:!m.gearTime&&m.rpm>=target,drift:stage>=2&&m.gear>=(stage===2?4:3),steer:0}
 }
 if(h.kind==='highway'){
  // Plan a lane change against moving traffic. A vacant lane on the far
  // side of an oncoming truck is not, by itself, a safe route to that lane.
  if(!m.plan||m.plan.until<=h.clock){
   let best=Infinity
   const pack=[]
   traffic(h,m.z,(_,x,z,v,t)=>pack.push({x,d:z-m.z,v,t}),16,188)
   for(const brake of [false,true])for(const x of [3.28,5.32,1.04,7.56,-1.04,-3.28,-5.32,-7.56]){
    let cost=Math.abs(x-m.x)*.045+(x<0?.3:0)+(brake?2:0)
    // Include the time to shed lateral velocity before starting a new turn.
    const rate=13.6*fleet[m.model].turn
    const a=brake?-34:Math.max(0,fleet[m.model].launch*(1-.78*m.v/fleet[m.model].max))
    for(const v of pack){
      for(let j=1;j<=28;j++){
       const t=j*.055
       const y=v.d+(v.v-m.v)*t-a*.5*t*t
       if(Math.abs(y)>(v.t?7.7:5.4))continue
       const pos=m.x+m.lateral*.125
       const f=clamp((t-.121)/Math.max(.30,Math.abs(x-pos)/rate+.13),0,1)
       const gap=Math.abs(v.x-(pos+(x-pos)*f))
       if(gap<(v.t?2.52:2.28)){cost+=90/(t+.05);break}
       if(gap<2.85)cost+=.013
      }
    }
    if(cost<best){best=cost;m.plan={x,brake,until:h.clock+.1}}
   }
  }
  return {steer:clamp((m.plan.x-m.x-m.lateral*.128)*.72,-1,1),gas:true,brake:m.plan.brake&&m.v>15}
 }
 const g=h.kind==='pursuit'?routes[0][(1+(m.autoGate||0))%routes[0].length]:h.route[m.checkpoint]
 if(h.kind==='pursuit'&&distance(m,g)<16)m.autoGate=(m.autoGate||0)+1
 const diff=angleDiff(Math.atan2(g.x-m.x,g.z-m.z)-m.yaw)
 return {steer:clamp(diff*1.7,-1,1),gas:true,drift:Math.abs(diff)>.45,brake:m.v>22&&(distance(m,g)<34||Math.abs(diff)>.45)}
}
export function streetStep(p,dt,input){
 if(!p.primary||p.ended)return
 const h=p.street
 p.time+=dt
 // Preserve the grid for replication. Only retire a seat after the
 // server removes it. Brief input gaps are normal on mobile.
 if(p.room?.members?.length){
   for(const c of h.line){
     const m=c.motor
     if(m.ended||m.id===p.me||p.time-(p.pads.get(m.id)?.at||0)<2.2)continue
     if(!p.room.members.some(member=>member.slot===m.id))stop(c,h,9)
   }
 }
 if(h.reset>0){dragResult(p,dt);return}
 h.count=Math.max(0,h.count-dt)
 if(!h.count)h.clock+=dt
 for(const c of h.line){
  const m=c.motor
  if(m.ended)continue
  m.chain=Math.max(0,m.chain-dt)
  if(!m.chain)m.multi=1
  for(const key of ['hold','hit','boost'])m[key]=Math.max(0,m[key]-dt)
  const k=input(c)
  if(k.gas&&!k.touch||k.steer||k.brake||k.use||k.drift)m.active=true
  if(h.kind==='drag')drag(h,c,k,dt)
  else if(!h.count){
   if(h.kind==='highway')highway(h,c,k,dt)
   else city(h,c,k,dt)
   if(h.limit&&h.clock>=h.limit&&!m.ended)stop(c,h,h.kind==='duel'?8:5,h.kind==='highway'&&!h.target)
  }
  m.top=Math.max(m.top,m.v)
  c.v=Math.max(0,m.v*.44)
 }
 if(h.kind==='drag')dragResult(p,dt)
 p.ended=h.line.every(c=>!!c.motor.ended)
}
// Smooth the view between host updates. The server snapshot always owns
// collisions, results and timers. Cap coasting if the connection stalls.
export function streetPose(car,seconds,kind) {
 if(!seconds||car.ended||car.finish||!car.v)return car
 const age=clamp(seconds,0,.095)
 const city=kind==='pursuit'
 const z=car.z+car.v*age*(city?Math.cos(car.yaw):1)
 const dx=city?car.v*Math.sin(car.yaw):kind==='highway'?Math.tan(car.yaw/.65)*Math.max(24,car.v):0
 const x=city?car.x+dx*age:clamp(car.x+dx*age,-8.95,8.95)
 if(city&&!cityClear(x,z))return car
 return {...car,x:kind==='drag'?car.x:x,z,travel:car.travel+Math.abs(car.v)*age}
}
export function streetRank(h){
 return [...h.line].sort((a,b)=>{
  const m=a.motor,n=b.motor
   if((m.reason===9)!==(n.reason===9))return m.reason===9?1:-1
  if(h.kind==='drag')return n.qualified-m.qualified||n.wins-m.wins||(m.best||99)-(n.best||99)
  return n.bank-m.bank||n.points-m.points||n.travel-m.travel
 })
}
export function streetGain(h,m){
 if(!m.ended||!m.active||m.travel<40||m.reason===9||h.kind==='drag'&&m.gear===1)return 0
 return Math.min(450,Math.floor(m.bank/31)+(m.qualified?45:0)+(h.kind==='drag'?m.wins*14:0))
}
