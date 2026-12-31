import test from 'node:test'
import assert from 'node:assert/strict'
import { pilot, animatePilot } from '../src/animation.js'
import {
  profile,
  crew,
  settle,
  canWear,
  driverLooks,
  encodeSave,
  decodeSave,
  lookNames,
} from '../src/career.js'
import { driver } from '../src/sim.js'

test('existing stars cover the new gear, with legacy saves intact and no double award', () => {
  const save = profile(),
    opt = { character: 0, color: 0 },
    bests = [null, null, null]
  assert.deepEqual(driverLooks(save, [3, 2, 1]), Array(17).fill(0))
  assert.equal(encodeSave(save, opt, bests), encodeSave(save, { ...opt, looks: [0] }, bests))
  assert(!decodeSave(encodeSave(save, opt, bests)).looks)
  const car = driver(0)
  car.character = 0
  const second = settle(save, car, 2, false)
  assert.deepEqual(second.styles, [2])
  assert.equal(canWear(second.next, 0, 2), true)
  assert.equal(canWear(second.next, 0, 3), false)
  const first = settle(second.next, car, 1, false)
  assert.deepEqual(first.styles, [3])
  assert.deepEqual(settle(first.next, car, 1, false).styles, [])
  assert.deepEqual(settle(save, car, 1, false).styles, [2, 3])
  const prior = { ...first.next, xp: 2800, tour: 5, journey:20, zero:true, partyModes: 7, aerial: true, cups: [3, 0, 0], stars: crew.map(() => 3) }
  const styles = crew.map(({ id }) => id % 4)
  assert.deepEqual(decodeSave(encodeSave(prior, { ...opt, looks: styles }, bests)).looks, styles)
  assert.deepEqual(driverLooks(prior, [1, -1, 2.1, 14, null, '3']).slice(0, 6), [1, 0, 0, 0, 0, 0])
})
for (const low of [false, true])
  test(
    'all 68 looks preserve finite, aligned facial animation and joints at ' +
      (low ? 'distance' : 'close range'),
    () => {
      const rig = pilot(low)
      const m = rig.userData
      let triangles = 0
      for (const { id, name } of crew) {
        assert.equal(lookNames(id).length, 4)
        for (let style = 0; style < 4; style++) {
          const car = driver(0)
          Object.assign(car, { character: id, look: style, v: 38 })
          let blink = 0,
            joy = 0,
            bend = 0
          for (let frame = 0; frame < 165; frame++) {
            const t = frame / 30
            car.steer = Math.sin(t * 3)
            car.drift = t < 1 ? 0.9 : 0
            car.trick = t >= 1 && t < 1.7 ? (t - 1) / 0.7 : 0
            car.boost = t >= 1.7 && t <= 2.8 ? 1 : 0
            car.stun = t > 4 && t < 4.2 ? 0.13 : 0
            if (frame === 111) car.stats.uses++
            animatePilot(rig, car, id, style, t, 1 / 30, false, -1, frame < 112 ? 4 : 2)
            rig.updateMatrixWorld(true)
            const [b, j, f] = m.head.morphTargetInfluences
            blink = Math.max(blink, b)
            joy = Math.max(joy, j)
            bend = Math.max(bend, f)
            for (const part of [
              m.head,
              m.attachments,
              m.jacket,
              m.band,
              ...m.arms.flatMap((a) => [a.lower, a.upper]),
            ])
              assert(part.matrixWorld.elements.every(Number.isFinite))
          }
          assert(blink > 0.8 && joy > 0.7 && bend > 0.55, name + ' ' + style)
          const geo = m.head.geometry
          if (!style) triangles += geo.index.count / 3
          assert.equal(geo.morphAttributes.position.length, 3)
          for (const attribute of [
            ...Object.values(geo.attributes),
            ...Object.values(geo.morphAttributes).flat(),
          ]) {
            assert.equal(attribute.count, geo.attributes.position.count)
            assert(attribute.array.every(Number.isFinite), name + ' ' + style)
          }
        }
      }
      console.log({ low, triangles })
    },
  )
test('a seated wave opens one hand, settles smoothly, then restores both grips', () => {
  for (const { id } of crew) {
    const rig = pilot(),
      m = rig.userData,
      car = driver(0)
    car.greetAt = 0
    let previous
    for (let i = 0; i < 120; i++) {
      animatePilot(rig, car, id, 0, i / 60, 1 / 60, true)
      const hand = m.arms[1].target
      if (previous) assert(hand.distanceTo(previous) < 0.085)
      previous = hand.clone()
      if (i === 36) assert(m.fingers.visible && hand.y > 1.12)
      assert(m.arms[0].target.y < 0.8)
    }
    assert(!m.fingers.visible)
    assert.equal(m.arms[0].target.y, 0.756)
    assert.equal(m.arms[1].target.y, 0.756)
  }
})
test('in the Suit tab a wave returns to the hips. Podium waves repeat independently', () => {
  for (const { id } of crew) {
    const rig = pilot(false, true),
      m = rig.userData,
      car = driver(0)
    car.greetAt = 0
    let previous
    for (let i = 0; i < 120; i++) {
      animatePilot(rig, car, id, 0, i / 60, 1 / 60, true)
      const hand = m.arms[1].target
      if (previous) assert(hand.distanceTo(previous) < 0.085)
      previous = hand.clone()
      if (i === 36) assert(m.fingers.visible && hand.y > 1.12)
      assert(m.arms[0].target.y < 0.58)
    }
    assert(!m.fingers.visible)
    for (const { target } of m.arms) {
      assert(target.y > 0.35 && target.y < 0.58)
      assert(Math.abs(target.x) > 0.28)
    }
    animatePilot(rig, car, id, 0, 1.95, 1 / 60, false, 0)
    assert(m.fingers.visible)
    animatePilot(rig, car, id, 0, 4, 1 / 60, false, 0)
    assert(!m.fingers.visible)
  }
})
