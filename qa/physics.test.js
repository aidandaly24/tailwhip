import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { advance, cpu, driver, collide } from '../src/sim.js'
import { powerTick, strike, netFields } from '../src/items.js'
import { courses, L, selectCourse, ramps, shortcuts, hazards, hazardAt } from '../src/courses.js'
import { weapons } from '../src/weapons.js'

const dt = 1 / 120,
  silent = () => {}
function step(c, keys, duration, cars = [c]) {
  for (let j = 0; j < Math.round(duration / dt); j++) advance(c, keys, dt, c.elapsed + dt, silent, cars)
}
function kart(x = 0, d = 0, v = 0) {
  return Object.assign(driver(0), { d, x, v })
}
function cast(c, cars, item) {
  c.item = item
  c.heldUse = false
  powerTick(c, { use: true }, dt, cars, silent)
}

test('all circuits require steering, recover from a rail, and support item-free time trials', () => {
  for (let course = 0; course < courses.length; course++) {
    selectCourse(course)
    for (const touch of [false, true]) {
      const c = driver(0, 0, 5)
      step(c, { gas: true, touch }, 42)
      assert(c.blocked && c.rail && c.v === 0, 'steering required on course ' + course)
      step(c, { gas: true, steer: -c.rail, touch }, 0.6)
      assert(!c.blocked && c.v > 3)
    }
    const c = driver(0)
    c.trial = true
    for (let i = 1; i < 120 * 180 && !c.done; i++) advance(c, cpu(c, c.d, 1), dt, i * dt)
    assert(c.done > 70 && c.done < 180)
    assert.equal(c.stats.pickups, 0)
    assert(c.stats.pads)
    if (course === 4) assert(c.stats.tricks)
    assert.equal(c.times.length, 3)
  }
  selectCourse(0)
})
test('drift hop, countersteering and three charge tiers', () => {
  const times = []
  for (const [sec, tier] of [
    [0.55, 1],
    [1.05, 2],
    [1.91, 3],
  ]) {
    const c = kart(-3, 705, 24)
    const input = { drift: true, steer: 0.24 }
    step(c, input, 0.11)
    assert(c.hop > 0.11)
    step(c, input, sec - 0.11)
    assert.equal(c.tier, tier)
    assert.equal(c.hop, 0)
    step(c, {}, dt)
    assert.equal(c.stats.slides, 1)
    times.push(c.boost)
  }
  assert(times[0] > 0 && times[0] < times[1] && times[1] < times[2])
  const c = kart(0, 1, 23)
  step(c, { gas: true, drift: true }, 0.9)
  assert.equal(c.tier, 0)
})
test('gravity, well timed trick, and momentum carry through takeoff and landing', () => {
  const times = []
  for (const i of [0, 4]) {
    selectCourse(i)
    const r = ramps[0],
      c = kart(r.x, r.d - 0.1, 29)
    step(c, { gas: true }, dt)
    assert(c.air > 0.5 && c.rise > 0)
    step(c, { trick: true }, dt)
    assert(c.trick > 0)
    while (c.air && c.elapsed < 3) step(c, { gas: true }, dt)
    assert(c.boost > 0 && c.stats.tricks === 1 && c.landed > 0)
    times.push(c.elapsed)
  }
  assert(times[1] > times[0] * 1.4)
  selectCourse(0)
})
test('shortcut gives actual distance advantage and counts only once per entry', () => {
  const r = shortcuts[0],
    d = r.start + 41
  const a = kart(r.side * 8, d, 27),
    b = kart(0, d, 27)
  step(a, { gas: true }, 0.35)
  step(b, { gas: true }, 0.35)
  assert.equal(a.stats.shortcuts, 1)
  assert(a.d > b.d + 1)
})
test('a timed hazard strikes the occupied lane but a jump clears it', () => {
  const h = hazards[0],
    p = hazardAt(h, dt)
  const a = kart(p.x, h.d - 0.1, 27),
    b = kart(p.x, h.d - 0.1, 27)
  b.air = 1.7
  step(a, {}, dt)
  step(b, {}, dt)
  assert(a.stun && !b.stun)
})
test('slipstream builds in a wake, ends off-line and releases a boost', () => {
  const a = kart(0, 0, 21),
    b = kart(0, 8, 22)
  for (let i = 0; i < 120; i++) {
    step(a, { gas: true }, dt, [a, b])
    step(b, { gas: true }, dt, [a, b])
  }
  assert(a.boost && !b.boost && a.stats.drafts === 1)
})
test('heavier kart redirects the lighter kart, giant impacts and airborne avoidance', () => {
  const a = kart(0, 0, 21),
    b = kart(1.36, 0, 22)
  a.character = 9
  b.character = 2
  a.slide = 6
  collide(a, b)
  assert(b.slide > 6 - a.slide)
  a.giant = 4
  b.air = 2
  collide(a, b)
  assert(!b.stun)
  b.air = 0
  collide(a, b)
  assert(b.stun)
})
test('the seeker is delayed and a late sidestep can dodge it', () => {
  for (const dodge of [true, false]) {
    const a = kart(),
      b = driver(1)
    b.x = 0
    b.d = 21
    cast(a, [a, b], 'missile')
    assert(!b.stun && a.shot === 1)
    for (let i = 0; i < 70; i++) {
      if (dodge && a.shotD > 11) b.x = 3
      powerTick(a, {}, dt, [a, b], silent)
    }
    assert.equal(!b.stun, dodge)
    assert.equal(a.attackSeq, dodge ? 0 : 1)
  }
})
test('ricochet bounces and both traps can be avoided or triggered', () => {
  const c = kart(5.5),
    r = driver(1)
  r.d = -12
  cast(c, [c, r], 'bounce')
  for (let i = 0; i < 13; i++) powerTick(c, {}, dt, [c, r], silent)
  assert(c.shotVX < 0)
  for (const item of ['mine', 'oil']) {
    const a = kart(0, 20),
      b = driver(1)
    b.x = 3
    b.d = 18.5
    cast(a, [a, b], item)
    powerTick(a, {}, dt, [a, b], silent)
    assert(!b.stun && !b.iced)
    b.x = 0
    powerTick(a, {}, dt, [a, b], silent)
    assert(item === 'mine' ? b.stun : b.iced)
    assert.equal(a.shot, 0)
  }
})
test('hold a guard until contact or release to send it backward', () => {
  const a = kart(),
    b = driver(1)
  cast(a, [a, b], 'guard')
  assert(a.guard)
  strike(a, 1)
  assert(!a.stun && !a.guard)
  cast(a, [a, b], 'guard')
  powerTick(a, {}, dt, [a, b], silent)
  assert(a.shotV < 0 && a.shot === 5 && !a.guard)
})
test('portal crosses a lap correctly, theft transfers a held item, grapple locks only ahead, frost limits grip', () => {
  const a = kart(0, L - 13, 19),
    b = driver(1)
  b.d = L + 21
  a.elapsed = 30
  cast(a, [a, b], 'portal')
  step(a, { gas: true }, dt, [a, b])
  assert(a.d > L && a.lap === 1)
  b.item = 'giant'
  cast(a, [a, b], 'magnet')
  assert(a.item === 'giant' && !b.item)
  cast(a, [a, b], 'hook')
  step(a, {}, dt, [a, b])
  assert(a.tether === 2 && a.boost)
  cast(a, [a, b], 'freeze')
  assert(b.iced && b.v < 1)
})
test('local owner emits attack once, without writing remote state', () => {
  const a = kart(),
    b = driver(1)
  b.local = false
  b.slot = 7
  a.slot = 2
  cast(a, [a, b], 'pulse')
  assert(!b.stun)
  assert.equal(a.attackSeq, 1)
  assert.equal(a.mask, 128)
  for (const key of netFields) assert(Number.isFinite(a[key]))
})
test('all projectile poses are finite and all effects clear when returning to menu', () => {
  const scene = new T.Scene(),
    display = weapons(scene),
    cars = [driver(0), driver(1)]
  for (let shot = 1; shot <= 5; shot++) {
    Object.assign(cars[0], {
      shot,
      shotD: 1,
      shotX: 0.8,
      blink: 0.38,
      iced: 1,
      tether: 2,
      effect: 6,
      castTime: 1.43,
      mask: 2,
    })
    display(cars, 0.36)
    scene.updateMatrixWorld()
    let count = 0
    scene.traverseVisible((o) => {
      assert(o.matrixWorld.elements.every(Number.isFinite))
      if (o.isMesh || o.isLine) count++
    })
    assert(count >= 5)
  }
  display([], 0)
  assert(scene.children.every((o) => !o.visible))
})

test('class ratings change acceleration, top speed and grip', () => {
  const light = kart(),
    heavy = kart()
  light.character = 2
  heavy.character = 9
  step(light, { gas: true }, 0.9)
  step(heavy, { gas: true }, 0.9)
  assert(light.v > heavy.v)
  for (const c of [light, heavy]) {
    c.v = 36
    c.trial = true
    step(c, { gas: true }, 0.85)
  }
  assert(heavy.v > light.v)
  const high = kart(0, 0, 20),
    low = kart(0, 0, 20)
  high.character = 4
  low.character = 9
  for (const c of [high, low]) step(c, { steer: 0.7 }, 0.3)
  assert(high.x > low.x)
})
test('giant contact only applies to local victims', () => {
  const a = driver(0),
    b = driver(1)
  b.local = false
  b.giant = 5
  b.d = a.d
  b.x = a.x + 1
  const prior = structuredClone(b)
  collide(a, b)
  assert.equal(a.stun, 0.64)
  assert.deepEqual(b, prior)
})

if (process.env.KART_BENCH)
  test('eight active drivers, two fixed ticks per 60Hz frame', () => {
    let seed = 241988
    const random = Math.random
    Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    try {
      const cars = Array.from({ length: 8 }, (_, i) => driver(i))
      const timings = []
      for (let frame = 0; frame < 60 * 100; frame++) {
        const t = performance.now()
        for (let half = 0; half < 2; half++) {
          const j = frame * 2 + half
          for (const c of cars) advance(c, cpu(c, cars[0].d, 1), dt, j / 120, undefined, cars)
          for (const a of cars) for (const b of cars) if (a.i < b.i) collide(a, b)
        }
        const ms = performance.now() - t
        if (frame >= 240) timings.push(ms)
      }
      timings.sort((a, b) => a - b)
      const pt = (n) => timings[Math.floor(timings.length * n)]
      console.log('Simulation-only ms per frame', {
        median: pt(0.5),
        p95: pt(0.95),
        p99: pt(0.99),
        mean: timings.reduce((a, b) => a + b, 0) / timings.length,
      })
    } finally {
      Math.random = random
    }
  })

test('side hops work on touch and keyboard with consistent displacement at different tick rates', () => {
  for (const touch of [false, true])
    for (const side of [-1, 1]) {
      const displacements = []
      for (const hz of [30, 60, 120, 240]) {
        const c = kart(0, 5, 30)
        let peak = 0,
          landed = false
        for (let i = 0; i < hz * 0.5; i++) {
          const tap = i === 0
          advance(c, { gas: true, steer: tap ? side : 0, drift: tap, touch }, 1 / hz, i / hz)
          peak = Math.max(c.hop, peak)
          landed ||= c.landed > 0
        }
        assert(peak > 0.245 && peak <= 0.256 && landed)
        assert.equal(c.hop, 0)
        assert.equal(c.hopDir, 0)
        assert(c.x * side > 1.8 && c.x * side < 2.6)
        assert(c.v > 30 && c.stats.slides === 0)
        displacements.push(c.x)
      }
      assert(Math.max(...displacements) - Math.min(...displacements) < 0.11)
    }
})
test('side hops respect momentum, held drift, cooldown and guard rails', () => {
  const a = kart(-3, 0, 25),
    b = kart(-3, 0, 25)
  b.slide = -2.7
  for (const c of [a, b]) step(c, { drift: true, steer: 1, gas: true }, 0.2)
  assert(a.x > b.x + 0.3)
  step(a, { drift: true, steer: 0.28, gas: true }, 0.36)
  assert(!a.hop && a.drift > 0.42 && a.tier)
  step(a, { gas: true }, dt)
  assert(a.boost > 0)
  step(a, { gas: true, drift: true, steer: -1 }, dt)
  assert.equal(a.hop, 0)
  const wall = kart(5.89, 0, 28)
  step(wall, { gas: true, drift: true, steer: 1 }, 0.3)
  assert(wall.x <= 6.14 && wall.v < 28)
  const chord = kart(0, 0, 25)
  step(chord, { drift: true }, 0.05)
  const height = chord.hop
  step(chord, { steer: -1 }, dt)
  assert.equal(chord.hopDir, -1)
  assert(chord.hop - height < 0.06)
})
test('timed lateral takeoffs clear traps and seeker paths, late attempts take damage', () => {
  for (const item of ['mine', 'oil', 'missile'])
    for (const timely of [true, false]) {
      const c = kart(0, 0, 30)
      const a = Object.assign(driver(1), { x: 0, d: item === 'missile' ? -12 : 7.4, item })
      const cars = [a, c]
      for (let i = 0; i < 60; i++) {
        const tap = i === (timely ? 0 : 38)
        powerTick(a, { use: i === 0 }, dt, cars, silent)
        advance(c, { gas: true, steer: tap ? 1 : 0, drift: tap }, dt, i * dt, silent, cars)
      }
      assert.equal(!!a.attackSeq, !timely, item)
    }
})
