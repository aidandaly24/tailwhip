import test from 'node:test'
import assert from 'node:assert/strict'
import { raceMix } from '../src/race-mix.js'
import { raceVoices } from '../src/voices.js'

function fixture() {
  const param = () => ({
    value: 1,
    calls: 0,
    setTargetAtTime(v, t, tau) {
      assert(Number.isFinite(v) && v > 0 && t >= 0 && tau > 0)
      this.value = v
      this.calls++
    },
  })
  const connect = (output) => output
  const filter = { connect, Q: param(), frequency: param() }
  const ctx = {
    currentTime: 0,
    sampleRate: 44100,
    createGain: () => ({ gain: param(), connect }),
    createBiquadFilter: () => filter,
  }
  const mix = raceMix(ctx, {})
  return { ctx, mix, road: mix.track.gain, music: mix.music.gain, tone: filter.frequency }
}

test('speed and linked boosts open the score, strikes take priority over skill and landings', () => {
  const { mix, music, tone, road } = fixture()
  mix.update({ v: 0 }, 3)
  const start = tone.value
  mix.update({ v: 36 })
  const cruise = tone.value
  const level = music.value
  assert(cruise > start)
  mix.update({ v: 36, hit: 0.089, landed: 0.24 })
  assert.equal(tone.value, cruise)
  assert.equal(music.value, level)
  const combo = Object.freeze({ v: 36, chain: 3, boost: 1.8 })
  mix.update(combo)
  assert(tone.value > cruise && music.value > level)
  mix.update({ ...combo, exitPerfect: 0.55 })
  assert(music.value < level && road.value < 1)
  mix.update({ ...combo, hit: 0.24 })
  assert(tone.value < start && music.value < 0.6 && road.value < 0.7)
  const calls = music.calls
  for (let i = 0; i < 240; i++) mix.update({ ...combo, hit: 0.24 })
  assert.equal(music.calls, calls)
  mix.update(null)
  assert.equal(road.value, 1)
  assert.equal(music.value, 1)
  assert.equal(tone.value, 18500)
})

test('speech releases on interruption and completion without dropping newer lines or urgent alerts', () => {
  const { ctx, mix, music, road } = fixture()
  const car = { i: 0, character: 0, v: 39 }
  const lines = []
  const say = raceVoices(ctx, () => {}, () => {
    const sample = { source: {} }
    lines.push(sample)
    return sample
  }, () => {}, mix.speech)
  mix.update(car)
  const level = music.value
  say(car, 'race', true)
  car.air = 1
  car.rise = 5
  say(car, 'race', true)
  assert(music.value < level && road.value < 1)
  say(car, 'race', false)
  assert.equal(music.value, level)
  say(car, 'results', true, true)
  mix.update(null)
  lines[0].source.onended()
  assert(music.value < level && road.value < 1)
  mix.update({ ...car, mark: 0.22 })
  const alert = music.value
  lines[1].source.onended()
  assert.equal(music.value, alert)
  assert(alert < 0.59)
  mix.update(car)
  assert.equal(music.value, level)
  assert.equal(road.value, 1)
})
