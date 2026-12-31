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
export const notices=['','Perfect start','Wheelspin','Slow launch','Perfect shift','Early shift','Late shift','Nitro','Close pass','Against traffic','Patrol down','Roadblock cleared','Spikes','Gate clear','In sight','Lost them','Boost ready','Heat up','Turn back','Bridge clear']
export const endings=['','Escaped','Busted','Contact','Finish','Time up','Set won','Set lost','Rex wins','Disconnected']
const flash=(m,id,life=.95)=>{m.msg=id;m.hold=life}
const clampModel=n=>Number.isInteger(n)&&n>=0&&n<fleet.length?n:0
const spawn = (h,c,i,model)=>{
 const drag=h.kind==='drag', express=h.kind==='highway'
 const x=drag?(i-(h.line.length-1)/2)*4.7:express?laneX(2):h.kind==='duel'?-2.6:0
 return {model:clampModel(model),x,z:drag||express?0:-2*district,yaw:0,v:0,steer:0,lateral:0,gear:1,rpm:.13,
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
   c.motor.z=-district
   c.motor.patrol.push({x:2,z:-district-17,v:2,yaw:0,cool:0,stun:0})
   // Later chapters intercept from side streets as well as behind the player.
   if(target>=2)c.motor.patrol.push({x:-district+29,z:0,v:11,yaw:Math.PI/2,cool:0,stun:0})
   if(target===3)c.motor.patrol.push({x:district,z:district,v:16,yaw:Math.PI,cool:0,stun:0})
  }
 }
 return h
}
// Traffic is a deterministic function of road position and race time. Rendering
// and contact tests can enumerate different windows without a shared object pool.
export function traffic(h,z,visit,behind=30,ahead=225){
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
 const drift=k.drift&&m.v>10
 const speedCap=car.max*.64
 m.v=clamp(m.v+(k.brake?-34:k.gas?car.launch*(1-.74*Math.abs(m.v)/speedCap):-Math.sign(m.v)*Math.min(8,Math.abs(m.v)/dt))*dt,-11,speedCap)
 const command=k.steer
 m.steer+=(command-m.steer)*Math.min(1,dt*12)
 const rate=(drift?2.75:1.86)*car.turn*Math.min(1,.28+Math.abs(m.v)/10)
 m.yaw=angleDiff(m.yaw+rate*m.steer*dt*(m.v<0?-1:1))
 // Slight magnetic straightening makes cardinal avenues easy to hold on a touch screen.
 const axis=Math.round(m.yaw/(Math.PI/2))*(Math.PI/2),diff=angleDiff(axis-m.yaw)
 if(!command&&Math.abs(diff)<.39)m.yaw+=diff*dt*7
 const force=moveCity(m,dt)
 if(force>0){
  if(force>8&&!m.hit){m.cleanRun=0;m.hit=.45;m.v*=.59}
  // Release a nose buried in a barrier even when auto-accelerating.
  if(force>Math.abs(m.v)*.45){
   const facing=Math.abs(Math.sin(m.yaw))>.707
   const isEnd=Math.max(Math.abs(m.x),Math.abs(m.z))>cityEdge-1
   const parallelX=isEnd?Math.abs(m.z)>Math.abs(m.x):Math.abs(m.z-cross(m.z))<Math.abs(m.x-cross(m.x))
   const dir=parallelX?Math.sin(m.yaw):Math.cos(m.yaw)
   const aim=parallelX?(dir<0?-Math.PI/2:Math.PI/2):(dir<0?Math.PI:0)
   m.yaw=angleDiff(m.yaw+clamp(angleDiff(aim-m.yaw),-3.5*dt,3.5*dt))
   if(facing!==parallelX)m.v*=1-dt*2
  }
 }
 m.gear=gears.findIndex(s=>s>m.v*1.5&&s>0)
 m.rpm=Math.abs(m.v)*1.5/gears[m.gear]
}
function patrol(h,m,dt){
 const threshold=escapeDistance(h)
 const heat=clamp(Math.max(1,h.target)+Math.floor((m.travel+m.hits*75)/630),1,5)
 if(heat!==m.heat){m.heat=heat;flash(m,17)}
 if(m.patrol.length<heat&&m.hidden===0){
  const x=cross(m.x),z=cross(m.z), side=m.patrol.length%2===1?1:-1
  const dx=Math.abs(x+side*district)>district*2?-side:side
  m.patrol.push({x:x+dx*district,z,v:22,yaw:-dx*Math.PI/2,cool:0,stun:0})
 }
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
 for(const [i,r] of m.patrol.entries()){
  r.cool=Math.max(0,r.cool-dt)
  if(r.stun>0){r.stun-=dt;r.yaw+=dt*3;r.v*=1-dt*3;continue}
  let d=distance(r,m)
  const sees=visible(r,m)
  let tx=m.x+Math.sin(m.yaw)*m.v*.19,tz=m.z+Math.cos(m.yaw)*m.v*.19
  // The lead unit searches after sight is lost. Backup waits at its last intersection.
  if(!sees&&i>0&&m.hidden>2){r.v*=1-dt*3;continue}
  if(!sees){
   // Pursue around one block at a time. Never teleport into the driver's sightline.
   const x=cross(r.x),z=cross(r.z),dx=cross(m.x)-x,dz=cross(m.z)-z
   const atX=Math.abs(x-r.x)<8,atZ=Math.abs(z-r.z)<8
   if(!atZ||atX&&Math.abs(dz)>Math.abs(dx)){tx=x;tz=z+Math.sign(dz||m.z-r.z)*district}
   else {tz=z;tx=x+Math.sign(dx||m.x-r.x)*district}
  }
  const turn=angleDiff(Math.atan2(tx-r.x,tz-r.z)-r.yaw)
  r.yaw=angleDiff(r.yaw+clamp(turn,-dt*2.7,dt*2.7))
  const speed=Math.min(24+2.15*heat+i*.6,13+Math.max(0,m.v)+d*.46)*(Math.abs(turn)>1.2?.47:1)
  r.v+=clamp(speed-r.v,-dt*25,dt*13)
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
  if(d<7.8&&Math.abs(m.v)<6)blocked=true
  if(sees&&d<48+heat*1.4)spotted=true
 }
 if(!spotted&&m.travel>=threshold){
  if(!m.hidden)flash(m,15)
  m.hidden+=dt
 }else{
  if(m.hidden>.7)flash(m,14)
  m.hidden=0
 }
 m.pinned=clamp(m.pinned+(blocked?1:-1.85)*dt,0,3)
 m.points+=dt*Math.max(0,m.v)*.54*m.heat*m.multi
 return threshold
}
export const escapeDistance=h=>[360,180,410,645][h.target]??360
function city(h,c,k,dt){
 const m=c.motor,ox=m.x,oz=m.z
 streetDrive(m,k,dt)
 m.travel+=Math.hypot(m.x-ox,m.z-oz)
 if(h.kind==='pursuit'){
  patrol(h,m,dt)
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
 const g=h.kind==='pursuit'?routes[0][(m.autoGate||0)%routes[0].length]:h.route[m.checkpoint]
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
