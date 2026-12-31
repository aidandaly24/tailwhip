import test from 'node:test'
import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import { crew, profile, encodeSave, decodeSave, storyProgress, storyStars, soloGrid, unlocked } from '../src/career.js'
import { saveChoice } from '../src/save-choice.js'
import { chapters, finishChapter, storyGrid, stage } from '../src/story.js'
import { volumes, isStreetRace } from '../src/campaign.js'
import { findPlate, secretLines } from '../src/pit-secret.js'
import { selectCourse, L, gates } from '../src/courses.js'
import { advance, driver, sharedPickups } from '../src/sim.js'
import { powerTick, drawItem, pickup } from '../src/items.js'
import { battleStep } from '../src/battle.js'
import { party, exportParty, adoptParty, sendPad, remotePad, partyKeys } from '../src/party.js'
import { partyEnvelope } from '../server/party.js'
import { fleet, motorBot, streetStep, streetGame, streetGain, traffic, bestGhost, streetPose } from '../src/street.js'
import { validStreet } from '../src/street-wire.js'
import { setPieces, royalPose, royalContact } from '../src/royal-run.js'

const dt = 1 / 120
const field = (count = 8) => Array.from({ length: count }, (_, i) =>
  Object.assign(driver(i), { slot: i, character: i, d: 100 + i * 62, v: 27, bot: i !== 0 }))
const save = (p, character = 0) => encodeSave(p, { character, color: 0 }, [null, null, null])
const drive = (p, input, seconds) => {
  for (let i=0; !p.ended && i<seconds*120; i++) streetStep(p,dt,input)
}
selectCourse(0)

test('Old story saves continue at the docks. Unlocks survive replay, migration and a second device', () => {
  const legacy = profile({tour:5,badges:23})
  assert.equal(storyProgress(legacy),5)
  assert(unlocked(legacy,crew[10]))
  assert(!unlocked(legacy,crew[12]))
  const p = profile()
  assert.equal(chapters.length,25)
  const mock = {done:7,stats:{}}
  assert(!finishChapter(3,mock,{done:9},p).first)
  assert.equal(storyProgress(p),0)
  assert.equal(chapters.filter(isStreetRace).length,10)
  for (const [index,e] of chapters.entries()) {
    assert.equal(isStreetRace(e), index>=5 && index<=14)
    assert.equal(new Set(storyGrid(index)).size,8)
    const prize = crew[volumes[Math.floor(index/5)].prize]
    assert(!unlocked(p,prize))
    const player = {done:7,stats:{[e.stat]:e.count}}
    assert.equal(finishChapter(index,{...player,dnf:true},{done:9},p).first,false)
    const outcome=finishChapter(index,player,{done:9},p)
    assert(outcome.first && outcome.stamp && outcome.earned)
    assert.equal(unlocked(p,prize),index%5===4)
    assert.equal(storyProgress(p),index+1)
    assert(!finishChapter(index,player,{done:9},p).stamp)
    assert.equal(storyStars(decodeSave(save(p)).career), (1 << (index+1))-1)
  }
  assert.equal([27,5,88].reduce(findPlate,0),3)
  assert.equal([27,88,5].reduce(findPlate,0),0)
  assert(!unlocked(p,crew[16]))
  p.zero=true
  p.street={strip:5,drag:8721,pursuit:9952,highway:4076,vmax:318}
  const full=save(p,16)
  assert(full.length<4096)
  const restored=decodeSave(full)
  assert.equal(restored.character,16)
  assert(unlocked(restored.career,crew[16]))
  assert.deepEqual(restored.career.street,p.street)
  assert.equal(saveChoice(save(legacy),full),'account')
  assert.equal(saveChoice(full,save(legacy)),'device')
  assert.equal(saveChoice(full,save({...p,zero:false,street:{...p.street,drag:7900}})),'ask')
  assert.deepEqual(soloGrid(0),[0,1,2,3,4,5,6,7])
})

test('New dialogue is voiced for the right scene, speaker and ending, including the hidden driver', () => {
  const clips = new Set()
  function clip(key){
    assert(statSync(new URL('../public/story/'+key+'.mp3',import.meta.url)).size > 700, key)
    assert(!clips.has(key))
    clips.add(key)
  }
  for(let i=5;i<25;i++)for(const end of [0,1]){
    const scene=stage(i,!!end)
    assert.deepEqual(scene.actors.map(a=>a.character),chapters[i].cast)
    for(const [n,[speaker,line]] of scene.lines.entries()){
      assert(scene.actors[speaker] && line.length>0)
      clip(''+i+end+n)
    }
  }
  secretLines.forEach((_,i)=>clip('250'+i))
  assert.equal(clips.size,97)
})

test('All ten street missions and the five Airstrip opponents are beatable in each car', () => {
  for(const [model] of fleet.entries()){
    for(const event of chapters.filter(isStreetRace)){
      const p=party(streetGame(event),field(),null,{model,event})
      assert(p.street.line.every(c=>c.motor))
      drive(p,c=>motorBot(p,c),190)
      assert(p.ended && p.target.motor.qualified, fleet[model].name+' / '+event.title)
      assert(streetGain(p.street,p.target.motor)>0)
      if(event.discipline==='highway')assert(p.target.motor.near>=event.count)
    }
    for(let stage=0;stage<5;stage++){
      const p=party(12,field(),null,{model,stage})
      drive(p,c=>motorBot(p,c),65)
      assert.equal(p.target.motor.wins,2)
      assert.equal(p.target.motor.perfect,10)
      assert.equal(p.target.motor.nos,0)
    }
  }
})

test('Highway contact ends a run immediately, near misses count once, and parked cars cannot farm XP', () => {
  const p=party(11,field(),null,{seed:10})
  const h=p.street, m=p.target.motor, vehicles=[]
  h.count=0
  traffic(h,0,(id,x,z,v,truck)=>vehicles.push({id,x,z,v,truck}),0,1050)
  assert.equal(new Set(vehicles.map(c=>c.v)).size,5)
  assert(vehicles.some(c=>c.truck))
  const other=vehicles.find(c=>c.v===18)
  Object.assign(m,{x:other.x+2.67,z:other.z-.5,v:45})
  drive(p,()=>({steer:0,gas:true}),.05)
  assert.equal(m.near,1)
  assert(!m.ended)
  Object.assign(m,{x:other.x,z:other.z+h.clock*18})
  drive(p,()=>({steer:0,gas:true}),dt)
  assert(m.ended && m.reason===3 && !m.qualified)
  assert(streetGain(h,m)>0)
  const ghost = bestGhost([[100,200,40],[200,400,130]],1.5)
  assert.equal(ghost.x,3)
  assert.equal(ghost.z,8.5)
  for (const id of [10,11,12]) {
    const q=party(id,field(),null,{seed:10})
    drive(q,c=>c.bot?motorBot(q,c):{steer:0,gas:false},48)
    assert.equal(streetGain(q.street,q.target.motor),0)
  }
})

test('Hot Pursuit has five heat levels. A clean escape banks the pot while a pin forfeits it', () => {
  for(const escape of [true,false]){
    const p=party(10,field())
    const h=p.street,m=p.target.motor
    h.count=0
    Object.assign(m,{points:501,active:true,travel:3000})
    m.patrol=Array.from({length:5},()=>({x:0,z:m.z-4,v:0,yaw:0,cool:0,stun:escape?9:0}))
    drive(p,()=>({steer:0}),5.1)
    assert.equal(m.heat,5)
    assert.equal(m.reason,escape?1:2)
    assert.equal(m.bank,escape?2101:0)
  }
})

test('Only the host sends street results. Seat identity, frame order and room boundaries survive replication', () => {
  for(const id of [10,11,12]){
    const make=slot=>party(id,field().map(c=>({...c,bot:false,body:c.i%3})),{epoch:1356700,slot})
    const p=make(0),q=make(3)
    drive(p,()=>({steer:0,gas:true}),4)
    const world=exportParty(p)
    assert(validStreet(world))
    assert(JSON.stringify(world).length<8192)
    assert(!partyEnvelope({world},2,id).world)
    assert(!partyEnvelope({world},0,1).world)
    assert(!partyEnvelope({world},0,id===10?12:10).world)
    assert(!validStreet({...world,rows:[world.rows[0],world.rows[0]]}))
    assert(!validStreet({...world,rows:[[0,[],[]]]}))
    assert(!validStreet({...world,meta:[Infinity,...world.meta.slice(1)]}))
    adoptParty(q,partyEnvelope({world},0,id).world,1000)
    assert.equal(q.target.slot,3)
    assert.equal(q.target.motor.model,0)
    assert.equal(q.time,4)
    const distance=q.target.motor.z
    assert(distance>0||id===10)
    world.rows[3][1][1]=456
    adoptParty(q,world,999)
    assert.equal(q.target.motor.z,distance)
    assert(!exportParty(q))
  }
})

test('A guest can render between packets without overrunning a dropped connection or moving the simulation',()=>{
  const m=Object.freeze({x:2.15,z:50,v:80,travel:50,yaw:0})
  assert.equal(streetPose(m,.025,'highway').z,52)
  assert.equal(streetPose(m,.9,'highway').z,57.6)
  assert.equal(streetPose({...m,ended:1},.3,'highway').z,50)
  assert.equal(streetPose({...m,finish:8},.3,'drag').z,50)
  assert.equal(streetPose({...m,x:16},.04,'drag').x,16)
  assert.equal(m.z,50)
})

test('A nitro tap between two drag room packets reaches the host exactly once',()=>{
  const make=slot=>party(12,field(2).map(c=>({...c,bot:false})),{slot,epoch:67000})
  const host=make(0), guest=make(1)
  sendPad(guest,{steer:0,drift:true})
  sendPad(guest,{steer:0,drift:false})
  remotePad(host,1,guest.room.partyPad,100)
  const read=()=>partyKeys(host,host.cars[1],{},2,false)
  assert.equal(read().drift,true)
  assert.equal(read().drift,false)
})

test('Lost packets leave a seat open, leaving retires it without blocking the finish',()=>{
  for(const id of [10,11,12]){
    const room={slot:0,epoch:15000,members:[{slot:0},{slot:1}]}
    const p=party(id,field(2).map(c=>({...c,bot:false})),room)
    const guest=p.street.line[1].motor
    drive(p,()=>({steer:0}),3)
    assert.equal(guest.ended,0)
    room.members.pop()
    drive(p,()=>({steer:0}),.1)
    assert.equal(guest.reason,9)
    assert.equal(guest.bank,0)
    assert.equal(streetGain(p.street,guest),0)
    drive(p,c=>({...motorBot(p,{...c,bot:true}),gas:true}),170)
    assert(p.ended)
    assert.equal(p.street.line.length,2)
    assert.equal(p.street.line[1].motor.reason,9)
    assert(validStreet(exportParty(p)))
  }
})

test('Hard grids reserve a single box for two seconds and reset on race start', () => {
  const gate=gates[0]
  for(const level of [0,1,2,3,4]){
    const cars=field(3)
    sharedPickups(cars,level)
    const cross=(car,t)=>{
      Object.assign(car,{x:gate.x,d:gate.d-.05})
      advance(car,{gas:true,steer:0},dt,t,()=>{},cars)
    }
    cross(cars[0],2)
    cross(cars[1],2.35)
    cross(cars[2],4.01)
    assert(cars[0].roll && cars[2].roll)
    assert.equal(!!cars[1].roll,level<2)
    if(level>=2){
      assert.equal(cars[0].pickupsAt,cars[2].pickupsAt)
      assert.equal(cars[0].pickupsAt.filter(Boolean).length,1)
      sharedPickups(cars,level)
      assert(!cars[0].pickupsAt.some(Boolean))
    }
  }
})

test('Comet requires fifth or worse in either slot. Supernova closes a multi-lap gap without finishing the race', () => {
  const cars=field(),c=cars[0]
  const choices=new Set()
  for(let n=0;n<=99;n++){
    const random=()=>n/100
    choices.add(drawItem(c,cars,random))
    const early=field(4)
    assert.notEqual(drawItem(early[0],early,random),'comet')
    pickup(early[0],early,gates[3],random)
    assert(![early[0].pending,early[0].pendingReserve].includes('comet'))
  }
  assert(choices.has('comet'))
  const leader=cars.at(-1)
  leader.d=L*2+41
  c.item='portal'; c.reserve='comet'
  advance(c,{fuse:true,steer:0,gas:true},dt,80,()=>{},cars)
  assert.equal(c.fusionID,9)
  assert(leader.d-c.d>3 && leader.d-c.d<4)
  assert.equal(c.times.length,2)
  assert.equal(c.lap,2)
  assert(!c.done && !c.stats.pickups)
  const portal=field(2)
  portal[0].item='portal'
  portal[1].d=800
  powerTick(portal[0],{use:true},dt,portal,()=>{})
  assert.equal(portal[0].warp,85)
})

test('A tail can only be removed by a weapon, including a deliberate forward ram', () => {
  for(const [ram,x,z,lost] of [[0,0,-1.75,false],[1,0,1.75,false],[1,1.75,0,false],[1,0,-1.75,true]]){
    const p=party(9,field(2))
    const [a,b]=p.cars
    Object.assign(a.battle,{x:0,z:0,a:0,speed:14,ram})
    Object.assign(b.battle,{x,z,a:0,speed:0})
    battleStep(p,dt,()=>({steer:0}))
    assert.equal(b.battle.tails,lost?2:3)
    assert.equal(a.partyPoints,lost?1:0)
    if(lost)assert.equal(b.battle.lastHit,4)
  }
})

test('Only late campaign maps own the castle set, with a working bridge and a shieldable pendulum', () => {
  for(const i of [0,5,14,25])assert.deepEqual(setPieces(i),[])
  for(let i=15;i<25;i++){
    selectCourse(chapters[i].track)
    for(const piece of setPieces(i)){
      assert(piece.d>0 && piece.d<L)
      const pose=royalPose(piece,1)
      assert(Object.values(pose).every(Number.isFinite))
    }
  }
  selectCourse(0)
  const c=driver(0)
  Object.assign(c,{x:0,d:12,shield:1})
  const obstacle={d:11.5,type:'a',phase:0,speed:1}
  royalContact([obstacle],c,11,0)
  assert(!c.stun)
  royalContact([{...obstacle,type:'d'}],c,11,0)
  assert(c.rise>5 && c.air>0)
})
