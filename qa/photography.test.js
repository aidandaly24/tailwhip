import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DirectionalLight, Vector3 } from 'three'
import { courses } from '../src/courses.js'
import { profile, shutter, stabilizeSun } from '../src/photography.js'
import { pennant } from '../src/banners.js'

test('every course has a bounded lighting profile, with a dry desert and rainy harbor', () => {
  for (const { id } of courses) {
    const look = profile(id)
    assert.ok(Object.values(look).every(Number.isFinite))
    assert.ok(look.exposure > 0 && look.exposure < 1.3)
    assert.ok(look.bloom >= 0 && look.bloom <= 0.15)
    assert.ok(look.polish >= 0 && look.polish <= 1)
    assert.ok(look.mist >= 0 && look.mist < 0.3)
    assert.ok(look.shafts >= 0 && look.shafts <= 0.15)
    assert.ok(Object.isFrozen(look))
  }
  assert.ok(profile(1).polish > profile(9).polish)
  assert.equal(profile(4).mist, 0)
})

test('shutter opens with speed, stops in reduced motion, and stays within budget across refresh rates', () => {
  for (const dt of [0, 1 / 240, 1 / 120, 1 / 60, 1 / 24, 0.35]) {
    let last = 0
    for (let v = -20; v <= 100; v += 0.5) {
      const base = shutter(v, false, dt, false)
      const pushed = shutter(v, true, dt, false)
      assert.ok(base >= last && base <= pushed && pushed <= 0.44)
      if (v <= 8) assert.equal(pushed, 0)
      assert.equal(shutter(v, true, dt, true), 0)
      last = base
    }
  }
})

test('shadow snapping preserves light direction and the simulation focus at any grid location', () => {
  const sun = new DirectionalLight()
  const key = new Vector3(46, 36, -38)
  const right = new Vector3().crossVectors(new Vector3(0, 1, 0), key).normalize()
  const up = new Vector3().crossVectors(key, right).normalize()
  for (const scale of [1024, 2048]) {
    sun.shadow.mapSize.setScalar(scale)
    sun.shadow.camera.left = -23
    sun.shadow.camera.right = 23
    const unit = 46 / scale
    for (let i = -300; i <= 300; i++) {
      const focus = Object.freeze(new Vector3(i, 16 * Math.sin(i), Math.cos(i) * 235))
      stabilizeSun(sun, focus)
      const p = sun.target.position
      assert.ok(p.distanceTo(focus) < unit)
      for (const axis of [up, right]) {
        const texel = p.dot(axis) / unit
        assert.ok(Math.abs(texel - Math.round(texel)) < 1e-8)
      }
      assert.ok(sun.position.clone().sub(p).distanceTo(key) < 1e-10)
    }
  }
})

test('banner seam stays anchored, remains bounded, and resets on time cuts and reduced motion', () => {
  for (const compact of [true, false]) {
    const { mesh, update } = pennant(compact)
    const pos = mesh.attributes.position
    let peak = 0
    for (let f = 0; f <= 1200; f++) {
      update(f / 30, false)
      for (let i = 0; i < pos.count; i++) {
        const z = Math.abs(pos.getZ(i))
        if (pos.getY(i) === 0) assert.equal(z, 0)
        peak = Math.max(peak, z)
      }
    }
    assert.ok(peak > 0.01 && peak < 0.22)
    for (const [t, still] of [[0, false], [0.1, true], [19, false]]) {
      update(t, still)
      for (let i = 0; i < pos.count; i++) assert.equal(Math.abs(pos.getZ(i)), 0)
    }
  }
})
