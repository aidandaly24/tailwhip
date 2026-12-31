import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { chaseCamera, clearCorner, launchPulse } from '../src/street-camera.js'
import { streetEffects } from '../src/street-effects.js'
import { rearThreat } from '../src/pursuit-view.js'
import { terminal } from '../src/terminal.js'
import { landmarks } from '../src/expressway.js'
import { trafficModels } from '../src/street-traffic.js'
import { cityClear, cross } from '../src/street.js'

const V = (x,y,z)=>new T.Vector3(x,y,z)
const motor = { x:-2.35,z:0,v:0,steer:0,yaw:0,model:1,boost:0,hit:0,hits:0,spent:0,travel:0 }
const h = {line:[{},{}]}
const sign = ()=>new T.MeshBasicMaterial()
// The geometry tests need textures but no DOM, rasterizer or WebGL context.
function canvasStub(t) {
  const gradient={addColorStop(){}}
  const context={
    fillRect(){}, translate(){}, scale(){},
    createLinearGradient(){return gradient},
    createRadialGradient(){return gradient}
  }
  const old=globalThis.document
  globalThis.document={ createElement:()=>({getContext:()=>context}) }
  t.after(()=>{if(old===undefined)delete globalThis.document;else globalThis.document=old})
}

test('Terminal 09 staging shows both lanes with a clear sightline to each car',t=>{
  canvasStub(t)
  const scene=new T.Scene()
  terminal(scene,9.4,sign)(0,0,false)
  scene.updateMatrixWorld()
  const ray=new T.Raycaster()
  for(const aspect of [320/720,390/844,768/1024,1,4/3,16/9,844/390]) {
    const camera=new T.PerspectiveCamera(53,aspect,.09,520)
    const follow=chaseCamera(camera,true,false)
    follow(V(motor.x,0,0),motor,h,0,1/60,true,true)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    for(const x of [-2.35,2.35]){
      for(const edge of [-1.08,1.08]){
        const pt=V(x+edge,.48,2.24).project(camera)
        assert.ok(Math.abs(pt.x)<1 && Math.abs(pt.y)<1,'Rear corner outside the frame at '+aspect)
      }
      const target=V(x,.65,0)
      ray.far=camera.position.distanceTo(target)
      ray.set(camera.position,target.clone().sub(camera.position).normalize())
      assert.equal(ray.intersectObjects(scene.children,true).length,0,'Lane obscured at '+aspect)
    }
  }
})

test('camera avoids corner shop walls on left turns, right turns and hard reversals',()=>{
  for(let x=-23;x<=23;x+=2)for(let z=-23;z<=23;z+=2) {
    if(!cityClear(x,z))continue
    const p=V(x,0,z)
    for(let i=0;i<32;i++){
      const a=i*Math.PI/16, q=V(x+Math.sin(a)*8.45,3.84,z+Math.cos(a)*8.45)
      clearCorner(p,q)
      for(let j=1;j<=10;j++) {
        const u=p.clone().lerp(q,j*.1)
        assert.ok(Math.abs(u.x-cross(u.x))<16 || Math.abs(u.z-cross(u.z))<16,
          'Wall intersects sight line from '+p.toArray()+' to '+q.toArray())
      }
    }
  }
})

test('rear mirror only shows active patrols actually visible behind the driver',()=>{
  const sees=(x,z,stun=0,yaw=0)=>rearThreat({x:0,z:0,yaw,patrol:[{x,z,stun}]})
  assert.ok(sees(1,-17))
  assert.ok(sees(-14,0,0,Math.PI/2))
  assert.ok(sees(1,33,0,Math.PI))
  assert.ok(!sees(0,17))
  assert.ok(!sees(9,-4))
  assert.ok(!sees(0,-52))
  assert.ok(!sees(0,-16,4))
  // Both cars are on the grid but the diagonal between them cuts a block.
  assert.ok(!rearThreat({x:0,z:31,yaw:-Math.PI/4,patrol:[{x:31,z:0,stun:0}]}))
})

test('speed response is bounded, resets after cuts, and respects reduced motion',()=>{
  const cam=new T.PerspectiveCamera(53,16/9,.09,520)
  const update=chaseCamera(cam,true,false)
  const center=V(-2.35,0,-92)
  const hot={...motor,z:92,v:96,boost:1,msg:4,hold:.44}
  update(center,hot,h,3,.016,true,true)
  assert.ok(cam.fov>65&&cam.fov<74)
  assert.ok(cam.position.distanceTo(center)<9)
  assert.ok(launchPulse(hot,3)>0)
  assert.equal(launchPulse({...hot,hold:.22},3),0)
  update(center,hot,h,3,.016,false,false)
  assert.equal(cam.fov,53)
  const eye=cam.position.clone()
  update(center,{...motor,z:92},h,3,.033,true,false)
  assert.ok(eye.distanceTo(cam.position)<1e-6)
})

test('effect geometry stays bounded and clears on heat change, blur off or reduced motion',()=>{
  for(const fast of [true,false]){
    const scene=new T.Scene(), camera=new T.PerspectiveCamera(56,16/9,.09,520)
    const fx=streetEffects(scene,fast)
    const m={...motor,boost:1,v:76,travel:82}
    const mesh=scene.children[0]
    fx(m,2,camera,true,true,true,true,false)
    assert.ok(mesh.visible)
    fx(m,2.05,camera,false,true,false,true,false)
    assert.ok(!mesh.visible)
    m.hits++;m.hit=.41
    fx(m,2.07,camera,false,true,true,false,true)
    fx(m,2.17,camera,false,true,true,false,true)
    assert.ok(mesh.visible)
    assert.ok(mesh.geometry.drawRange.count<=mesh.geometry.index.count)
    assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite))
    fx(m,2.19,camera,false,false,true,false,true)
    assert.ok(!mesh.visible)
    fx(motor,0,camera,true,true,true,true,false)
    assert.ok(!mesh.visible)
    assert.equal(scene.children.length,1)
  }
})

test('highway landmark recycling remains bounded through repeated tunnel entrances',t=>{
  canvasStub(t)
  const scene=new T.Scene()
  const road=landmarks(scene,sign,{rock:{map:null,normalMap:null}})
  const traffic=trafficModels(scene)
  const count=scene.children.length
  for(let z=0;z<10100;z+=13){
    const cover=road(z)
    assert.ok(cover>=0&&cover<=1)
    traffic({seed:10,clock:z/60},z)
    assert.equal(scene.children.length,count)
    for(const object of scene.children){
      if(object.isGroup&&object.visible)assert.ok(Math.abs(z+object.position.z)<380)
      if(object.isInstancedMesh)assert.ok(object.count<=object.instanceMatrix.count)
    }
  }
  for(const cycle of [0,1,3,100]){
    assert.equal(road(1296*cycle+296),1)
    assert.equal(road(1296*cycle+1030),1)
    assert.equal(road(1296*cycle+500),0)
  }
})
