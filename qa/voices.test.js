import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { raceVoices } from '../src/voices.js'
import { crew } from '../src/career.js'
import { driver } from '../src/sim.js'

function grid(character = 0) {
  const ctx = { currentTime: 0 }
  const loaded = [], lines = [], faded = []
  const say = raceVoices(
    ctx,
    (file) => loaded.push(file),
    (file, offset, length, level) => {
      const line = { file, offset, length, level, source: {} }
      lines.push(line)
      return line
    },
    (line) => faded.push(line),
  )
  const car = driver(0, character)
  const step = (t, changes = {}, scene = 'race', on = true, won = false) => {
    ctx.currentTime = t
    Object.assign(car, changes, { elapsed: t })
    say(car, scene, on, won)
  }
  return { car, loaded, lines, faded, step }
}

test('only player and rival callouts load, and only in an audible race', () => {
  for (const racer of crew) {
    const { loaded, step } = grid(racer.id)
    step(0, {}, 'menu')
    step(1, {}, 'race', false)
    step(2, { i: 1 })
    assert.deepEqual(loaded, [])
    step(3, { i: 0 })
    step(4)
    const selected = 'voices/' + ({ Miso: 'Flurry', Riff: 'Bubbles', Diesel:'Sol', Rex:'Reef', Duchess:'Cinder', Atlas:'Ember', Zero:'Orbit' }[racer.name] || racer.name).toLowerCase()
    assert.deepEqual(loaded, [selected, 'voices/pack'])
    for (const file of loaded) {
      const bytes = readFileSync(new URL('../public/' + file + '.mp3', import.meta.url))
      assert(bytes.length < 120 * 1024 && bytes.length > 1000)
    }
  }
})

test('overtakes use the right voice, alternate with laughter and leave space between lines', () => {
  const { lines, step } = grid(1)
  step(0)
  step(5, { passAt: 5, passBy: 2 })
  step(5.1)
  step(7, { passAt: -7 })
  step(14)
  step(17, { passAt: -17, passBy: 9 })
  step(29, { passAt: 29 })
  step(43, { passAt: 43 })
  assert.deepEqual(lines.map((v) => [v.file, v.offset]), [
    ['voices/reef', 2 * 1.6], ['voices/pack', 9 * 1.6], ['voices/reef', 4 * 1.6], ['voices/reef', 3 * 1.6],
  ])
})

test('old, offline, marked and interrupted events stay silent across scene changes', () => {
  const { lines, step, faded } = grid()
  step(0)
  step(6, { passAt: 2 })
  step(7, { mark: 0.8, passAt: 7 })
  step(7.1, { mark: 0 })
  step(8, { offline: true, passAt: 8 })
  step(8.1, { offline: false })
  step(9, { hit: 0.18, landed: 1 })
  assert.equal(lines.length, 0)
  step(10, { stun: 0.6 })
  step(10.1, {}, 'quiet')
  step(10.2)
  step(10.3, { stun: 0 })
  step(12, { stun: 0.2 })
  assert.equal(lines.length, 1)
  assert.equal(faded[0], lines[0])
  assert.equal(lines[0].offset, 5 * 1.6)
  step(20, { air: 1, rise: 6, stun: 0 })
  step(20.1, {}, 'race', false)
  step(20.2)
  assert.equal(lines.length, 2)
  assert.equal(faded[1], lines[1])
})

test('a win speaks once through a podium redraw, never in trials or for nonwinners', () => {
  const { lines, loaded, faded, step } = grid(9)
  step(0, { trial: true })
  assert.deepEqual(loaded, ['voices/sol'])
  step(5, { passAt: 5 })
  step(6, {}, 'results', true, true)
  step(7, { trial: false }, 'results')
  assert.equal(lines.length, 0)
  step(8, {}, 'results', true, true)
  step(9, {}, 'results', true, true)
  step(10, {}, 'menu')
  step(11, {}, 'results', true, true)
  assert.equal(lines.length, 1)
  assert.equal(lines[0].offset, 8 * 1.6)
  assert.equal(faded[0], lines[0])
})
