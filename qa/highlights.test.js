import { test } from 'node:test'
import assert from 'node:assert/strict'
import { driver, L } from '../src/sim.js'
import { finishReel } from '../src/replay.js'
import { deflect, scoreHit, crush, powerTick, deck } from '../src/items.js'

test('a full roll lands upright, even between samples, and the flyby keeps one bearing', () => {
  const me = driver(0),
    reel = finishReel([me])
  for (let tick = 0; tick <= 420; tick++) {
    const t = tick / 120
    me.d = t * 31
    me.x = t < 2.65 ? 8 : -2
    me.trick = t < 2 ? Math.min(1, Math.max(0, (t - 1.26) / 0.68)) : 0
    me.air = t >= 1 && t < 2 ? Math.sin((t - 1) * Math.PI) : 0
    if (t === 2) me.stats.tricks++
    reel.record(t)
  }
  const jump = reel.clip('skill')
  let samples = 0
  for (let i = 1000; i >= 0; i--) {
    jump.seek(i / 1000)
    assert.equal(jump.side, -1)
    if (jump.time >= 1.95 && jump.time < 2) {
      assert(jump.cars[0].trick > 0.99)
      samples++
    }
    if (jump.time > 2) assert.equal(jump.cars[0].trick, 0)
  }
  assert(samples > 4)
})

test('a backwards cast retains direction and pose after scrubbing through an impact', () => {
  const me = driver(0),
    victim = driver(1)
  const cars = [me, victim],
    reel = finishReel(cars)
  me.item = 'bolt'
  victim.d = me.d - 5
  for (let i = 0; i <= 420; i++) {
    powerTick(me, { use: i === 240, rear: i === 240 }, 1 / 120, cars, () => {})
    reel.record(i / 120)
  }
  const battle = reel.clip('battle')
  assert(battle)
  battle.seek(0.9)
  battle.seek(0.82)
  assert.equal(battle.cars[0].gesture, -(deck.indexOf('bolt') + 1))
  assert(Math.abs(battle.cars[0].gestureTime - (0.73 - (battle.time - 2))) < 0.01)
  battle.seek(0)
  assert.equal(battle.cars[0].gestureTime, 0)
})

function buildRace(close = true) {
  const cars = Array.from({ length: 3 }, (_, i) => Object.assign(driver(i), { character: i, v: 30 }))
  const [me, front, second] = cars
  const reel = finishReel(cars)
  for (let tick = 0; tick <= 120 * 32; tick++) {
    const t = tick / 120
    for (const [i, finish] of [32, 12, close ? 12.26 : 15].entries()) {
      const car = cars[i]
      car.d = L * 3 - 30 * Math.max(finish - t, 0)
      if (t >= finish) car.done = finish
    }
    if (t === 4) me.stats.slides++
    if (t === 8) {
      second.reaction = crush
      scoreHit(me, second)
    }
    if (t === 9) second.reaction = 0
    if (t === 19) {
      me.stats.clean++
      me.chain = 3
      me.drift = 0
    }
    if (t === 24) me.stats.tricks++
    if (t === 28) me.reaction = deflect
    reel.record(t)
  }
  return { reel, me, front, second }
}

test('a close fight between two CPUs never loses a later player finish or their best switchback', () => {
  const { reel, me, front } = buildRace()
  assert.deepEqual(
    reel.highlights().map((event) => event.title),
    ['Photo finish', 'Switchback ×3', 'Giant smash', 'Your finish'],
  )
  const win = reel.clip()
  assert.equal(win.focus, 1)
  win.seek(1)
  assert.equal(win.time, front.done)
  assert(win.cars[0].d < me.d - 500)
  const mine = reel.clip('personal')
  assert.equal(mine.focus, 0)
  mine.seek(1)
  assert.equal(mine.time, me.done)
  assert.equal(mine.cars[0].done, me.done)
  assert.equal(reel.clip('battle').stamp, 8)
  assert.equal(reel.clip('skill').stamp, 19)
  assert(!reel.clip('missing'))
})

test('a runaway leader does not displace my finish from the primary replay', () => {
  const { reel, me } = buildRace(false)
  assert.equal(reel.clip().category, 'personal')
  const before = structuredClone(reel.highlights())
  me.done = 0
  me.stats.clean++
  me.chain = 6
  reel.record(120)
  assert.deepEqual(reel.highlights(), before)
})

test('scrubbing, pausing and independent copies do not mutate a live race', () => {
  const { reel, me } = buildRace()
  const skill = reel.clip('skill')
  const before = JSON.stringify(me)
  const untouched = reel.clip('skill')
  let last = -1
  for (let i = 0; i <= 100; i++) {
    skill.seek(i / 100)
    assert(skill.time > last)
    last = skill.time
    assert(Number.isFinite(skill.cars[0].d))
  }
  skill.seek(-8)
  assert.equal(skill.progress, 0)
  skill.seek(0.48)
  const d = skill.cars[0].d
  skill.paused = true
  assert(skill.sample(45))
  assert.equal(skill.cars[0].d, d)
  skill.cars[0].stats.hits++
  skill.cars[0].times.push(42)
  skill.cars[0].strikes[1]++
  skill.seek(10)
  assert.equal(skill.progress, 1)
  skill.seek(0.48)
  assert.equal(skill.cars[0].d, d)
  untouched.seek(0.48)
  assert.equal(untouched.cars[0].d, d)
  assert.notEqual(untouched.cars[0].stats.hits, skill.cars[0].stats.hits)
  skill.paused = false
  assert.equal(skill.sample(4.5), false)
  assert.equal(JSON.stringify(me), before)
})

test('an online slot with no active racer does not create a phantom photo finish', () => {
  const me = driver(0),
    offline = driver(1)
  offline.offline = true
  offline.d = L * 3 - 0.1
  const reel = finishReel([me, offline])
  assert.deepEqual(reel.highlights(), [])
  for (let tick = 0; tick < 600; tick++) reel.record(tick / 120)
  me.done = 5
  me.d = L * 3
  reel.record(5)
  assert.equal(reel.clip().photo, false)
  assert.deepEqual(
    reel.highlights().map((m) => m.category),
    ['finish'],
  )
})
