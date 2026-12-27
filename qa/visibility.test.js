import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  Mesh,
  MeshStandardMaterial,
  InstancedMesh,
  Group,
  Matrix4,
  Vector3,
  BufferGeometry,
  Float32BufferAttribute,
  BoxGeometry,
  Color,
} from 'three'
import { roadsideBatch, roadSurface, blocksChase } from '../src/visibility.js'
import { tireLights } from '../src/traction.js'
import { batchArms, pilot, animatePilot } from '../src/animation.js'
import { driver } from '../src/sim.js'
const view = { intersectsSphere: (s) => s.center.x > 0, intersectsBox: (b) => b.min.x > 0 }
const shadow = { intersectsSphere: (s) => s.center.x < 0, intersectsBox: (b) => b.max.x < 0 }

test('the chase camera keeps a clear line while showing outside passes, jumps and crossovers', () => {
  const focus = new Vector3(12, 0.92, 4),
    eye = new Vector3(12, 2.5, 11)
  const point = (x, z) => new Vector3(12 + x, 0, 4 + z)
  assert(blocksChase(eye, focus, point(0.03, 2), 0, false, false))
  assert(!blocksChase(eye, focus, point(0, -2), 0, false, false))
  assert(!blocksChase(eye, focus, point(1.63, 2), 0, false, false))
  assert(blocksChase(eye, focus, point(1.3, 2), 0, false, true))
  assert(!blocksChase(eye, focus, point(1.3, 2), 0, false, false))
  assert(blocksChase(eye, focus, point(1.63, 2), 0, true, false))
  assert(!blocksChase(eye, focus, point(0, 2), 4, false, true))
  assert(!blocksChase(eye, focus, point(0, 11), 0, false, true))
  eye.set(19, 2.5, 4)
  assert(blocksChase(eye, focus, point(3, 0.2), 0, false, false))
  assert(!blocksChase(eye, focus, point(0, 3), 0, false, false))
})

test('a shadow-only prop casts without drawing all distant spectators into the shadow map', () => {
  const mesh = new InstancedMesh(new BoxGeometry(), new MeshStandardMaterial(), 4)
  mesh.castShadow = true
  const poses = [7, -5, 0, 130].map((x) => new Matrix4().makeTranslation(x, 0, 0))
  const colors = [0xff0000, 0x00ff00, 0x0000ff, 0xffffff].map((x) => new Color(x))
  let submissions = 0
  const cull = roadsideBatch(mesh, poses, colors, 80, (m, n) => {
    m.count = n
    submissions++
  })
  const run = (view, shadow) => cull(new Vector3(), new Vector3(0, 0, -1), 0.5, view, shadow)
  run(view, shadow)
  assert.equal(mesh.count, 2)
  const pose = new Matrix4(),
    color = new Color()
  mesh.getMatrixAt(0, pose)
  mesh.getColorAt(0, color)
  assert.equal(pose.elements[12], -5)
  assert(color.equals(colors[1]))
  mesh.onBeforeShadow()
  assert.equal(mesh.count, 1)
  mesh.onAfterShadow()
  assert.equal(mesh.count, 2)
  run(view, shadow)
  assert.equal(submissions, 1)
  run(shadow, view)
  mesh.getColorAt(0, color)
  assert(color.equals(colors[0]))
  run(view, { intersectsSphere: () => false })
  assert(!mesh.castShadow && mesh.count === 1)
  run(null, null)
  assert(mesh.castShadow && mesh.count === 3)
  mesh.onBeforeShadow()
  assert.equal(mesh.count, 3)
})
test('road indices preserve off-camera shadow casters, restore after the pass and survive a full turn', () => {
  const geo = new BufferGeometry()
  geo.setAttribute(
    'position',
    new Float32BufferAttribute([5, 0, 0, 6, 0, 1, 6, 0, 0, -6, 0, 0, -5, 0, 1, -5, 0, 0], 3),
  )
  geo.setIndex([0, 1, 2, 3, 4, 5])
  const mesh = new Mesh(geo, new MeshStandardMaterial())
  mesh.castShadow = true
  const source = geo.index.array.slice(),
    sector = { visible: true }
  const run = roadSurface(
    mesh,
    [
      { sector, range: source.subarray(0, 3) },
      { sector, range: source.subarray(3) },
    ],
    false,
  )
  run(view, shadow)
  assert.deepEqual([...geo.index.array], [3, 4, 5, 0, 1, 2])
  assert.equal(geo.drawRange.count, 6)
  mesh.onBeforeShadow()
  assert.equal(geo.drawRange.count, 3)
  mesh.onAfterShadow()
  assert.equal(geo.drawRange.count, 6)
  const version = geo.index.version
  run(view, shadow)
  assert.equal(geo.index.version, version)
  run(shadow, view)
  assert.deepEqual([...geo.index.array], [0, 1, 2, 3, 4, 5])
  sector.visible = false
  run(view, shadow)
  assert(!mesh.visible)
  sector.visible = true
  run(null, null)
  assert(mesh.visible && geo.drawRange.count === 6)
})
test('light trails reuse a bounded mesh, cut cleanly after warps and disappear in the air', () => {
  const scene = new Group(),
    kart = new Group()
  const c = Object.assign(driver(0), { v: 35, tier: 3, drift: 1.9, slide: 1.2 })
  const update = tireLights(scene),
    mesh = scene.children[0]
  for (let i = 0; i < 330; i++) {
    kart.position.set(5 * Math.sin(i / 70), 0, -i * 0.25)
    update(c, kart, i / 140, false)
    assert(mesh.visible && mesh.geometry.drawRange.count <= mesh.geometry.index.count)
  }
  assert(mesh.geometry.drawRange.count > 36)
  kart.position.set(0, 0, 1111)
  update(c, kart, 0.5, true)
  assert(
    mesh.geometry.attributes.position.array
      .slice(0, 24)
      .every((v, i) => Number.isFinite(v) && (i % 3 !== 2 || v > 1100)),
  )
  for (let state of [{ air: 1 }, { hop: 1 }, { stun: 0.1 }, { v: 0 }]) {
    update({ ...c, ...state }, kart, 0.6, false)
    assert(!mesh.visible)
  }
  update(null, null, 2, false)
  assert(!mesh.visible && scene.children.length === 1)
})
test('near drivers keep articulated arm poses and colors across culling and quality changes', () => {
  const scene = new Group()
  const karts = [1, 2].map((i) => {
    const kart = new Group(),
      avatar = pilot(true)
    kart.position.x = i * 3
    kart.add(avatar)
    kart.userData.avatar = avatar
    scene.add(kart)
    animatePilot(avatar, driver(i), i, 0, 2, 0.016, false)
    return kart
  })
  const update = batchArms(scene, karts)
  update(view)
  const sleeve = scene.getObjectByName('sleeve')
  assert.equal(sleeve.count, 4)
  const p = new Matrix4(),
    color = new Color()
  sleeve.getMatrixAt(2, p)
  assert(p.elements[12] > 5)
  sleeve.getColorAt(2, color)
  assert.equal(color.getHex(), karts[1].userData.avatar.userData.fabric.color.getHex())
  karts[0].visible = false
  update(view)
  assert.equal(sleeve.count, 2)
  update(shadow)
  assert(!sleeve.visible)
  update(null)
  assert(karts[1].userData.avatar.userData.arms[0].upper.children[0].visible)
})

test('forest cells keep every visible tree and shadow caster across cell boundaries', () => {
  const poses = Array.from({ length: 420 }, (_, i) =>
    new Matrix4().makeScale(5, 12, 1).setPosition((i % 21) * 9 - 87, 5, Math.floor(i / 21) * 12 - 125))
  const mesh = new InstancedMesh(new BoxGeometry(), new MeshStandardMaterial(), poses.length)
  mesh.castShadow = true
  const select = roadsideBatch(mesh, poses, [], 315, (m, n) => { m.count = n })
  const dir = new Vector3(0, 0, -1)
  const half = Math.sqrt(5 ** 2 + 12 ** 2 + 1) / 2 + 0.16
  const key = (m) => m.elements[12] + ',' + m.elements[14]
  const visible = () => {
    const set = new Set(), entry = new Matrix4()
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, entry)
      set.add(key(entry))
    }
    return set
  }
  for (let x = -85; x <= 85; x += 7) {
    const eye = new Vector3(x, 3, 0)
    const view = { intersectsSphere: ({ center: p, radius: r }) => Math.abs(p.x - x) <= 24 + r && p.z <= r }
    const light = { intersectsSphere: ({ center: p, radius: r }) => Math.abs(p.x - x - 34) <= 13 + r }
    select(eye, dir, 0.5, view, light)
    const expected = (test) => new Set(poses.filter(m => test({
      center: new Vector3().setFromMatrixPosition(m), radius: half,
    })).map(key))
    assert.deepEqual(visible(), expected(s => view.intersectsSphere(s) || light.intersectsSphere(s)))
    mesh.onBeforeShadow()
    assert.deepEqual(visible(), expected(light.intersectsSphere))
    mesh.onAfterShadow()
  }
})
