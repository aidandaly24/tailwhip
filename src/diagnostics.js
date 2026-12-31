// Shared finite vocabulary. A run is a player's attempt, not a unique multiplayer room.
import { battleId, streetId, partyId } from './party-rules.js'
export const modes = ['quick', 'cup', 'story', 'trial', 'party', 'friends', 'public', 'ranked', 'daily']
export const networks = ['public', 'ranked', 'daily', 'friends']
export const devices = ['ios', 'android', 'other']
export const browsers = ['safari', 'firefox', 'edge', 'chrome', 'other']
export const settings = ['auto', 'fast', 'high']
export const loading = [2000, 4000, 8000, 15000]
export const waiting = [5000, 10000, 15000, 30000, 60000]
export const frameRates = [20, 30, 45, 55, 85]
export const bin = (value, boundaries) => boundaries.filter((n) => value >= n).length
export const syncEvents = [
  'write_ok',
  'write_conflict',
  'sync_retry',
  'sync_back',
  'sync_session',
  'sync_choice',
]
export const clientErrors = ['boot_error', 'game_error', 'graphics_lost', 'bundle_error', 'promise_error']
export const exceptions = [
  'Error',
  'TypeError',
  'SyntaxError',
  'RangeError',
  'ReferenceError',
  'URIError',
  'DOMException',
  'WebAssemblyError',
]
export const deviceType = (userAgent = '', touches = 0) =>
  /iPhone|iPod|iPad/.test(userAgent) || (/Macintosh/.test(userAgent) && touches > 1)
    ? 'ios'
    : /Android/.test(userAgent)
      ? 'android'
      : 'other'

export const samples = new Set([
  'ready',
  'new_browser',
  'daily_browser',
  'day_1',
  'day_7',
  'repeat_race',
  'graphics_back',
  ...syncEvents,
])
for (const mode of modes) for (const phase of ['start', 'finish']) samples.add(phase + '_' + mode)
for (let id = 0; id < 17; id++) {
  if(id < 12) samples.add('track_' + id)
  samples.add('driver_' + id)
  if (partyId(id)) samples.add('party_' + id)
}
for (const mode of networks) {
  for (const phase of ['queue', 'cancel', 'join_fail', 'lost', 'retry', 'back'])
    samples.add(phase + '_' + mode)
  for (let i = 0; i <= waiting.length; i++) samples.add('wait_' + mode + '_' + i)
}
for (const device of devices) {
  for (let i = 0; i <= loading.length; i++) samples.add('load_' + device + '_' + i)
  for (const quality of settings) {
    for (let i = 0; i <= frameRates.length; i++) samples.add(['fps', device, quality, i].join('_'))
    samples.add('slow_' + device + '_' + quality)
  }
}

// This state stays on the browser. Only categorical events ever leave it.
export function visits(storage, day) {
  const key = 'tw.diagnosticDays'
  let prev
  try {
    prev = JSON.parse(storage.getItem(key))
  } catch {
    return []
  }
  const valid =
    Array.isArray(prev) &&
    prev.length === 2 &&
    prev.every(Number.isSafeInteger) &&
    prev[0] > 0 &&
    prev[0] <= prev[1] &&
    prev[1] <= day
  if (valid && prev[1] === day) return []
  const first = valid ? prev[0] : day
  try {
    storage.setItem(key, JSON.stringify([first, day]))
  } catch {
    return []
  }
  const events = ['daily_browser']
  if (!valid) events.push('new_browser')
  else if ([1, 7].includes(day - first)) events.push('day_' + (day - first))
  return events
}

export function raceMetrics(send, clock = () => performance.now(), device = 'other') {
  let active,
    queue,
    multiplayer,
    prior = false,
    starts = 0
  let last, ms, frames, slow, measured, quality
  function finish() {
    if (!active) return
    const keys = ['finish_' + active]
    if (!measured && ms >= 5000) keys.push(...fps())
    active = null
    send(keys)
  }
  function fps() {
    measured = true
    const out = [['fps', device, quality, bin((frames * 1000) / ms, frameRates)].join('_')]
    if (slow >= frames * 0.1) out.push('slow_' + device + '_' + quality)
    return out
  }
  function reset() {
    last = null
    frames = slow = ms = 0
    measured = false
  }
  function leave() {
    if (queue) send(['cancel_' + queue.kind])
    queue = multiplayer = active = null
    prior = false
  }
  return {
    leave,
    finish,
    queue(kind) {
      leave()
      if (!networks.includes(kind)) return
      multiplayer = kind
      queue = { kind, at: clock() }
      send(['queue_' + kind])
    },
    network(event) {
      if (!multiplayer) return
      if (event === 'failed') {
        send([(queue ? 'join_fail_' : 'lost_') + multiplayer])
        queue = active = multiplayer = null
        prior = false
      } else if (event === 'retry' && !prior) {
        prior = true
        send(['retry_' + multiplayer])
      } else if (event === 'back' && prior) {
        prior = false
        send(['back_' + multiplayer])
      }
    },
    start(mode, track, driver, party) {
      if (!modes.includes(mode)) return
      active = mode
      reset()
      const keys = ['start_' + mode, 'driver_' + driver]
      if (party !== battleId && !streetId(party)) keys.splice(1, 0, 'track_' + track)
      if (party) keys.push('party_' + party)
      if (++starts === 2) keys.push('repeat_race')
      if (queue) {
        keys.push('wait_' + queue.kind + '_' + bin(clock() - queue.at, waiting))
        queue = null
      }
      send(keys.filter((k) => samples.has(k)))
    },
    // The hot path only updates numbers. No arrays, storage reads, or network per frame.
    frame(now, visible, setting) {
      if (!active || measured) return
      if (!visible) {
        last = null
        return
      }
      if (quality !== setting) {
        reset()
        quality = setting
      }
      const delta = now - last
      if (last !== null && delta > 0) {
        frames++
        ms += delta
        if (delta > 33.34) slow++
        if (ms >= 20000) send(fps())
      }
      last = now
    },
    pause() {
      last = null
    },
  }
}
