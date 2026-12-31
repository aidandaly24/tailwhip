import {streetId,keyOf,pursuitId,highwayId} from './party-rules.js'
// Only fixed numeric fields cross the room boundary. Never accept a remote
// route, object key, label, vehicle identity or arbitrary mesh identifier.
const fields = ['x','z','yaw','v','steer','gear','rpm','points','bank','near','hits','perfect','top','heat','hidden','pinned','travel','wins','ended','qualified','reason','msg','hold','boost','nos','hit','multi','best','finish','spent','brake','active','chain']
const patrolFields=['x','z','yaw','stun']
const pack=(obj,keys)=>keys.map(k=>Math.round((obj[k]||0)*1000))
const unpack=(data,keys,obj={})=>{for(let i=0;i<keys.length;i++) obj[keys[i]]=data[i]/1000; return obj}
export function streetPacket(p){
 const h=p.street
 // Optional extensions leave the original seat vectors compatible with
 // races already in flight during deployment.
 const extra=p.id===pursuitId?{slips:h.line.map(c=>Math.round(c.motor.slip*1000))}:
   p.id===highwayId?{ramp:1}:{}
 return {street:p.id,...extra,meta:[...pack(h,['clock','count','reset']),h.round,h.winner,Math.round(p.time*1000),+p.ended],
  rows:h.line.map(c=>[keyOf(c),pack(c.motor,fields),c.motor.patrol.map(r=>pack(r,patrolFields))])}
}
const vector=(values,length,max)=>Array.isArray(values)&&values.length===length&&values.every(n=>Number.isInteger(n)&&Math.abs(n)<=max)
export function validStreet(world){
 if(!world)return
 const {street,meta,rows}=world
 if(!streetId(street)||!vector(meta,7,300000)||meta[0]<0||meta[1]<0||meta[1]>3500||meta[2]<0||meta[2]>2000||meta[3]<1||meta[3]>3||meta[4]<-1||meta[4]>7||meta[5]<0||![0,1].includes(meta[6])||!Array.isArray(rows)||!rows.length||rows.length>8)return
 const extra={}
 if(world.slips!==undefined){
   if(street!==pursuitId||!vector(world.slips,rows.length,500))return
   extra.slips=world.slips
 }
 if(world.ramp!==undefined){
   if(street!==highwayId||world.ramp!==1)return
   extra.ramp=1
 }
 const seen=new Set()
 for(const row of rows){
  if(!Array.isArray(row)||row.length!==3)return
  const [id,data,cops]=row
  if(!Number.isInteger(id)||id<0||id>7||seen.has(id)||!vector(data,fields.length,2e9)||!Array.isArray(cops)||cops.length>5||!cops.every(r=>vector(r,4,230000)))return
  const m=unpack(data,fields)
  if(Math.abs(m.x)>222||Math.abs(m.z)>15000||Math.abs(m.v)>99||!Number.isInteger(m.gear)||m.gear<1||m.gear>6||
    m.heat<1||m.heat>5||m.multi<1||m.multi>6||m.reason<0||m.reason>9||m.msg<0||m.msg>19||m.ended<0||m.ended>300||m.bank<0||m.bank>m.points||m.travel<0||m.travel>20000)return
  if(![m.active,m.brake,m.nos,m.qualified].every(n=>n===0||n===1)||
     ![m.heat,m.multi,m.reason,m.msg,m.near,m.hits,m.perfect,m.wins,m.spent].every(Number.isInteger)||
     m.wins<0||m.wins>2||m.top<0||m.top>99||m.best<0||m.best>23||m.finish<0||m.finish>23||
     m.near<0||m.hits<0||m.perfect<0||m.chain<0||m.chain>4.25||m.spent<0||m.spent>1023||
     (meta[6]&&!m.ended)||(m.qualified&&!m.ended))return
  seen.add(id)
 }
 return {street,meta,rows,...extra}
}
export function receiveStreet(p,world,seen){
 const h=p.street
 if(p.id!==world.street||!validStreet(world)||world.rows.length!==h.line.length||world.meta[5]/1000<p.time)return
 const seats=new Map(h.line.map(c=>[keyOf(c),c]))
 if(!world.rows.every(([id])=>seats.has(id)))return
 const [clock,count,reset,round,winner,time,end]=world.meta
 p.time=time/1000;p.seen=seen
 Object.assign(h,{clock:clock/1000,count:count/1000,reset:reset/1000,round,winner})
 if(p.id===highwayId)h.legacyTraffic=!world.ramp
 for(const [index,[id,data,cops]] of world.rows.entries()){
  const c=seats.get(id)
  const previousPin=c.motor.pinned
  const m=unpack(data,fields,c.motor)
  if(m.pinned!==previousPin)m.blocked=m.pinned>previousPin
  m.slip=(world.slips?.[index]||0)/1000
  c.done=m.ended;c.v=Math.max(0,m.v*.44)
  m.patrol=cops.map(data=>unpack(data,patrolFields))
 }
 p.ended=!!end
}
