import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Object3D, Vector3, Triangle, Box3 } from 'three'
import { L, road, branchWidth, selectCourse } from '../src/courses.js'
import { districts } from '../src/districts.js'

// Test the actual scenery placements. A stray arch pillar can block the
// sightline through a corner even though it has no physics collider.
for (const compact of [true, false])
  test('Redrock keeps the circuit and shortcuts clear (' + (compact ? 'phone' : 'desktop') + ')', (t) => {
    const before = globalThis.document
    t.after(() => {
      if (before) globalThis.document = before
      else delete globalThis.document
    })
    globalThis.document = {
      createElement: () => ({
        getContext: () => ({
          createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
          putImageData() {},
        }),
      }),
    }
    selectCourse(9)
    let seed = 8974 + 9 * 479
    const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
    const path = Array.from({ length: 320 }, (_, i) => {
      const d = (i * L) / 320
      return [road(d).p, Math.max(branchWidth(d, -1), branchWidth(d, 1))]
    })
    const clear = (p, r = 1) => path.every(([q, w]) => (q.x - p.x) ** 2 + (q.z - p.z) ** 2 > (8 + r + w) ** 2)
    // Cover the driving surface and the air above it in one-metre steps.
    const sections = []
    for (let d = 0; d < L; d++) {
      const probes = [],
        bounds = new Box3()
      for (let x = -6 - branchWidth(d, -1); x <= 6 + branchWidth(d, 1) + 0.001; x += 1) {
        const p = road(d, x).p
        const probe = new Box3(
          new Vector3(p.x - 0.55, p.y - 0.25, p.z - 0.55),
          new Vector3(p.x + 0.55, p.y + 4, p.z + 0.55),
        )
        bounds.union(probe)
        probes.push([d, probe])
      }
      sections.push({ bounds, probes })
    }
    let instances = 0
    const obj = new Object3D(),
      box = new Box3(),
      tri = new Triangle()
    function instance(mat, x, y, z, pitch, yaw, w, h, l, shape, roll = 0) {
      instances++
      obj.position.set(x, y, z)
      obj.rotation.set(pitch, yaw, roll, 'YXZ')
      obj.scale.set(w, h, l)
      obj.updateMatrix()
      if (!shape.boundingBox) shape.computeBoundingBox()
      box.copy(shape.boundingBox).applyMatrix4(obj.matrix)
      const close = sections
        .filter(({ bounds }) => bounds.intersectsBox(box))
        .flatMap(({ probes }) => probes.filter(([, probe]) => probe.intersectsBox(box)))
      if (!close.length) return
      const {
        index,
        attributes: { position },
      } = shape
      const get = (p, i) => p.fromBufferAttribute(position, index.getX(i)).applyMatrix4(obj.matrix)
      for (let k = 0; k < index.count; k += 3) {
        get(tri.a, k)
        get(tri.b, k + 1)
        get(tri.c, k + 2)
        box.setFromPoints([tri.a, tri.b, tri.c])
        for (const [d, probe] of close)
          if (probe.intersectsBox(box) && probe.intersectsTriangle(tri))
            assert.fail('Scenery at ' + x + ', ' + z + ' reaches the road at ' + d + ' m')
      }
    }
    districts({ id: 9, random, clear, compact, instance })
    assert.ok(instances > 150)
  })
