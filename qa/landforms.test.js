import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { L, road, branchWidth, selectCourse, courses } from '../src/courses.js'
import { formation, canopy, coralFan } from '../src/landforms.js'
import { scenery } from '../src/scenery.js'

test('new scenery has continuous, finite meshes and a bounded compact version', () => {
  const shapes = ['glacier', 'floe', 'karst', 'island', 'sponge', 'basalt'].map(
    (kind) => (compact) => formation(kind, compact),
  )
  for (const build of [...shapes, coralFan, canopy, (compact) => canopy(compact, true)]) {
    const desktop = build(false),
      phone = build(true)
    assert.ok(phone.index.count <= desktop.index.count)
    assert.ok(phone.index.count <= 360 * 3)
    for (const geom of [phone, desktop]) {
      const { position, normal, color, uv } = geom.attributes
      for (const attr of [position, normal, color, uv]) {
        assert.equal(position.count, attr.count)
        assert.ok(attr.array.every(Number.isFinite))
      }
      assert.ok(geom.index.array.every((i) => i < position.count))
      assert.ok(color.array.every((v) => v >= 0))
      assert.ok(geom.userData.range > 0)
      const point = new T.Vector3()
      for (let i = 0; i < normal.count; i++) assert.ok(point.fromBufferAttribute(normal, i).lengthSq() > 0.98)
    }
    assert.deepEqual(build(true).attributes.position.array, phone.attributes.position.array)
  }
})

// Exercise the actual map generators, including the track shoulder offsets and
// material batching contract. Probe the full driving line and shortcuts.
test('scenic meshes stay clear of racers on both layouts', (t) => {
  const old = globalThis.document
  t.after(() => {
    if (old) globalThis.document = old
    else delete globalThis.document
  })
  const noop = () => {}
  const gradient = () => ({ addColorStop: noop })
  const ctx = {
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(4 * w * h) }),
    createRadialGradient: gradient,
    createLinearGradient: gradient,
    putImageData: noop,
    fillRect: noop,
    fillText: noop,
    beginPath: noop,
    arc: noop,
    moveTo: noop,
    lineTo: noop,
    ellipse: noop,
    fill: noop,
  }
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
  const obj = new T.Object3D(),
    box = new T.Box3(),
    tri = new T.Triangle()
  for (const id of [2, 3, 4, 5, 6, 7, 8, 10, 11]) {
    selectCourse(id)
    const center = Array.from({ length: 200 }, (_, i) => road((i * L) / 200).p)
    const probes = []
    for (let d = 0; d < L; d += 1) {
      const left = road(d, -6 - branchWidth(d, -1)).p
      const right = road(d, 6 + branchWidth(d, 1)).p
      const bounds = new T.Box3().setFromPoints([left, right]).expandByScalar(0.51)
      bounds.max.y += 4
      probes.push({ d, bounds })
    }
    for (const compact of [true, false]) {
      let seed = 8974 + id * 479
      const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
      const bins = new Map()
      let placed = 0
      const label = courses[id].name + (compact ? ' (mobile)' : ' (desktop)')
      function instance(mat, x, y, z, pitch, yaw, w, h, l, shape, roll = 0, tint = null) {
        const key = mat.uuid + (shape?.uuid || '')
        if (bins.has(key))
          assert.equal(bins.get(key), tint != null, label + ' mixes tinted and untinted instances')
        bins.set(key, tint != null)
        assert.ok([x, y, z, pitch, yaw, w, h, l, roll].every(Number.isFinite), label)
        // Only test geometry introduced by this scenery pass. Older assets
        // include deliberate arches, hazards and signs above the road.
        if (!shape?.userData.relief && !shape?.userData.cascade) return
        placed++
        obj.position.set(x, y, z)
        obj.rotation.set(pitch, yaw, roll, 'YXZ')
        obj.scale.set(w, h, l)
        obj.updateMatrix()
        if (!shape.boundingBox) shape.computeBoundingBox()
        box.copy(shape.boundingBox).applyMatrix4(obj.matrix)
        const near = probes.filter(({ bounds }) => bounds.intersectsBox(box))
        if (!near.length) return
        const read = (v, i) =>
          v.fromBufferAttribute(shape.attributes.position, shape.index.getX(i)).applyMatrix4(obj.matrix)
        for (let i = 0; i < shape.index.count; i += 3) {
          read(tri.a, i)
          read(tri.b, i + 1)
          read(tri.c, i + 2)
          box.setFromPoints([tri.a, tri.b, tri.c])
          for (const { d, bounds } of near) {
            if (!bounds.intersectsBox(box)) continue
            for (let u = -6 - branchWidth(d, -1); u <= 6 + branchWidth(d, 1) + 0.01; u++) {
              const p = road(d, u, 1.9).p
              const probe = new T.Box3().setFromCenterAndSize(p, new T.Vector3(1.04, 4.2, 1.04))
              if (probe.intersectsTriangle(tri))
                assert.fail(label + ' at ' + d + ' m: ' + shape.name + ' reaches lane ' + u)
            }
          }
        }
      }
      function prop(mat, d, x, y, w, h, l, yaw = 0, pitch = 0, shape = null, roll = 0) {
        const side = Math.sign(x)
        const r = road(d, Math.abs(x) < 5.74 ? x : x + side * branchWidth(d, side), y)
        instance(mat, ...r.p.toArray(), r.pitch + pitch, r.yaw + yaw, w, h, l, shape, roll)
      }
      const materials = Object.fromEntries(
        ['tree', 'steel', 'rock', 'paint', 'grass', 'dark', 'orange', 'white', 'concrete', 'shortcutMat'].map(
          (name) => [name, new T.MeshStandardMaterial()],
        ),
      )
      scenery({
        scene: new T.Group(),
        center,
        random,
        prop,
        instance,
        compact,
        ...materials,
        plane: new T.PlaneGeometry(),
        boulder: new T.DodecahedronGeometry(0.5),
      })
      if (![3, 4, 7].includes(id)) assert.ok(placed > 0, label + ' missing scenery')
    }
  }
})
