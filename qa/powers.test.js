import test from 'node:test'
import assert from 'node:assert/strict'
import { Object3D, Scene, PerspectiveCamera } from 'three'
import { driver } from '../src/sim.js'
import { L, gates, selectCourse } from '../src/courses.js'
import {
  deck,
  items,
  signatures,
  doubleGate,
  pickup,
  powerTick,
  resolveClashes,
  strike,
  crownBusy,
} from '../src/items.js'
import { decals } from '../src/badges.js'
import { impactEffects } from '../src/impacts.js'
import { weapons } from '../src/weapons.js'

const kart = (i, d = 45, x = 0) => Object.assign(driver(i), { slot: i, d, x, v: 31 })
const tick = (c, cars, input = {}, dt = 1 / 120) => powerTick(c, input, dt, cars, () => {})
function use(c, cars, item, rear = false) {
  c.heldUse = false
  c.item = item
  tick(c, cars, { use: true, rear })
}
test('each row offers a single double on alternating outside lanes, on every course', () => {
  for (let id = 0; id < 12; id++) {
    selectCourse(id)
    for (let i = 0; i < gates.length; i += 4) {
      const doubled = gates.slice(i, i + 4).filter((g) => doubleGate(g))
      assert.equal(doubled.length, 1)
      assert.equal(doubled[0].x, i % 8 ? -4.65 : 4.65)
    }
  }
  selectCourse(0)
})
test('a stacked token rolls two rewards, then promotes the spare without auto-firing', () => {
  const c = kart(0),
    cars = [c, kart(1, 30)]
  assert(pickup(c, cars, gates[3], () => 0.25))
  assert(c.pending && c.pendingReserve && c.pending !== c.pendingReserve)
  const [main, spare] = [c.pending, c.pendingReserve]
  assert(!pickup(c, cars, gates[3], () => 0.75))
  tick(c, cars, { use: true }, 1.2)
  assert.equal(c.item, main)
  assert.equal(c.reserve, spare)
  assert.equal(c.reserveLoot, deck.indexOf(spare) + 1)
  assert(!pickup(c, cars, gates[0]))
  tick(c, cars)
  tick(c, cars, { use: true })
  assert.equal(c.item, spare)
  assert(!c.reserve && !c.reserveLoot)
  assert.equal(c.stats.uses, 1)
  tick(c, cars, { use: true })
  assert.equal(c.stats.uses, 1)
  tick(c, cars)
  tick(c, cars, { use: true })
  assert.equal(c.stats.uses, 2)
  assert.equal(c.stats.pickups, 1)
})
test('an existing power can be used during a second spin, including Magnet and stolen items', () => {
  const c = kart(0),
    rival = kart(1, 60),
    cars = [c, rival]
  c.item = 'nitro'
  pickup(c, cars, gates[3], () => 0.32)
  const next = c.pending
  assert(!c.pendingReserve)
  tick(c, cars, { use: true })
  assert(c.boost && c.roll)
  tick(c, cars, {}, 1.5)
  assert.equal(c.item, next)
  assert(!c.reserve)
  c.reserve = 'crown'
  assert(crownBusy(cars))
  use(rival, cars, 'magnet')
  assert.equal(c.item, 'crown')
  assert.equal(rival.item, next)
  assert(!c.reserve)
  c.trial = true
  assert(!pickup(c, cars, gates[3]))
})
test('all seventeen driver signatures can roll, have a unique decal, and produce character-specific effects', () => {
  assert.equal(new Set(signatures.map((k) => decals[k])).size, 17)
  for (const [id, key] of signatures.entries()) {
    const c = kart(id),
      other = kart((id + 1) % 8, 60),
      back = kart((id + 2) % 8, 30)
    c.character = id
    const cars = [c, other, back]
    assert(pickup(c, cars, gates[1], () => 0))
    assert.equal(c.pending, key)
    assert(items[key][0] && decals[key].includes('svg'))
    tick(c, cars, {}, 1.2)
    if (id === 6) strike(c, 4)
    tick(c, cars, { use: true })
    assert.equal(c.signatureID, id + 1)
    assert(c.signatureTime > 1 && c.boost)
    assert(
      [
        back.stun && !other.stun,
        c.tether && c.shield,
        c.air && c.trick,
        other.stun && !back.stun,
        c.air && c.warp > 15,
        back.iced && !other.iced,
        c.shield && !c.iced,
        other.stun && back.stun,
        c.immune && c.warp,
        c.giant && c.wave,
        c.immune && !c.warp,
        other.iced && !back.iced,
        c.giant && c.shield,
        c.immune && c.warp === 12.5,
        other.iced && back.iced,
        other.stun && back.stun && c.wave,
        c.immune && c.warp === 24,
      ][id],
      key,
    )
    tick(c, cars, {}, 2)
    assert(!c.signatureTime)
    pickup(c, cars, gates[1], () => 0)
    assert.notEqual(c.pending, key)
  }
})
test('held traps defend, release to drop and are consumed by a single hit', () => {
  for (const [item, index] of [
    ['mine', 3],
    ['oil', 2],
    ['guard', 5],
  ]) {
    const c = kart(0),
      r = kart(1, 29),
      cars = [c, r]
    use(c, cars, item)
    assert.equal(c.trail, index)
    assert(!c.shot && c.guard)
    use(r, cars, 'missile')
    for (let i = 0; i < 32; i++) {
      tick(c, cars, { use: true })
      tick(r, cars)
    }
    assert(!r.shot && !c.stun && !c.guard && !c.trail)
    assert.equal(r.stats.hits, 0)
    tick(c, cars)
    assert(!c.shot)
    use(c, cars, item)
    tick(c, cars)
    assert.equal(c.shot, index)
    assert(c.shotD < c.d && !c.trail)
  }
})
test('moving shots neutralize each other and stationary traps, even across the stripe at 30Hz', () => {
  for (const item of ['bounce', 'missile', 'mine', 'oil']) {
    const a = kart(0, L - 9),
      b = kart(1, 8, item === 'bounce' ? -1.3 : 0),
      cars = [a, b]
    use(a, cars, 'missile')
    use(b, cars, item, true)
    for (let i = 0; i < 13; i++) {
      for (const c of cars) tick(c, cars, {}, 1 / 30)
    }
    assert(!a.shot && !b.shot && !!(a.clash || b.clash), item)
    assert(!a.stun && !b.stun && !a.iced && !b.iced)
  }
})
test('online clash receipt cancels exactly the referenced shot and never a later launch', () => {
  const a = kart(0),
    b = kart(1, 100)
  const cars = [a, b]
  use(a, cars, 'missile')
  Object.assign(b, { local: false, clash: 0.25, clashVictim: 1, clashShot: a.shotId })
  resolveClashes(cars)
  assert(!a.shot)
  use(a, cars, 'bounce')
  resolveClashes(cars)
  assert.equal(a.shot, 4)
})
test('reticle follows rear aim and is removed after firing, valid hits flash once', () => {
  const a = kart(0),
    b = kart(1, 53),
    c = kart(2, 38),
    cars = [a, b, c]
  a.item = 'bolt'
  tick(a, cars)
  assert.equal(a.lockSlot, 1)
  tick(a, cars, { rear: true })
  assert.equal(a.lockSlot, 2)
  assert(a.lockRear)
  tick(a, cars, { use: true, rear: true })
  assert.equal(a.lockSlot, -1)
  assert(c.stun && !b.stun && a.confirm)
  tick(a, cars, {}, 0.5)
  assert(!a.confirm)
})
test('all signature effects, trailers, target markers and clash particles have bounded, reusable geometry', () => {
  const scene = new Scene(),
    cam = new PerspectiveCamera(),
    emit = impactEffects(scene, cam),
    weap = weapons(scene)
  const g = new Object3D()
  g.userData = { contact: new Object3D(), avatar: { userData: {} } }
  const cars = Array.from({ length: 8 }, (_, i) =>
    Object.assign(kart(i), {
      lockSlot: 1,
      guard: 3,
      trail: [2, 3, 5][i % 3],
      clash: 0.22,
      clashD: 54,
      clashX: 0,
    }),
  )
  const total = scene.children.length
  for (let id = 1; id <= signatures.length; id++) {
    emit.begin()
    for (const c of cars) {
      Object.assign(c, { signatureTime: 0.75, signatureID: id })
      emit.apply(g, c, false, false)
    }
    emit.end()
    weap(cars, 0.24)
    scene.updateMatrixWorld()
    assert.equal(scene.children.length, total)
    scene.traverseVisible((obj) => {
      assert(obj.matrixWorld.elements.every(Number.isFinite))
      if (obj.isInstancedMesh) {
        assert(obj.count <= obj.instanceMatrix.count)
        assert(obj.instanceMatrix.array.every(Number.isFinite))
      }
    })
  }
  emit.begin()
  emit.end()
  weap([], 0)
  assert(scene.children.every((o) => !o.visible))
})
