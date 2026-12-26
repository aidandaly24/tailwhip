import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene, PerspectiveCamera, Object3D } from 'three'
import { impactEffects } from '../src/impacts.js'
import { weapons } from '../src/weapons.js'
import { driver } from '../src/sim.js'
import { powerTick, deck, reactionDuration, crush, netFields } from '../src/items.js'

function kart(i = 0, d = 42) {
  return Object.assign(driver(i), { slot: i, d, x: 0, v: 33 })
}
function rig() {
  const g = new Object3D(),
    head = new Object3D()
  head.morphTargetInfluences = [0, 0]
  g.userData = { contact: new Object3D(), avatar: { userData: { head } } }
  return g
}
function stage() {
  const scene = new Scene()
  const fx = impactEffects(scene, new PerspectiveCamera())
  const update = weapons(scene)
  const nodes = scene.children.slice()
  function frame(cars, reduced = false, far = false) {
    fx.begin()
    const models = cars.map((c) => {
      const g = rig()
      fx.apply(g, c, far, reduced)
      return g
    })
    fx.end()
    update(cars, 1.7)
    scene.updateMatrixWorld()
    assert.equal(scene.children.length, nodes.length)
    const batches = []
    scene.traverseVisible((o) => {
      assert(o.matrixWorld.elements.every(Number.isFinite))
      if (!o.isInstancedMesh) return
      assert(o.count > 0 && o.count <= o.instanceMatrix.count)
      assert(o.instanceMatrix.array.subarray(0, o.count * 16).every(Number.isFinite))
      assert(o.instanceColor.array.subarray(0, o.count * 3).every(Number.isFinite))
      batches.push(o)
    })
    return { batches, models, active: nodes.filter((n) => n.visible) }
  }
  return frame
}
test('all 26 powers animate, leave race state intact and clean up after the cast', () => {
  const frame = stage()
  for (const key of deck) {
    const a = kart(),
      b = kart(1, 60),
      c = kart(2, 26)
    a.item = key
    b.item = 'nitro'
    const cars = [a, b, c]
    const tick = (use, dt) => powerTick(a, { use }, dt, cars, () => {})
    tick(true, 0.01)
    frame(cars)
    tick(false, 0.14)
    if (a.shot && a.shotD !== a.d) tick(false, 0.02)
    const state = JSON.stringify(cars)
    const { active } = frame(cars)
    assert(active.length, key)
    assert.equal(JSON.stringify(cars), state)
    assert(!frame([]).active.length)
  }
  assert.equal(netFields.length, 34)
})
test('impact pools hold eight simultaneous casts, clashes and recoveries without new scene nodes', () => {
  const frame = stage()
  const cars = Array.from({ length: 8 }, (_, i) =>
    Object.assign(kart(i), {
      clash: 0.31,
      clashD: 45,
      clashX: 0,
      confirm: 0.22,
      signatureID: 1,
      signatureTime: 0.8,
    }),
  )
  for (let k = 1; k < reactionDuration.length; k++) {
    for (const t of [0, 0.14, 0.41, 0.84, 0.998]) {
      for (const c of cars) Object.assign(c, { reaction: k, reactionTime: reactionDuration[k] * (1 - t) })
      const { batches } = frame(cars)
      assert(batches.length <= 11)
      assert(batches.length > 1)
    }
  }
  assert(!frame([]).active.length)
})
test('flattening widens the contact patch, rebounds, then settles without residual scale', () => {
  const frame = stage()
  const c = kart()
  function pose(t, reduced = false) {
    c.reaction = crush
    c.reactionTime = reactionDuration[crush] - t
    return frame([c], reduced).models[0]
  }
  const flat = pose(0.29)
  assert(flat.scale.y < 0.2 && flat.scale.x > 1.2)
  assert(flat.userData.contact.scale.x > 1.2)
  assert(pose(1.07).scale.y > 1.16)
  assert(pose(1.13).position.y > 0.18)
  assert.equal(pose(1.13, true).position.y, 0)
  c.reaction = 0
  c.reactionTime = 0
  const { active, models } = frame([c])
  assert(!active.length)
  assert.deepEqual(models[0].scale.toArray(), [1, 1, 1])
})
test('shot history is discarded on replacement, pause and a jump in position', () => {
  const frame = stage()
  const c = Object.assign(kart(), { shot: 1, shotD: 43, shotX: 0, shotId: 7 })
  const trail = () => frame([c]).batches.length
  assert.equal(trail(), 0)
  c.shotD += 2
  assert.equal(trail(), 1)
  c.shotId++
  assert.equal(trail(), 0)
  c.shotD += 2
  assert.equal(trail(), 1)
  c.shotD += 40
  assert.equal(trail(), 0)
  frame([])
  c.shotD += 1
  assert.equal(trail(), 0)
})
test('reduced motion and distant collisions skip extra sparks and camera-facing glints', () => {
  const frame = stage()
  const c = Object.assign(kart(), { hit: 0.124, slide: 5, confirm: 0.4 })
  assert(frame([c]).batches.length)
  assert(!frame([c], true).active.length)
  assert(!frame([c], false, true).active.length)
})
