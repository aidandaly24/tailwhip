import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  courseId,
  selectCourse,
  courses,
  road,
  bend,
  L,
  hazards,
  ramps,
  pads,
  gates,
  hazardAt,
  limits,
  shortcuts,
  rampHeight,
  wetness,
} from '../src/courses.js'

test('twelve distinct connected loops, unique sectors and lane geometry', () => {
  const shapes = new Set()
  try {
    for (const course of courses) {
      selectCourse(course.id)
      assert.equal(courseId, course.id)
      assert.equal(course.length, L)
      assert(3 * L < 6500 && L > 900)
      assert(road(0).p.distanceTo(road(L).p) < 1e-6)
      const points = Array.from({ length: 300 }, (_, i) => road((L * i) / 300).p)
      shapes.add(JSON.stringify(points.slice(69, 82)))
      for (let j = 0; j < points.length; j++) {
        const d = (L * j) / 300
        assert(Math.abs(bend(d)) < 0.069, course.name + ' bend at ' + d)
        assert(Math.abs(road(d).pitch) < 0.36, course.name + ' pitch at ' + d)
        assert(Math.abs(road(d, 4.2).p.distanceTo(road(d).p) - 4.2) < 1e-5)
        for (let k = j + 11; k < points.length + j - 11; k++) {
          const next = points[k % points.length]
          assert(
            Math.hypot(points[j].x - next.x, points[j].z - next.z) > 18,
            course.name + ' overlap at ' + j + '/' + k,
          )
        }
      }
      for (const { start, end, side } of shortcuts) {
        assert(end - start > 96)
        const [a, b] = limits((start + end) / 2)
        assert.deepEqual(limits(end + 1), [-6.14, 6.14])
        assert(side === 1 ? b > 13 : a < -13)
        assert.deepEqual(limits(start + 8), limits(start + 8 + L))
      }
    }
    assert.equal(shapes.size, 12)
  } finally {
    selectCourse(0)
  }
})
test('weather, jumps, pickups and dynamic hazards match the selected loop', () => {
  const themes = new Set()
  try {
    for (const course of courses) {
      selectCourse(course.id)
      for (const entry of [...gates, ...hazards, ...pads]) {
        assert(entry.d > 0 && entry.d < L)
        assert(Math.abs(entry.x) < 6)
      }
      assert.equal(gates.length, 28)
      assert.equal(ramps.length, [2, 4, 11].includes(courseId) ? 2 : 1)
      assert.equal(ramps.filter((r) => r.side).length, 1)
      for (const r of ramps) {
        assert(r.d > 0 && r.d < L)
        if (r.side) {
          assert(Math.abs(r.x) - r.w / 2 > 6.65)
          assert.equal(rampHeight(r.d - 3, 0), 0)
          for (const d of [r.d - 6, r.d, r.d + 28]) {
            const [lo, hi] = limits(d)
            assert(r.x - r.w / 2 > lo && r.x + r.w / 2 < hi)
          }
        }
        assert(Math.abs(rampHeight(r.d - 3, r.x) - 0.3) < 1e-5)
        assert(Math.abs(rampHeight(r.d - 3 + L, r.x) - 0.3) < 1e-5)
        assert.equal(rampHeight(r.d - 3, r.x + r.w), 0)
      }
      for (const h of hazards) {
        themes.add(h.kind)
        const samples = []
        for (let i = 0; i < 64; i++) {
          const state = hazardAt(h, i * 0.25)
          assert.equal(hazardAt(h, i * 0.25).x, state.x)
          assert(Math.abs(state.x) <= 5.5 && state.w > 2 && state.w < 6)
          assert(wetness(i * 0.25) >= 0 && wetness(i * 0.25) <= 1)
          samples.push(state)
        }
        assert(samples.some((s) => s.active))
        assert(samples.some((s) => s.level !== samples[0].level || s.x !== samples[0].x))
      }
    }
    assert.equal(themes.size, 12)
  } finally {
    selectCourse(0)
  }
})
