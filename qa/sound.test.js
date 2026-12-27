import test from 'node:test'
import assert from 'node:assert/strict'
import { driver } from '../src/sim.js'
import { drive, enable, podiumMusic } from '../src/sound.js'

test('menu music hands off to revs, only ramp launches trigger cheers, mute and final lap work', async () => {
  const nodes = []
  const played = (key) => nodes.filter((n) => n.buffer === '/' + key + '.mp3')
  const param = () => ({
    value: 1,
    history: [],
    setValueAtTime(v, time) {
      this.value = v
      this.history.push([v, time])
    },
    setTargetAtTime(v, time) {
      this.setValueAtTime(v, time)
    },
    cancelScheduledValues(t) {
      this.history = this.history.filter((i) => i[1] < t)
    },
  })
  let clock
  class Context {
    constructor() {
      clock = this
      this.currentTime = 0
    }
    async decodeAudioData(b) {
      return b
    }
    createGain() {
      return { gain: param(), connect() {} }
    }
    createBufferSource() {
      return {
        playbackRate: param(),
        connect(target) {
          this.volume = target.gain
          return target
        },
        start(t, offset) {
          this.offset = offset
          nodes.push(this)
        },
        stop(t) {
          this.stopTime = t
        },
      }
    }
  }
  const oldFetch = globalThis.fetch
  try {
    globalThis.window = { AudioContext: Context }
    globalThis.document = { addEventListener() {} }
    globalThis.AudioContext = Context
    globalThis.fetch = async (url) => ({ ok: true, arrayBuffer: async () => url })
    const config = { music: true, sound: true, voices: true }
    const c = driver(0)
    c.character = 2
    const wait = () => new Promise((resolve) => setImmediate(resolve))
    function step(t, props = {}, race = true, results = false, count = 0) {
      clock.currentTime = t
      Object.assign(c, props)
      drive(c, race, results, config, count, !race && !results)
    }
    enable()
    step(0, {}, false)
    await wait()
    step(1, {}, false)
    assert.equal(played('paddock').length, 1)
    assert.equal(nodes.length, 1)
    step(2, {}, true, false, 3)
    await wait()
    assert(played('paddock')[0].stopTime < 3)
    step(2.1, {}, true, false, 2.9)
    const idle = played('engine')[0].playbackRate.value
    step(3.5, { rev: 0.8 }, true, false, 1.5)
    assert(played('engine')[0].playbackRate.value > idle + 0.5)
    const music = played('sprint')[0]
    assert.equal(played('sprint').length, 1)
    assert(music.volume.value < 0.3)
    step(5, { boost: 1 })
    assert.equal(music.volume.value, 0.4)
    const chassis = new Set()
    for (let body = 0; body < 4; body++) {
      step(5.1 + body * 0.05, { body })
      chassis.add(played('engine')[0].playbackRate.value)
    }
    assert.equal(chassis.size, 4)
    step(5.6, { hop: 0.1 })
    c.stats.perfect++
    step(6, { hit: 1, hop: 0 })
    assert.equal(played('voices/zippy').length, 0)
    step(7, { hit: 0, air: 0.2, rise: 7 })
    step(7.1, { air: 0.8, rise: 5, trick: 0.1 })
    step(8, { air: 0, landed: 0.1 })
    step(10, { air: 0.2, rise: 6 })
    step(11, { air: 0 })
    assert.deepEqual(
      played('voices/zippy').map((n) => n.offset),
      [0],
    )
    step(15, { air: 0.3, rise: 7, lap: 2 })
    assert.equal(played('voices/zippy').length, 2)
    assert(played('voices/zippy')[1].offset > 1.4)
    assert(music.playbackRate.value > 1)
    assert(music.volume.value > 0.4)
    assert.equal(played('sprint').length, 1)
    const bursts = played('boost').length
    step(15.02, { exitPerfect: 0.52 })
    step(15.08, { exitPerfect: 0.46 })
    assert.equal(played('boost').length, bursts + 1)
    config.voices = false
    step(15.2)
    assert(played('voices/zippy').at(-1).stopTime < 16)
    step(16, { air: 0 })
    step(23, { air: 0.3, rise: 7 })
    assert.equal(played('voices/zippy').length, 2)
    assert(!music.stopTime)
    step(24, {}, false, true)
    assert(music.stopTime < 25)
    podiumMusic()
    assert.equal(played('podium').length, 1)
    step(25, {}, false)
    assert(played('podium')[0].stopTime < 26)
    assert.equal(played('arena')[0].volume.value, 0)
    assert.equal(played('paddock').length, 2)
    config.sound = false
    step(30)
    assert.equal(played('sprint').length, 1)
  } finally {
    delete globalThis.document
    delete globalThis.window
    delete globalThis.AudioContext
    globalThis.fetch = oldFetch
  }
})
