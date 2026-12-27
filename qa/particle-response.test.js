import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene, PerspectiveCamera, Object3D } from 'three'
import { impactEffects } from '../src/impacts.js'
import { airflow, effects } from '../src/effects.js'
import { driver } from '../src/sim.js'

function stage() {
  const scene = new Scene()
  const fx = impactEffects(scene, new PerspectiveCamera())
  return (props, compact = false, reduced = false, far = false) => {
    const c = Object.assign(driver(0), { v: 38 }, props)
    const before = JSON.stringify(c)
    fx.begin()
    fx.apply(new Object3D(), c, far, reduced, compact)
    fx.end()
    assert.equal(JSON.stringify(c), before)
    const active = scene.children.filter((b) => b.visible)
    for (const b of active) {
      assert(b.count <= b.instanceMatrix.count)
      assert(b.instanceMatrix.array.slice(0, b.count * 16).every(Number.isFinite))
    }
    return active.map((b) => ({
      count: b.count,
      transparent: b.material.transparent,
      matrices: b.instanceMatrix.array.slice(0, b.count * 16),
    }))
  }
}

test('landing haze replaces false crash sparks and excludes small hops', () => {
  const frame = stage()
  const landing = { landed: 0.19, hit: 0.039, boost: 1.2 }
  const [plume] = frame(landing)
  assert(plume.transparent)
  assert.equal(plume.count, 8)
  assert.equal(frame(landing, true)[0].count, 4)
  assert.equal(frame({ landed: 0.17, settle: 0.17 }).length, 0)
  assert.equal(frame({ ...landing, hit: 0.2 })[0].transparent, false)
  assert.equal(frame(landing, false, true).length, 0)
  assert.equal(frame(landing, false, false, true).length, 0)
})

test('impact fragments follow speed, stay above the road and replay deterministically', () => {
  const frame = stage()
  const hit = { hit: 0.157, slide: 4.1 }
  const [a] = frame(hit)
  assert.deepEqual(frame(hit)[0], a)
  assert.notDeepEqual(frame({ ...hit, v: 9 })[0], a)
  for (let tick = 1; tick <= 30; tick++) {
    for (const batch of frame({ ...hit, hit: tick / 120 })) {
      for (let i = 0; i < batch.count; i++) assert(batch.matrices[i * 16 + 13] >= 0)
    }
  }
})

test('clean release fans scale up for a linked exit and disappear on interruption', () => {
  const frame = stage()
  const clean = { boost: 1.2, exitPerfect: 0.39, exitTier: 2, chain: 1 }
  const link = { ...clean, chain: 2 }
  assert(frame(link)[0].count > frame(clean)[0].count)
  assert(frame(link, true)[0].count < frame(link)[0].count)
  for (const key of ['air', 'hop', 'stun']) assert.equal(frame({ ...link, [key]: 1 }).length, 0)
  assert.equal(frame(link, false, true).length, 0)
  assert.equal(frame({ ...link, exitPerfect: 0.1 }).length, 0)
})

test('high-speed airflow respects the existing line budget and reduced drift cues stay still', () => {
  const scene = new Scene()
  const wind = airflow(scene, new PerspectiveCamera())
  const [lines] = scene.children
  wind(1, 0, 0, 28)
  assert(!lines.visible)
  wind(1, 0, 0, 49)
  assert(lines.visible)
  const high = lines.geometry.drawRange.count
  wind(1, 1, 1, 49)
  assert(lines.geometry.drawRange.count > high)
  assert(lines.geometry.drawRange.count <= lines.geometry.attributes.position.count)
  wind(2, 0, 0, 0)
  assert(!lines.visible)
  const kart = new Object3D()
  const update = effects(kart, scene)
  const c = Object.assign(driver(0), { v: 41, tier: 2, drift: 1.2 })
  update(c, [c], 1, true)
  const spray = kart.children.find((child) => child.isLineSegments)
  const points = spray.geometry.attributes.position.array.slice()
  update(c, [c], 1.3, true)
  assert.deepEqual(spray.geometry.attributes.position.array, points)
  assert(spray.visible)
})
