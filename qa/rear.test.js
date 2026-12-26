import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Scene, Vector3 } from 'three'
import { driver } from '../src/sim.js'
import { L, road } from '../src/courses.js'
import { weapons } from '../src/weapons.js'
import { reel, canAimBack, powerTick } from '../src/items.js'

const kart = (i, d, x = 0) => Object.assign(driver(i), { slot: i, d, x })
const tick = (c, cars, input = {}, dt = 1 / 120) => powerTick(c, input, dt, cars, () => {})
function fire(cars, item, rear = true) {
  cars[0].item = item
  tick(cars[0], cars, { use: true, rear })
}
const wrap = (d) => ((d % L) + L) % L

test('only four weapons can aim backwards, and aim alone never consumes an item', () => {
  assert.deepEqual(reel.filter(canAimBack), ['bolt', 'missile', 'freeze', 'bounce'])
  const c = kart(0, 20)
  c.item = 'missile'
  tick(c, [c], { rear: true })
  assert.equal(c.item, 'missile')
  assert.equal(c.shot, 0)
})

test('Zap picks the nearest rival and Frost hits the selected side within 66 m across the stripe', () => {
  for (const rear of [false, true]) {
    for (const item of ['bolt', 'freeze']) {
      const sign = rear ? -1 : 1
      const d = rear ? 3 : L - 3
      const cars = [0, 17, -8, 50, 78].map((gap, i) => kart(i, wrap(d + gap * sign)))
      fire(cars, item, rear)
      assert.equal(cars[0].mask, item === 'bolt' ? 2 : 10)
      assert.equal(cars[0].effect, item === 'bolt' ? 2 : 7)
      assert(item === 'bolt' ? cars[1].stun : cars[1].iced && cars[3].iced)
      assert(!cars[2].stun && !cars[2].iced && !cars[4].iced)
    }
  }
})

test('forward and rear Seekers home across the stripe, warn the driver and hit only once', () => {
  for (const rear of [false, true]) {
    const sign = rear ? -1 : 1
    const d = rear ? 5 : L - 5
    const c = kart(0, d)
    const target = kart(1, wrap(d + 32 * sign), 2.1)
    const other = kart(2, wrap(d - 8 * sign))
    const cars = [c, target, other]
    fire(cars, 'missile', rear)
    assert.equal(c.shot, rear ? 6 : 1)
    assert.equal(c.shotTarget, 2)
    assert(c.shotV * sign > 0 && (c.shotD - c.d) * sign > 0)
    tick(target, cars)
    tick(other, cars)
    assert(target.incoming > 0 && target.incoming < 1)
    assert.equal(target.incomingRearShot, rear)
    assert.equal(other.incoming, 0)
    for (let i = 0; i < 160; i++) tick(c, cars)
    assert(target.stun && !other.stun && !c.shot && c.shotX > 1)
    assert.equal(c.attackSeq, 1)
    assert.equal(c.effect, 3)
    tick(target, cars)
    assert(!target.incoming && !target.incomingRearShot)
  }
})

test('Ricochet hits after bouncing off a rail in both directions', () => {
  for (const rear of [false, true]) {
    const d = rear ? 2 : L - 2
    const c = kart(0, d, 5.8)
    const target = kart(1, wrap(d + (rear ? -11.32 : 13.62)), 3.9)
    const cars = [c, target]
    fire(cars, 'bounce', rear)
    assert.equal(c.shot, rear ? 7 : 4)
    for (let i = 0; i < 36; i++) tick(c, cars)
    assert(c.shotVX < 0 && target.stun && !c.shot)
    assert.equal(c.effect, 8)
  }
})

test('rear aim preserves traps, held tail guard and a forward-only Grapple', () => {
  for (const item of ['oil', 'mine', 'guard', 'hook']) {
    const c = kart(0, 30)
    const cars = [c, kart(1, 20), kart(2, 50)]
    fire(cars, item)
    if (item === 'hook') assert.equal(c.tether, 4)
    else if (item === 'guard') {
      assert(c.guard && !c.shot)
      tick(c, cars)
      assert(!c.guard && c.shot === 5 && c.shotV < 0)
    } else assert(c.shotD < c.d && !c.shotV)
  }
})

test('long reverse shots from the starting grid stay within relay position bounds', () => {
  for (const item of ['missile', 'bounce']) {
    const c = kart(0, -32)
    fire([c], item)
    for (let i = 0; i < 400; i++) {
      tick(c, [c])
      assert(c.shotD >= -100 && c.shotD < 10000)
    }
    assert(!c.shot)
  }
})

test('wire snapshots face the missile along its trajectory and apply an attack once', async () => {
  // Online imports the UI, which checks pointer capability at module load.
  globalThis.matchMedia = () => ({ matches: false })
  const { Online } = await import('../src/online.js')
  delete globalThis.matchMedia
  const scene = new Scene()
  const draw = weapons(scene)
  for (const rear of [false, true]) {
    const c = kart(1, 185)
    const ghost = Object.assign(kart(7, c.d + (rear ? -21 : 21)), { local: false })
    const cars = [c, ghost]
    const victim = kart(7, ghost.d)
    const remote = Object.assign(kart(1, c.d), { local: false })
    const peer = Object.assign(Object.create(Online.prototype), { cars: [victim, remote], now: () => 100 })
    function sync(seen) {
      const state = Online.prototype.packet.call({ cars })
      assert([48, 52].includes(state.length))
      assert(state.every(Number.isFinite))
      peer.receive({ slot: 1, seen, state })
      peer.move(0)
    }
    fire(cars, 'missile', rear)
    sync(80)
    assert.equal(remote.shot, rear ? 6 : 1)
    draw(peer.cars, 0.53)
    const mesh = scene.children[1].children[0]
    assert(mesh.visible && mesh.parent.visible)
    const nose = new Vector3(0, 0, -1).applyQuaternion(mesh.quaternion)
    const tangent = road(remote.shotD + 1)
      .p.sub(road(remote.shotD - 1).p)
      .normalize()
    assert(nose.dot(tangent) * (rear ? -1 : 1) > 0.99)
    tick(victim, peer.cars)
    assert(victim.incoming > 0 && victim.incomingRearShot === rear)
    for (let i = 0; i < 90; i++) tick(c, cars)
    assert(!ghost.stun && c.mask === 128 && c.attackSeq === 1)
    sync(90)
    assert(victim.stun)
    victim.stun = victim.immune = 0
    sync(95)
    assert.equal(victim.stun, 0)
  }
})
