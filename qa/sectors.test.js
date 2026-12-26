import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { sectorStep, sectorLine, sectorState, approach } from '../src/dynamics.js'
import { sites, bridgeX, bridgeLength, gapLength, gapSide, lipHeight, cutStart } from '../src/sector-plan.js'
import { sectorArt } from '../src/sector-art.js'
import { selectCourse, L, road, limits, rampHeight, courseId, courses } from '../src/courses.js'
import { driver } from '../src/sim.js'
import { strike } from '../src/items.js'

test('lap guidance points to the safe lane at arrival and counts to the actual turn-in', () => {
  for (const { id } of courses) {
    selectCourse(id)
    const site = sites[id]
    const first = site.cut ? cutStart : site.d - (site.gap ? gapLength / 2 : 0)
    assert.equal(approach({ d: first - 31, v: 31 }, 19), null)
    for (const lap of [1, 2]) {
      const at = lap * L + first
      for (const v of [0, 19, 42]) {
        const next = (distance) => approach({ d: at - distance, v }, 51)
        assert.equal(next(150), null)
        assert.equal(next(-0.1), null)
        const cue = next(62)
        assert.equal(cue.distance, 62)
        assert.equal(cue.turn, first)
        assert.equal(cue.danger, !!(site.gap || site.reef || site.press))
        const eta = (site.d - first + 62) / Math.max(12, v)
        assert.equal(cue.x, sectorState(id, lap, 51 + eta).lane)
        assert.equal(next(1.4).distance, 2)
      }
    }
  }
})

const crossed = (lap, x, dt = 0.2, extra = {}, time = 0) => {
  const site = sites[courseId]
  const d = site.d + L * lap - (site.gap ? gapLength * 0.5 : 0)
  const c = Object.assign(driver(0), { d: d + dt, x, v: 30, lap, elapsed: time, ...extra })
  const notes = []
  sectorStep(c, d - dt, time, (m) => notes.push(m), strike)
  return c
}

test('a clear signed line for every changed sector on both late laps, independent of client frame rate', () => {
  for (const { id } of courses) {
    selectCourse(id)
    assert(!crossed(0, 3).stun)
    for (const lap of [1, 2])
      for (const t of [0, 1.27, 4, 8.9]) {
        const state = sectorState(id, lap, t)
        const a = crossed(lap, state.lane, 0.1, {}, t),
          b = crossed(lap, state.lane, 0.81, {}, t)
        assert.deepEqual([a.stun, a.boost, a.rise], [b.stun, b.boost, b.rise])
        assert(!a.stun)
        const at = sites[id].d + lap * L
        const [low, high] = limits(at)
        assert(state.lane > low && state.lane < high)
        assert(Number.isFinite(sectorLine(a, 1)))
        const notes = []
        sectorStep({ ...a, d: at - 86 }, at - 87.1, t, (m) => notes.push(m), strike)
        assert.deepEqual(notes, [state.label])
      }
  }
})
test('alpine snow moves off a third fast line, harbor takes off from the exact height of the leaf', () => {
  selectCourse(0)
  const d = sites[0].d
  assert.equal(limits(d)[0], -6.14)
  assert(limits(d + L)[0] < -11)
  assert(crossed(1, -9).boost > 0)
  assert(!crossed(0, -9).boost)
  selectCourse(1)
  for (const lap of [0, 1, 2]) {
    const f = sites[1].d + lap * L,
      h = lipHeight(lap)
    assert(Math.abs(rampHeight(f - bridgeLength * 0.5, bridgeX) - h * 0.5) < 1e-6)
    assert(Math.abs(rampHeight(f, bridgeX) - h) < 1e-6)
    assert.equal(crossed(lap, bridgeX).air, h)
    assert.equal(crossed(lap, 3).air, 0)
  }
})
test('partial breakaway becomes a half-width gap; hop, shield and bypass all work', () => {
  for (const id of [5, 11]) {
    selectCourse(id)
    const dir = gapSide(id)
    assert(!crossed(1, dir).stun)
    assert(crossed(2, dir).stun)
    const hit = crossed(1, 3 * dir)
    assert(hit.stun && hit.air && hit.slide * dir < 0)
    assert(!crossed(1, 3 * dir, 0.2, { shield: 1 }).stun)
    assert(!crossed(2, 4 * dir, 0.2, { hop: 0.21 }).stun)
    assert(!crossed(2, -dir * 4).stun)
  }
})
test('the foundry changes sides, and a manta can be passed underneath during ascent', () => {
  selectCourse(7)
  assert.equal(crossed(1, 3).reaction, 9)
  assert.equal(crossed(2, -3).reaction, 9)
  assert(!crossed(1, -3).stun)
  selectCourse(8)
  assert(crossed(2, 0).stun)
  assert(!crossed(2, 0, 0.1, {}, Math.PI / 0.77).stun)
})
test('all animated geometry stays finite and scene count is stable through lap switches and camera cuts', () => {
  for (const { id } of courses) {
    selectCourse(id)
    const scene = new T.Scene(),
      camera = new T.PerspectiveCamera()
    const tick = sectorArt(scene, id, true, () => new T.MeshBasicMaterial())
    let count
    for (const lap of [0, 1, 2, 0])
      for (const distance of [90, 69, 21, 0, -6]) {
        const d = sites[id].d + L * lap - distance
        camera.position.copy(road(d, 0, 2).p)
        tick(32.57, camera, false, d)
        scene.updateMatrixWorld()
        let meshes = 0
        scene.traverse((o) => {
          if (!o.isMesh) return
          assert(o.matrixWorld.elements.every(Number.isFinite))
          if (o.isInstancedMesh) assert(o.instanceMatrix.array.every(Number.isFinite))
          meshes++
        })
        count ??= meshes
        assert.equal(meshes, count)
        assert(meshes <= 30, id + ' excessive mesh count ' + meshes)
      }
    tick(23, camera, true, 0)
    assert(!scene.children[0].visible)
  }
})
