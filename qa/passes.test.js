import test from 'node:test'
import assert from 'node:assert/strict'
import { crew } from '../src/career.js'
import { driver, L } from '../src/sim.js'
import { finishReel } from '../src/replay.js'
import { animatePilot, pilot } from '../src/animation.js'

// Cross the lap seam at t=4, initially 10 m/s faster than the other kart.
function crossing(edit = () => {}) {
  const a = Object.assign(driver(0), { x: -1.3, v: 40, rival: 1 })
  const b = Object.assign(driver(1), { x: 1.3, v: 30, local: false })
  const film = finishReel([a, b])
  for (let tick = 0; tick <= 720; tick++) {
    const t = tick / 120
    a.d = L + (t - 4) * a.v
    b.d = L + (t - 4) * b.v
    if (edit(a, b, t) !== false) film.record(t)
  }
  return { a, b, film }
}
function pose(rig, car, t, stand = -1, reduced = false) {
  animatePilot(rig, car, car.character, 0, t, 0, false, stand, 0, false, 0, false, true, reduced)
  const m = rig.userData
  return [
    ...m.arms.flatMap((a) => a.target.toArray()),
    ...m.head.quaternion.toArray(),
    ...m.faceMotion.toArray(),
  ]
}

test('a nearby remote pass remembers both sides, replays backwards and resets at the next grid', () => {
  const { a, b, film } = crossing()
  assert(a.passAt > 4.1 && a.passAt < 4.2)
  assert.equal(a.passAt, -b.passAt)
  assert.deepEqual([a.passSide, b.passSide, a.passBy, b.passBy], [1, -1, 1, 0])
  const clip = film.clip('battle'),
    rig = pilot()
  assert.equal(clip.title, 'Rival pass')
  clip.seek(0.84)
  const [hero, rival] = clip.cars
  const gesture = pose(rig, hero, clip.time)
  assert(rig.userData.head.rotation.y < -1.8)
  assert.equal(hero.passAt, -rival.passAt)
  assert.equal(rival.passBy, 0)
  clip.seek(0)
  assert.equal(hero.passAt, 0)
  assert.equal(rival.passBy, -1)
  pose(rig, hero, clip.time)
  assert.equal(rig.userData.cheer, 0)
  clip.seek(0.84)
  assert.deepEqual(pose(rig, hero, clip.time), gesture)
  finishReel([a, b])
  assert.equal(a.passAt, 0)
  assert.equal(b.passBy, -1)
  assert(clip.cars[0].passAt > 0)
})

test('launch, jitter, teleports, disconnections, large gaps and lapped traffic cannot fake passes', () => {
  for (const edit of [
    (a, b, t) => (a.d = b.d + 10 * (t - 2)),
    (a, b, t) => (a.d = b.d + 0.84 * Math.sin(t * 12)),
    (a, b, t) => (a.d = b.d + 0.82 * (t - 4)),
    (a, b, t) => (a.d = b.d + (t < 4 ? -5 : 4)),
    (a, b, t) => {
      b.offline = t > 3.92 && t < 4.12
    },
    (a, b, t) => t < 3.9 || t > 4.22,
    (a, b, t) => (b.d = L + (t - 4) * 1.3),
    (a, b) => (b.done = 3.4),
    (a, b) => (b.trial = true),
    (a, b) => (b.x = 6),
    (a, b) => (b.d -= L),
    (a, b) => (b.hit = 0.13),
  ]) {
    const { a, b } = crossing(edit)
    assert.equal(a.passAt, 0, String(edit))
    assert.equal(b.passAt, 0, String(edit))
  }
})

test('opposing passes in a pack respect the cooldown and still work while spectating', () => {
  const player = Object.assign(driver(0), { done: 2 })
  const a = Object.assign(driver(1), { v: 35, x: 0, local: false })
  const b = Object.assign(driver(2), { v: 30, x: 2, local: false })
  const film = finishReel([player, a, b])
  const events = []
  for (let i = 0; i < 150; i++) {
    const t = i / 20
    b.d = t * b.v
    a.d = b.d + (t < 4.3 ? t - 4 : t < 5 ? 4.6 - t : (t - 6) * 0.4) * 10
    film.record(t)
    if (Math.abs(a.passAt) === t && t) events.push(Math.sign(a.passAt))
  }
  assert.deepEqual(events, [1, 1])
  assert.equal(player.passAt, 0)
})

test('a busy hand can join a beat late, never midway through an interrupted wave', () => {
  const { a, b, film } = crossing((a, b, t) => {
    a.drift = t < 4.32 ? 0.3 : 0
    b.gestureTime = t > 4.37 && t < 4.72 ? 0.41 : 0
  })
  assert(a.passStart > a.passAt && a.passStart <= a.passAt + 0.35)
  assert.equal(b.passStart, -1)
  assert.equal(film.clip('battle').stamp, a.passStart)
})

test('every driver has a different pass and loss, with one firm grip through the entire arc', () => {
  const rig = pilot()
  for (const sign of [-1, 1]) {
    const paths = new Set()
    for (const { id, name } of crew) {
      const side = id % 2 ? -1 : 1
      const c = Object.assign(driver(id), { v: 33, passAt: sign * 5, passSide: side })
      const [hand, grip] = side < 0 ? rig.userData.arms : [...rig.userData.arms].reverse()
      const path = []
      let previous
      for (let frame = 0; frame <= 75; frame++) {
        const values = pose(rig, c, 5 + frame / 60)
        assert(values.every(Number.isFinite), name)
        assert.deepEqual(grip.target.toArray(), [-side * 0.191, 0.756, -0.358])
        if (previous) assert(hand.target.distanceTo(previous) < 0.17, name + ' frame ' + frame)
        previous = hand.target.clone()
        if (frame % 6 === 0) path.push(...hand.target.toArray().map((n) => Math.round(n * 100)))
        if (frame === 20) assert(hand.target.y > 0.95 && side * rig.userData.head.rotation.y < -0.56, name)
      }
      assert.equal(hand.target.y, 0.756)
      paths.add(path.join(','))
    }
    assert.equal(paths.size, 17)
  }
})

test('steering, other actions and reduced motion take priority, and ranking alone does nothing', () => {
  const rig = pilot()
  const car = Object.assign(driver(0), { v: 34 })
  for (const rank of [4, 5, 3, 7]) animatePilot(rig, car, 0, 0, 8, 1 / 60, false, -1, rank)
  assert.equal(rig.userData.cheer, 0)
  assert.equal(rig.userData.faceMotion.y, 0)
  const cue = { passAt: 7.52, passSide: 1 }
  for (const action of [
    { steer: -1 },
    { gestureTime: 0.365, gesture: -1 },
    { parry: 0.36 },
    { chain: 2, exitPerfect: 0.24 },
    { drift: 0.4 },
    { air: 1, trick: 0.5 },
    { stun: 0.32 },
    { rail: 1 },
    { done: 7.8 },
    { offline: true },
  ]) {
    const busy = { ...car, ...action }
    assert.deepEqual(pose(rig, { ...busy, ...cue }, 8), pose(rig, busy, 8))
  }
  assert.deepEqual(pose(rig, { ...car, ...cue }, 8, -1, true), pose(rig, car, 8))
})

test('all seventeen podium entrances work before mastery and the runners-up recover', () => {
  const rig = pilot(false, true)
  const poses = new Set()
  for (const { id } of crew) {
    const car = Object.assign(driver(id), { gear: 1 })
    const jump = pose(rig, car, 0.79, 0)
    poses.add(jump.slice(0, 6).map((n) => Math.round(n * 100)).join(','))
    assert.equal(rig.userData.dance.weight, 1)
    car.gear = 4
    assert.deepEqual(pose(rig, car, 0.79, 0), jump)
    for (const stand of [1, 2]) {
      pose(rig, car, 0.61, stand)
      assert(rig.userData.faceMotion.y > 0.95)
      pose(rig, car, 1.36, stand)
      assert.equal(rig.userData.faceMotion.y, 0)
    }
    pose(rig, car, 0.79, 0, true)
    assert.equal(rig.userData.dance.weight, 0)
  }
  assert.equal(poses.size, 17)
})
