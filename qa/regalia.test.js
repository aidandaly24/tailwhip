import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, MeshStandardMaterial, Object3D } from 'three'
import { driverGear, kartGear } from '../src/regalia.js'
import { masteryPage, standing, rewards, awardMastery } from '../src/mastery.js'
import { crew } from '../src/career.js'

test('prestige two adds animated foil once, honors the gear switch and never overwrites paint', () => {
  for (const { id, name } of crew) {
    const profile = { mastery: Array(10).fill(2350) }
    const car = { character: id, stats: {} }
    assert.match(masteryPage(standing(2350), id, name, true, 7), /50 mastery to unlock/)
    const result = awardMastery(profile, car, 4)
    assert.deepEqual(result.prizes, ['Champion livery'])
    assert.match(masteryPage(result, id, name, true), /Equipped · boost trails/)
    assert.deepEqual(awardMastery(profile, car, 4).prizes, [])
    const group = new Group(),
      body = new Group(),
      paint = new MeshStandardMaterial({ color: 0xfa5c32 })
    Object.assign(group.userData, { body, paint })
    kartGear(group, id, 6, 1, 1)
    assert(!group.userData.foil)
    kartGear(group, id, 6, 1, 2)
    const { foil } = group.userData
    assert.equal(foil.value.x, 1)
    const version = paint.version
    kartGear(group, id, 1, 2, 2)
    assert.equal(foil.value.x, 0)
    kartGear(group, id, 6, 3, 3)
    assert.equal(foil.value.x, 1)
    assert.equal(paint.version, version)
    assert.equal(paint.color.getHex(), 0xfa5c32)
    assert.equal(body.children.length, 1)
  }
})

test('Preview levels reveal each driver’s own gear without changing earned levels', () => {
  for (const { name, id } of crew) {
    const m = standing(125)
    for (let level = 1; level <= 7; level++) {
      const html = masteryPage(m, id, name, true, level)
      assert.ok(html.includes(level === 7 ? 'Champion livery' : rewards(id)[level - 1]))
      assert.equal(html.includes('mastery to unlock'), level > 2)
      assert.equal(html.match(/aria-pressed="true"/g).length, 1)
      assert.equal(html.match(/data-action="inspect-/g).length, 7)
    }
    assert.deepEqual(m, standing(125))
  }
})
test('Cosmetics swap on the existing rig and restore the base appearance without duplicate meshes', () => {
  const kart = new Group(),
    driver = new Group()
  const k = kart.userData,
    p = driver.userData
  k.body = new Group()
  k.hub = new MeshStandardMaterial()
  k.stripe = new MeshStandardMaterial()
  p.head = new Object3D()
  p.band = new Object3D()
  const wings = new Set()
  for (const { id } of crew) {
    for (let level = 1; level <= 6; level++) {
      driverGear(driver, id, level, 0)
      kartGear(kart, id, level, 0)
      assert.equal(!!k.wing?.visible, level >= 2)
      assert.equal(!!p.scarf?.visible, level >= 3)
      assert.equal(!!p.coronet?.visible, level >= 6)
      assert.equal(k.stripe.emissive.getHex() !== 0, level >= 5)
    }
    wings.add(k.wing.geometry)
    const size = p.coronet.scale.x
    driverGear(driver, id, 6, 0.2, 2)
    assert.ok(p.coronet.scale.x > size)
    assert.equal(driver.children.length, 3)
    assert.equal(k.body.children.length, 1)
    for (const child of [k.wing, ...driver.children]) {
      child.geometry.computeBoundingSphere()
      assert.ok(Number.isFinite(child.geometry.boundingSphere.radius))
    }
    kartGear(kart, id, 1, 0)
    driverGear(driver, id, 1, 0)
    assert.ok([...k.body.children, ...driver.children].every((g) => !g.visible))
    assert.equal(k.stripe.emissive.getHex(), 0)
  }
  assert.equal(wings.size, 10)
})
