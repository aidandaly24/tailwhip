import assert from 'node:assert/strict'
import test from 'node:test'
import { driver, advance } from '../src/sim.js'
import { recipes, fusion } from '../src/fusion.js'
import { strike, powerTick } from '../src/items.js'
import { trace, surf } from '../src/lines.js'
import { board, switchSite, hitSupport, runSwitch, nextSwitch, tow } from '../src/switches.js'
import { selectCourse, limits, L } from '../src/courses.js'
import { pack, unpackExtra } from '../src/packet.js'
import { clean } from '../server/packets.js'
import { profile, newCup, encodeSave, decodeSave } from '../src/career.js'
import { rivals, difficulty } from '../src/difficulty.js'
const noop = () => {}
const make = (index = 0, p = {}) => Object.assign(driver(index), { d: 100, x: 0, v: 30 }, p)
const tick = (c, keys = {}, cars = [c], dt = 1 / 120) => powerTick(c, keys, dt, cars, noop)
const release = (steer, window = 0.25, fields = {}) => {
  const c = make(0, { drift: 1, tier: 2, driftDir: 1, exitWindow: window, heldDrift: true, ...fields })
  const o = make(1, { x: -2.8, d: 99 })
  advance(c, { steer, gas: true }, 1 / 120, 6, noop, [c, o])
  return [c, o]
}
test('A charged outward flick redirects momentum, shoves once and deflects an incoming shot', () => {
  const [c, o] = release(-1)
  assert.ok(c.whip > 0 && c.whipDir === -1 && c.slide < 0 && o.slide < 0)
  assert.equal(c.stats.taps, 1)
  assert.equal(strike(c, 3, o), false)
  assert.equal(c.stats.saves, 1)
  assert.equal(c.stun, 0)
  const [normal] = release(0.04),
    [early] = release(-1, 0),
    [correcting] = release(-1, 0, { counterAge: 0.6 })
  assert.ok(c.v > normal.v)
  assert.equal(normal.stats.clean, 1)
  assert.equal(normal.whip, 0)
  assert.ok(early.v < correcting.v && early.whiff)
  assert.equal(correcting.whip, 0)
  const [trial, rival] = release(-1, 0.25, { trial: true })
  assert.equal(trial.paint, 0)
  assert.equal(rival.slide, 0)
})
test('All eight reversible recipes leave single powers and swaps intact, and consume exactly two items', () => {
  for (const [i, [a, b]] of recipes.entries()) {
    for (const [item, reserve] of [
      [a, b],
      [b, a],
    ]) {
      const c = make(0, { item, reserve })
      const o = make(1, { d: 113 })
      assert.equal(fusion(c), i + 1)
      tick(c, { swap: true }, [c, o])
      assert.equal(c.item, reserve)
      assert.equal(c.reserve, item)
      tick(c, { fuse: true }, [c, o])
      assert.equal(c.fusionID, i + 1)
      assert.equal(c.item, null)
      assert.equal(c.reserve, null)
      assert.equal(c.stats.uses, 2)
      assert.equal(c.stats.fusions, 1)
      if (i === 0) assert.ok(c.fireTime && c.boost)
      if (i === 1) {
        assert.equal(strike(c, 2, o), false)
        tick(c, {}, [c, o])
        assert.equal(c.shot, 1)
        assert.equal(c.counter, 0)
        assert.equal(c.stats.saves, 1)
      }
      if (i === 2) {
        assert.ok(c.tether)
        o.d = 101
        tick(c, {}, [c, o])
        assert.ok(!c.tether && c.v > 35 && c.boost > 1.6)
      }
      if (i === 3) {
        o.d = c.iceD
        tick(o, {}, [c, o])
        assert.ok(o.iced)
      }
      if (i === 4) assert.ok(c.shot === 4 && c.shotD === 123)
      if (i === 5) {
        assert.equal(strike(c, 3, o), false)
        assert.ok(c.boost && c.vortex && c.shield)
      }
      if (i === 6) assert.ok(c.giant && c.stampede && c.boost)
      if (i === 7) assert.ok(o.iced && c.wave)
      const packet = pack(c)
      assert.deepEqual(clean(packet), packet)
      assert.equal(clean([...packet.slice(0, -1), 1e4]), null)
    }
  }
  const c = make(0, { item: 'nitro', reserve: 'bolt' })
  tick(c, { fuse: true })
  assert.equal(c.item, 'nitro')
  assert.equal(c.reserve, 'bolt')
})
test('Follow a different driver to charge a boost. Fire, expired lines, teleports and solo trials do not count', () => {
  const lead = make(0, { paint: 1 }),
    chase = make(1, { d: 98 }),
    cars = [lead, chase]
  const step = (c) => surf(c, cars, 1 / 60, noop, strike, noop)
  for (let i = 0; i < 54; i++) {
    lead.d += 0.56
    trace(lead, 1 / 60)
    chase.d = lead.d - 2.4
    step(lead)
    step(chase)
  }
  assert.equal(lead.stats.surfs, 0)
  assert.equal(chase.stats.surfs, 1)
  lead.d += 30
  trace(lead, 1 / 60)
  const skip = make(2, { d: lead.d - 14 })
  step(skip)
  assert.equal(skip.surfCharge, 0)
  lead.fireTime = 1
  trace(lead, 1 / 60)
  lead.d += 2
  trace(lead, 1 / 60)
  skip.d = lead.d - 1
  step(skip)
  assert.ok(skip.iced)
  lead.paint = lead.fireTime = 0
  trace(lead, 3)
  assert.equal(lead.line.length, 0)
  const packet = pack({ ...lead, paint: 0.86 })
  const other = make(3)
  unpackExtra(other, packet, 0.1, 0.02, [other], false)
  assert.equal(other.paint, 0.76)
  const trial = make(4, { trial: true })
  unpackExtra(trial, packet, 0.1, 0.02, [trial], true)
  assert.equal(trial.paint, 0)
})
test('Each circuit has a reachable five-second switch, racing and spectator state match, competitive layouts remain fixed', () => {
  for (let id = 0; id < 12; id++) {
    selectCourse(id)
    const s = switchSite()
    const c = make(0, { d: s.d + 0.1, x: s.x })
    const [lo, hi] = limits(c.d)
    assert.ok(c.x >= lo && c.x <= hi)
    assert.ok(nextSwitch({ ...c, d: s.d - 18 }))
    runSwitch(c, s.d - 0.1, noop)
    assert.equal(c.switchTime, 5)
    const trial = make(1, { trial: true, d: s.d + 0.1, x: s.x })
    runSwitch(trial, s.d - 0.1, noop)
    assert.equal(board(trial, [trial, c]), 0)
    const peer = make(2)
    unpackExtra(peer, pack(c), 0.25, 1 / 60, [peer], false)
    assert.equal(board(peer, [peer]), 4.75)
    if (id === 0) {
      assert.ok(limits(s.end, c.openTime)[0] < -10)
      assert.equal(limits(s.end)[0], -6.14)
      const shot = make(2, { shot: 4, shotV: 60, shotD: s.d + 0.1, shotX: s.x })
      hitSupport(shot, s.d - 0.1, noop)
      assert.ok(shot.switchTime && !shot.shot)
    }
    if (id === 2) assert.ok(tow(c) && c.heliPull)
    if (id === 6) {
      c.d = s.end + 0.1
      runSwitch(c, s.end - 0.1, noop)
      assert.ok(c.warp)
    }
    assert.ok(s.d > 0 && s.d < L)
  }
  selectCourse(0)
})
test('All five difficulty IDs survive full save and cup round trips with legacy Pro and Trial columns intact', () => {
  const records = Array.from({ length: 12 }, (_, i) =>
    Array.from({ length: 6 }, (_, j) => 120 + i + j * 0.1157891211),
  )
  const p = profile({ records })
  for (const { id } of rivals) {
    const a = newCup(0, 0, id)
    const raw = encodeSave(p, { character: 0, color: 0 }, [120, 119, 112], a)
    const result = decodeSave(raw)
    assert.equal(result.active.level, id)
    assert.deepEqual(result.career.records, p.records)
  }
  assert.equal(difficulty(2).name, 'Pro')
  assert.equal(difficulty(2).column, 2)
  assert.deepEqual(
    rivals.map((r) => r.column),
    [0, 1, 4, 2, 5],
  )
  assert.equal(new Set(rivals.map((r) => r.pace)).size, 5)
})
