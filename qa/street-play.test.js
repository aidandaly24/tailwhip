import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {selectCourse} from '../src/courses.js'
import {driver} from '../src/sim.js'
import {party} from '../src/party.js'
import * as T from 'three'
import {rearThreat} from '../src/pursuit-view.js'
import {chaseCamera} from '../src/street-camera.js'
import {profile} from '../src/career.js'
import {fleet,highwayLevel,highwayLevels,traffic,radar,escapeDistance,streetStep} from '../src/street.js'
import {streetPacket,validStreet,receiveStreet} from '../src/street-wire.js'

selectCourse(0)
const field=()=>Array.from({length:2},(_,i)=>Object.assign(driver(i),{slot:i,character:i,body:i,bot:false}))
function run(model=0){
  const p=party(10,field(),null,{model,seed:10})
  const h=p.street,m=p.target.motor
  h.count=0
  function go(seconds,k={}){
    for(let i=0;i<Math.round(seconds*120)&&!p.ended;i++)streetStep(p,1/120,()=>({steer:0,...k}))
  }
  return {m,h,go}
}
test('A slide can clear a right-angle street in either direction, then settle without losing speed',()=>{
  for(const model of fleet.keys())for(const steer of [-1,1]){
    const {m,go}=run(model)
    Object.assign(m,{v:38,z:-13.3,patrol:[]})
    go(.46,{gas:true,steer,drift:true})
    assert.ok(steer*m.slip>.4 && m.v>33)
    go(.6,{gas:true})
    assert.ok(Math.abs(m.slip)<.002 && Math.abs(m.yaw-steer*Math.PI/2)<.025)
    assert.ok(m.cleanRun && steer*m.x>25 && Math.abs(m.z)<6)
  }
})
test('Countersteer catches the rear and slow or reversing cars cannot initiate a slide',()=>{
  const {m,go}=run()
  Object.assign(m,{v:36,z:-14,patrol:[]})
  go(.35,{gas:true,steer:1,drift:true})
  assert.ok(m.slip>.35)
  go(.1,{gas:true,steer:-1,drift:true})
  assert.ok(Math.abs(m.slip)<.1)
  const idle=run()
  idle.go(.26,{steer:1,drift:true,brake:true})
  assert.ok(idle.m.v<0 && idle.m.slip===0)
})
test('Pursuit reports a visible unit ahead of a closer one behind buildings, and ignores disabled cars',()=>{
  const m={x:0,z:31,yaw:0,heat:2,patrol:[{x:31,z:0,stun:0},{x:0,z:82,stun:0},{x:0,z:32,stun:2}]}
  assert.deepEqual(radar(m),{units:2,metres:51,seen:true,bearing:0})
  m.patrol[1].stun=1
  assert.equal(radar(m).seen,false)
  m.patrol[0].stun=1
  assert.equal(radar(m).units,0)
})
test('The mirror zooms to a distant cruiser and pulls back as patrols approach on the flank',()=>{
  const car={x:0,z:-30,stun:0}
  const m={x:0,z:0,yaw:0,patrol:[car]}
  const frame={}
  assert.ok(rearThreat(m,frame))
  const zoom=frame.zoom
  assert.ok(zoom>2 && frame.depth===30)
  const flank={x:8,z:-13,stun:0}
  m.patrol.push(flank)
  assert.ok(rearThreat(m,frame))
  assert.ok(frame.zoom<zoom && frame.depth===13)
  car.stun=1
  flank.z=-5
  assert.ok(!rearThreat(m,frame))
  Object.assign(m,{x:0,z:31,yaw:-Math.PI/4,patrol:[{x:31,z:0,stun:0}]})
  assert.ok(!rearThreat(m,frame))
})
test('Escape requires distance and consecutive seconds out of sight, with no new units while hidden',()=>{
  const {m,h,go}=run()
  const car=m.patrol[0]
  car.stun=10
  m.travel=escapeDistance(h)-1
  m.heat=3
  m.patrol.push({...car},{...car})
  go(.2)
  assert.equal(m.hidden,0)
  m.travel++
  go(2)
  assert.ok(m.hidden>1.9)
  m.travel+=300
  go(.25)
  assert.equal(m.heat,3)
  assert.equal(m.patrol.length,3)
  car.stun=0
  go(.1)
  assert.equal(m.hidden,0)
  assert.ok(radar(m).seen)
  for(const r of m.patrol)r.stun=10
  go(4.9)
  assert.equal(m.ended,0)
  go(.2)
  assert.equal(m.reason,1)
})
test('A narrow chase camera keeps all four corners of a sliding car in frame',()=>{
  for(const model of fleet.keys())for(const fps of [30,60,120]){
    const {m,h,go}=run(model)
    Object.assign(m,{v:48,z:-17.25,patrol:[]})
    const camera=new T.PerspectiveCamera(60,.42,.09,520)
    const follow=chaseCamera(camera,false,true),axis=new T.Vector3(0,1,0)
    for(let i=0;i<fps;i++){
      if(i)go(1/fps,{gas:true,drift:true,steer:i/fps<.54?1:0})
      const anchor=new T.Vector3(m.x,0,-m.z)
      follow(anchor,m,h,i/fps,1/fps,!i,true)
      camera.updateMatrixWorld()
      camera.updateProjectionMatrix()
      for(const x of [-1.12,1.12])for(const z of [-2.18,2.18]){
        const point=new T.Vector3(x,.2,z).applyAxisAngle(axis,-m.yaw-m.slip).add(anchor).project(camera)
        assert.ok(Math.abs(point.x)<1 && Math.abs(point.y)<1)
      }
    }
  }
})
test('Highway density rises through seven bands, within the render pool and with staggered lanes',()=>{
  const sample=[220,800,1500,2650,4100,6700,9800]
  assert.equal(sample.length,highwayLevels)
  let previous=0
  for(const [i,z] of sample.entries()){
    assert.equal(highwayLevel(z),i+1)
    let total=0
    for(let seed=0;seed<30;seed++){
      const road={clock:4.7+z/81,seed}
      const cars=[]
      traffic(road,z,(...car)=>cars.push(car))
      assert.ok(cars.length<=28)
      total+=cars.length
      const near=[]
      traffic(road,z,(...car)=>near.push(car),12,24)
      assert.deepEqual(near,cars.filter(car=>car[2]>=z-12&&car[2]<=z+24))
      for(const dir of [-1,1]){
        const lanes=cars.filter(car=>Math.sign(car[3])===dir)
        for(let j=1;j<lanes.length;j++)assert.ok(lanes[j][2]-lanes[j-1][2]>13)
      }
    }
    assert.ok(total>previous)
    previous=total
  }
})
test('Crossing a traffic band cannot teleport cars that are already on screen',()=>{
  for(const end of [500,1200,2100,3500,5500,8500]){
    const road={seed:60,clock:end/70}
    const before=new Map()
    traffic(road,end-.1,(id,x,z)=>before.set(id,{x,z}),35,230)
    road.clock+=1/120
    traffic(road,end+.5,(id,x,z)=>{
      assert.equal(before.get(id).x,x)
      assert.ok(Math.abs(before.get(id).z-z)<.3)
    })
  }
})
test('Street packets preserve slide and traffic state with a fallback for older hosts',()=>{
  const room=(id,slot)=>party(id,field(),{slot,epoch:67000})
  const host=room(10,0),guest=room(10,1)
  host.street.line[1].motor.slip=-.39
  const packet=streetPacket(host)
  assert.ok(validStreet(packet))
  assert.ok(!validStreet({...packet,slips:[0,999]}))
  assert.ok(!validStreet({...packet,slips:[]}))
  assert.ok(!validStreet({...packet,ramp:1}))
  receiveStreet(guest,packet,1)
  assert.equal(guest.target.motor.slip,-.39)
  delete packet.slips
  receiveStreet(guest,packet,2)
  assert.equal(guest.target.motor.slip,0)
  const road=streetPacket(room(11,0)),visitor=room(11,1)
  assert.ok(!validStreet({...road,ramp:2}))
  receiveStreet(visitor,road,1)
  assert.equal(visitor.street.legacyTraffic,false)
  delete road.ramp
  receiveStreet(visitor,road,2)
  assert.equal(visitor.street.legacyTraffic,true)
})
test('The extra driver has no roster slot or clue before discovery',async t=>{
  globalThis.matchMedia=()=>({matches:false})
  t.after(()=>{delete globalThis.matchMedia})
  const ui=await import('../src/ui.js')
  const saved=profile()
  for(const garage of [false,true]){
    const menu=ui.roster({character:0},saved,null,[],garage)
    assert.doesNotMatch(menu,/driver-16\b|golden wrench|\bZero\b/i)
    assert.match(menu,/driver-15\b/)
  }
  saved.zero=true
  assert.match(ui.roster({character:16},saved,null),/driver-16\b/)
})
test('Every car card loads its model art',async()=>{
  const {streetMenu}=await import('../src/street-ui.js')
  const cards=streetMenu({icon:()=>'',btn:()=>''},profile(),10,0,null,-1)
  const urls=Array.from(cards.matchAll(/src="(\/cars\/[^"]+\.webp)"/g),m=>m[1])
  assert.equal(new Set(urls).size,fleet.length)
  for(const path of urls){
    const image=readFileSync(new URL('../public'+path,import.meta.url))
    assert.equal(image.toString('ascii',8,12),'WEBP')
  }
})
