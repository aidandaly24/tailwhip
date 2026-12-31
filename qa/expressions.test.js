import test from 'node:test'
import assert from 'node:assert/strict'
import { animatePilot, pilot } from '../src/animation.js'
import { driver } from '../src/sim.js'
import { crew } from '../src/career.js'
import { deck } from '../src/items.js'

test('rear throws, blocks and linked exits use one glove and can be sampled on a paused frame', () => {
  const rig = pilot(),
    m = rig.userData
  const poses = new Set()
  for (const { id, name } of crew) {
    const car = driver(0)
    const set = (props, reduced = false) => {
      animatePilot(rig, { ...car, ...props }, id, 0, 3, 0, false, -1, 4, false, 0, false, true, reduced)
      return m.arms.map((a) => a.target.clone()).sort((a, b) => b.y - a.y)
    }
    const missile = deck.indexOf('missile') + 1
    const [back, holding] = set({ gesture: -missile, gestureTime: 0.365 })
    assert(back.z > 0.26 && holding.z < -0.34 && Math.abs(m.head.rotation.y) > 1.1, name)
    const [forward] = set({ gesture: missile, gestureTime: 0.365 })
    assert(forward.z < -0.43, name)
    const [raised, wheel] = set({ parry: 0.36, boost: 0.6 })
    assert(raised.y > 0.9 && wheel.y === 0.756 && m.joy > 0.95, name)
    poses.add(
      raised
        .toArray()
        .map((n) => n.toFixed(3))
        .join(','),
    )
    assert(set({ chain: 2, exitPerfect: 0.275 })[0].y > 0.9, name)
    assert(set({ parry: 0.36 }, true).every((p) => p.y === 0.756))
    assert(
      set({}).every((p) => p.y === 0.756 && p.z === -0.358),
      name,
    )
  }
  assert.equal(poses.size, 17)
})

test('eyes lead a rival, widen on a loss, cheer on a pass and recover from an impact', () => {
  const rig = pilot(),
    m = rig.userData
  for (const { id, name } of crew) {
    const c = driver(id)
    c.v = 35
    let frame = 0
    const show = (n, rank) => {
      for (let i = 0; i < n; i++) animatePilot(rig, c, id, 0, frame++ / 60, 1 / 60, false, -1, rank)
    }
    show(3, 4)
    c.glance = -1
    show(9, 4)
    assert(m.faceMotion.x > 0.85 && m.head.rotation.y < -0.7, name)
    c.glance = 0
    c.passAt = -frame / 60
    c.passSide = 1
    show(17, 5)
    assert(m.faceMotion.y > 0.8 && m.head.rotation.y < -0.7, name)
    show(86, 5)
    c.passAt = frame / 60
    show(16, 4)
    assert(m.cheer > 0.8 && m.arms.some((a) => a.target.y > 1.02), name)
    c.stun = 0.5
    show(17, 4)
    assert(m.recoil > 0.93 && m.head.morphTargetInfluences[0] > 0.9, name)
    c.stun = 0
    show(55, 4)
    assert(m.recoil < 0.002 && m.faceMotion.length() < 0.01, name)
    c.air = 1
    c.trick = 0.5
    show(9, 4)
    assert(
      m.arms.every((a) => Math.abs(a.target.x) > 0.55),
      name,
    )
    c.air = 0
    c.trick = 0
    show(45, 4)
    assert(
      m.arms.every((a) => Math.abs(a.target.y - 0.756) < 0.005),
      name,
    )
  }
})

test('packed facial controls remain independent on drivers sharing a head', () => {
  const a = pilot(),
    b = pilot(),
    car = driver(0)
  car.greetAt = 0
  const m = a.userData,
    n = b.userData
  for (const { id } of crew) {
    animatePilot(a, car, id, 0, 0.56, 1 / 60, true)
    animatePilot(b, car, id, 0, 1.6, 1 / 60, true)
    assert.equal(m.head.geometry, n.head.geometry)
    assert.notEqual(m.faceMotion, n.faceMotion)
    assert.equal(n.faceMotion.z, 0)
    const feature = n.head.geometry.attributes.feature
    assert(feature.normalized && feature.array instanceof Int8Array && feature.itemSize === 4)
    assert(feature.array.includes(127) && feature.array.includes(-127))
    if (id === 0) assert(Math.abs(m.faceMotion.z) > 0.95)
  }
})

test('all seventeen level-four winner routines have unique, continuous gestures and settle back on the podium', () => {
  const rig = pilot(false, true),
    m = rig.userData
  const paths = new Set()
  for (const { id, name } of crew) {
    const car = driver(id)
    car.gear = 3
    animatePilot(rig, car, id, 0, 2.31, 1 / 60, false, 0)
    assert.equal(m.dance.weight, 0)
    car.gear = 4
    animatePilot(rig, car, id, 0, 2.31, 1 / 60, false, 1)
    assert.equal(m.dance.weight, 0)
    const movement = []
    let maxChange = 0,
      previous
    for (let i = 0; i < 300; i++) {
      animatePilot(rig, car, id, 0, i / 60, 1 / 60, false, 0)
      const p = m.arms.map((a) => a.target.clone())
      if (previous) for (let j = 0; j < 2; j++) maxChange = Math.max(maxChange, p[j].distanceTo(previous[j]))
      previous = p
      const d = m.dance
      if (i === 150) assert.equal(d.weight, 1)
      if (d.weight === 1 && i % 10 === 0)
        movement.push(...p.flatMap((v) => v.toArray()).map((n) => Math.round(n * 100)))
    }
    assert(maxChange < 0.17, name + ' moved ' + maxChange + ' in one frame')
    paths.add(movement.join(','))
    assert.equal(m.dance.weight, 0)
    assert.equal(m.dance.step, 0)
  }
  assert.equal(paths.size, 17)
})
