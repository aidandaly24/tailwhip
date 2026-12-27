import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Group, Matrix4, Vector3 } from 'three'
import { animatePilot, pilot, podiumScene } from '../src/animation.js'
import { crew, parts } from '../src/career.js'
import { driver } from '../src/sim.js'

function wears(part, fabric) {
  let found = false
  part.traverseVisible((node) => {
    if (node.isMesh && [node.material].flat().includes(fabric)) found = true
  })
  return found
}

test('the selected driver wears the whole suit without recoloring a second driver', () => {
  const preview = pilot(),
    podium = pilot(false, true),
    car = driver(0)
  const a = preview.userData,
    b = podium.userData,
    heads = new Set(),
    teams = new Set()
  for (const { id, name } of crew) {
    // In the garage the highlighted driver can differ from the saved driver.
    animatePilot(preview, car, id, 0, 0, 1 / 60, true)
    heads.add(a.head.geometry)
    assert(
      a.shapes.every((part, index) => part.visible === (index === id)),
      name,
    )
    const team = a.fabric.color.getHex()
    teams.add(team)
    const colors = new Set()
    for (const [outfit, suit] of parts.outfit.entries()) {
      const label = name + ' in ' + suit
      animatePilot(podium, car, id, outfit, 0, 1 / 60, false, 0)
      const color = b.fabric.color.getHex()
      colors.add(color)
      assert.equal(a.fabric.color.getHex(), team, label)
      assert(a.head.geometry === b.head.geometry, label)
      assert(wears(b.jacket, b.fabric), label)
      assert.equal(b.boots.length, 2, label)
      assert.equal(b.legs?.length, 2, label)
      assert(wears(b.pants, b.fabric), label + ' trousers')
      for (const [i, boot] of b.boots.entries()) {
        assert(wears(boot, b.fabric), label + ' boot ' + i)
      }
      animatePilot(preview, car, id, outfit, 0, 1 / 60, true)
      assert(wears(a.jacket, a.fabric), label)
      assert.equal(a.fabric.color.getHex(), color, label)
      animatePilot(preview, car, id, 0, 0, 1 / 60, true)
      assert.equal(b.fabric.color.getHex(), color, label)
    }
    assert.equal(colors.size, parts.outfit.length, name)
  }
  assert.equal(heads.size, crew.length)
  assert(teams.size > 1, 'team suit must follow driver selection')
})

// The podium paints step numbers and sleeve badges on a canvas. Only the
// drawing calls need stubs. All geometry and pose updates run unmodified.
function stageInNode(t) {
  const noop = () => {}
  const ctx = {
    translate: noop,
    scale: noop,
    fillText: noop,
    fillRect: noop,
    beginPath: noop,
    arc: noop,
    stroke: noop,
    fill: noop,
  }
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
  globalThis.Path2D = class {}
  t.after(() => {
    delete globalThis.Path2D
    delete globalThis.document
  })
  const scene = new Group()
  const show = podiumScene(scene)
  show([driver(0)], 0, 1 / 60)
  scene.updateMatrixWorld(true)
  let winner
  scene.traverseVisible((node) => {
    if (node.userData.standing) winner = node
  })
  const step = winner.parent.children.find((part) => part.visible && part.isGroup && part !== winner)
  return { scene, show, winner, floor: new Box3().setFromObject(step, true).max.y }
}

test('both boots follow the knees through takeoff, landing and banked victory poses', (t) => {
  const { scene, show, winner, floor } = stageInNode(t)
  const m = winner.userData
  const bounds = (part) => new Box3().setFromObject(part, true)
  const vertex = new Vector3(),
    mid = new Vector3()
  const field = m.pants.geometry.attributes.position
  const stances = new Set()
  for (const { id, name } of crew) {
    const car = Object.assign(driver(0), { character: id, gear: 4 })
    for (const time of [0, 0.38, 0.48, 0.63, 0.8, 0.96, 1.1, 1.2, 2.1, 2.48, 3.1, 5]) {
      show([car], time, 1 / 60)
      scene.updateMatrixWorld(true)
      const label = name + ' at ' + time + 's'
      winner.traverseVisible((part) => assert(part.matrixWorld.elements.every(Number.isFinite), label))
      assert.equal(m.pants.geometry.attributes.position, field, label + ' rebuilt trousers')
      assert(field.array.every(Number.isFinite), label)
      assert(m.pants.geometry.attributes.normal.array.every(Number.isFinite), label)
      assert(m.legs[0].knee.x < m.legs[1].knee.x, label + ' crossed knees')
      if (!time) stances.add(m.boots.map((boot) => boot.position.z.toFixed(3)).join('/'))
      const soles = m.legs.map(({ knee, hip, boot }, i) => {
        const ankle = boot.position
        mid.lerpVectors(hip, ankle, 0.5)
        assert(knee.z < mid.z, label + ' knee bending backwards ' + i)
        // The same continuous geometry reaches both boot collars. Sample
        // the actual cloth at each pivot rather than overlapping bounds.
        for (const joint of [ankle, knee, hip]) {
          let nearest = Infinity
          for (let j = 0; j < field.count; j++) {
            nearest = Math.min(nearest, vertex.fromBufferAttribute(field, j).distanceToSquared(joint))
          }
          assert(nearest < (joint === ankle ? 0.081 : 0.14) ** 2, label + ' detached joint ' + i)
        }
        return bounds(boot).min.y - floor
      })
      // Measure transformed sole vertices, not ankle pivots or a rotated box.
      const lowest = Math.min(...soles)
      assert(lowest > -0.0001, label + ' sole height ' + lowest)
      if (time === 0.8) assert(lowest > 0.15, label + ' failed to clear step')
      if ((time <= 0.48 || time >= 1.2) && !m.dance.step) {
        assert(Math.max(...soles) < 0.0001, label + ' floating boot')
      }
    }
  }
  assert(stances.size > 5, 'roster reuses one stance')
})

test('team badges share the shoulders through a wave, and stow on race frames', (t) => {
  stageInNode(t)
  const g = pilot(),
    { patch, arms } = g.userData
  const car = driver(0),
    pose = new Matrix4(),
    origin = new Vector3()
  car.greetAt = 0
  for (const { id } of crew) {
    for (const time of [0, 0.3, 0.64, 1.2, 1.9]) {
      animatePilot(g, car, id, 0, time, 1 / 60, true)
      assert(patch.visible)
      for (const [i, arm] of arms.entries()) {
        patch.getMatrixAt(i, pose)
        assert(pose.elements.every(Number.isFinite))
        assert(origin.setFromMatrixPosition(pose).distanceTo(arm.upper.position) < 0.0001)
        assert(
          Math.abs(pose.determinant() - arm.upper.scale.x * arm.upper.scale.y * arm.upper.scale.z) < 0.0001,
        )
      }
    }
    animatePilot(g, car, id, 0, 2, 1 / 60, false)
    assert(!patch.visible)
    animatePilot(g, car, id, 0, 2.1, 1 / 60, true, -1, 0, false, 1)
    assert(!patch.visible)
  }
})

// Count visible body submissions before rival sleeves are batched. The
// shared, independently animated heads have their own geometry budget.
function cost(rig) {
  let draws = 0,
    triangles = 0
  rig.traverseVisible((node) => {
    if (!node.isMesh || node === rig.userData.head) return
    const geo = node.geometry
    draws += Array.isArray(node.material) ? geo.groups.length : 1
    triangles += (geo.index || geo.attributes.position).count / 3
  })
  return { draws, triangles }
}

test('seated drivers stay within the race budget and regain their arms and tails when approaching', () => {
  for (const low of [false, true]) {
    const rig = pilot(low),
      m = rig.userData
    assert(!m.boots?.length && !m.legs?.length && !m.pants)
    for (const { id, name } of crew) {
      const car = Object.assign(driver(0), { character: id, v: 38, steer: -1, air: 1, trick: 0.5 })
      const pose = (far) => animatePilot(rig, car, id, 0, 1, 1 / 60, false, -1, 2, far)
      pose(false)
      const near = cost(rig)
      assert(near.draws <= (low ? 11 : 12), name + ' draws ' + near.draws)
      assert(near.triangles <= (low ? 2780 : 5716), name + ' triangles ' + near.triangles)
      if (!low) continue
      pose(true)
      const far = cost(rig)
      assert(far.draws <= 3 && far.triangles <= 1236, name + ' distant ' + JSON.stringify(far))
      assert(m.head.visible && wears(m.jacket, m.fabric) && !m.attachments.visible, name)
      assert(
        m.arms.every(({ upper, lower }) => !upper.visible && !lower.visible),
        name,
      )
      pose(false)
      assert(
        m.attachments.visible && m.arms.every(({ upper, lower }) => upper.visible && lower.visible),
        name,
      )
      assert.deepEqual(cost(rig), near, name)
    }
  }
})
