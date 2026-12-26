import { courseId, L, wetness } from './courses.js'

let ctx,
  master,
  previous = null,
  boost,
  hit,
  land,
  roll,
  airborne,
  voice,
  fanfare,
  scene,
  theme
// Pitch and layer balance match each chassis, reusing the existing sound bank.
const engines = [
  [1, 1, 1, 1, 10], // Sprint
  [1.12, 1.25, 0.86, 1.17, 8.6], // Aero
  [0.81, 0.83, 1.2, 0.83, 12], // Rally
  [1.27, 1.36, 0.73, 1.32, 7.4], // Formula
]
let exitBurst = 0,
  blockBurst = 0,
  confirmed = 0,
  charge = 0
let warningStep = 0,
  squashLeft = 0
let enabled = true,
  voiceUntil = 0,
  airLine = 0,
  digit = 0
const bank = {},
  loading = new Set()
const layers = ['motors', 'engine', 'drift', 'arena', 'shore', 'wind', 'rain']
let wanted = '',
  level = 0,
  tempo = 1

async function prepare(name) {
  if (loading.has(name) || bank[name]) return
  loading.add(name)
  try {
    const response = await fetch('/' + name + '.mp3')
    if (!response.ok) return
    const buffer = await ctx.decodeAudioData(await response.arrayBuffer())
    if (!layers.includes(name)) {
      bank[name] = buffer
      // A menu download may finish after the grid has already appeared.
      if (name === wanted) score(wanted, level, tempo)
      return
    }
    const source = ctx.createBufferSource(),
      gain = ctx.createGain()
    source.buffer = buffer
    source.loop = true
    source.loopStart = 0.18
    source.loopEnd = buffer.duration - 0.17
    gain.gain.value = 0
    source.connect(gain).connect(master)
    source.start()
    bank[name] = { gain: gain.gain, pitch: source.playbackRate }
  } catch {
    // Failed audio must not block gameplay. Retry on the next scene change.
  } finally {
    loading.delete(name)
  }
}
function shot(key, offset, length, volume, rate = 1) {
  if (!bank[key] || !enabled) return
  const source = ctx.createBufferSource(),
    gain = ctx.createGain()
  source.buffer = bank[key]
  source.playbackRate.value = rate
  source.connect(gain).connect(master)
  gain.gain.setValueAtTime(volume, ctx.currentTime)
  gain.gain.setTargetAtTime(0, ctx.currentTime + (length / rate) * (key === 'podium' ? 0.9 : 0.8), 0.05)
  source.start(0, offset, length)
  return { source, gain: gain.gain }
}
function fade(sample, release = 0.025) {
  if (!sample) return
  sample.gain.cancelScheduledValues(ctx.currentTime)
  sample.gain.setTargetAtTime(0, ctx.currentTime, release)
  sample.source.stop(ctx.currentTime + release * 6)
}
export function podiumMusic() {
  if (ctx && enabled) fanfare = shot('podium', 0, 5.68, 0.42)
}
// Short, non-musical transponder pulses timed to the visible start lights.
function light(green) {
  if (!enabled || !ctx.createOscillator) return
  const pulse = ctx.createOscillator(),
    gain = ctx.createGain(),
    t = ctx.currentTime
  pulse.frequency.value = green ? 1080 : 670
  gain.gain.setValueAtTime(0, t)
  gain.gain.linearRampToValueAtTime(0.083, t + 0.006)
  gain.gain.setTargetAtTime(0, t + (green ? 0.158 : 0.058), 0.019)
  pulse.connect(gain).connect(master)
  pulse.start(t)
  pulse.stop(t + 0.28)
}
// One short sweep per warning stage. Never schedule a sound past a pause.
function effectSweep(from, to, duration) {
  if (!enabled || !ctx.createOscillator) return
  const tone = ctx.createOscillator(),
    env = ctx.createGain(),
    t = ctx.currentTime
  tone.type = 'triangle'
  tone.frequency.setValueAtTime(from, t)
  tone.frequency.exponentialRampToValueAtTime(to, t + duration)
  env.gain.setValueAtTime(0, t)
  env.gain.linearRampToValueAtTime(0.125, t + 0.007)
  env.gain.exponentialRampToValueAtTime(0.001, t + duration)
  tone.connect(env).connect(master)
  tone.start(t)
  tone.stop(t + duration)
}
function score(name, volume = 0, rate = 1) {
  if (wanted === name && level === volume && tempo === rate && (!name || theme)) return
  if (name !== wanted) {
    fade(theme, 0.073)
    theme = null
    wanted = name
    if (name && !bank[name]) prepare(name)
  }
  const finalLap = name === 'sprint' && rate > 1 && tempo === 1 && !!theme
  level = volume
  tempo = rate
  if (!name || !bank[name]) return
  if (!theme) {
    const source = ctx.createBufferSource(),
      gain = ctx.createGain()
    source.buffer = bank[name]
    source.loop = true
    source.loopEnd = Math.min(name === 'sprint' ? 40 : 48, source.buffer.duration)
    source.connect(gain).connect(master)
    gain.gain.value = 0
    source.start()
    theme = { source, gain: gain.gain }
  }
  theme.gain.cancelScheduledValues(ctx.currentTime)
  if (finalLap) {
    // Briefly clear space for the line crossing, then bring back the same
    // uninterrupted race recording at final-lap tempo.
    theme.gain.setTargetAtTime(volume * 0.35, ctx.currentTime, 0.06)
    theme.gain.setTargetAtTime(volume, ctx.currentTime + 0.19, 0.26)
    shot('boost', 0.09, 0.67, 0.24, 1.28)
  } else theme.gain.setTargetAtTime(volume, ctx.currentTime, 0.18)
  theme.source.playbackRate.setTargetAtTime(rate, ctx.currentTime, 0.45)
}

export function enable() {
  if (!window.AudioContext) return
  if (!ctx) {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.connect(ctx.destination)
    master.gain.value = 0.71
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) ctx.suspend().catch(() => {})
      else if (enabled) ctx.resume().catch(() => {})
    })
  }
  if (ctx.state === 'suspended' || ctx.state === 'interrupted') ctx.resume().catch(() => {})
}
function layer(k, v, r = 1) {
  const l = bank[k]
  if (!l) return
  l.gain.setTargetAtTime(v, ctx.currentTime, 0.068)
  l.pitch.setTargetAtTime(r, ctx.currentTime, 0.064)
}

export function drive(c, audible, podium = false, { sound: on, music, voices }, count = 0, menu = false) {
  enabled = on
  if (!ctx) return
  const next = audible && c ? 'race' : podium ? 'results' : menu ? 'menu' : 'quiet'
  master.gain.setTargetAtTime(on ? 0.71 : 0, ctx.currentTime, 0.038)
  if (voice && (!on || !voices || next !== 'race')) {
    fade(voice)
    voice = null
  }
  if (fanfare && (next !== 'results' || !music || !on)) {
    fade(fanfare)
    fanfare = null
  }
  if (next !== scene) {
    if (next === 'race') {
      for (const name of [...layers, 'boost', 'impact', 'podium']) prepare(name)
      if (voices) prepare('airtime')
    }
    if (next === 'results') shot('impact', 1.97, 0.62, 0.38)
    if (next !== 'race') for (const name of layers) layer(name, name === 'arena' && podium ? 0.22 : 0)
    scene = next
  }
  if (!on || !music) score('')
  else if (next === 'menu') score('paddock', 0.48)
  else if (next === 'race') score('sprint', count > 0 ? 0.17 : c.lap >= 2 ? 0.46 : 0.4, c.lap >= 2 ? 1.11 : 1)
  else score('')
  if (next !== 'race') {
    previous = null
    return
  }
  if (c !== previous) {
    previous = c
    warningStep = squashLeft = 0
    charge = c.tier || 0
    exitBurst = c.exitPerfect || 0
    blockBurst = c.parry || 0
    confirmed = c.confirm || 0
    boost = hit = roll = land = airborne = false
    digit = 4
    voiceUntil = 0
    airLine = c.character % 2
  }
  const step = !c.mark ? 0 : c.mark > 0.95 ? 1 : c.mark > 0.36 ? 2 : 3
  if (step && step > warningStep) effectSweep(690 + step * 120, 430 + step * 180, 0.115)
  warningStep = step
  const flat = c.reaction === 9 ? c.reactionTime : 0
  if (flat > 0.5 && !squashLeft) effectSweep(330, 64, 0.18)
  if (squashLeft > 0.44 && flat > 0 && flat <= 0.44) effectSweep(166, 660, 0.21)
  squashLeft = flat
  const tick = Math.max(0, Math.ceil(count))
  if (tick !== digit && tick <= 3) {
    if (tick || digit === 1) light(tick === 0)
    digit = tick
  }
  const [motorPitch, enginePitch, motorVolume, engineVolume, ratio] = engines[c.body] || engines[0]
  const powerslide = c.drift ? Math.min(1, c.drift * 0.44 + 0.1 * c.tier) : 0
  if (c.tier > charge) effectSweep(410 + c.tier * 165, 1580 + c.tier * 310, 0.082)
  charge = c.tier || 0
  if (c.exitPerfect > exitBurst) {
    const linked = c.chain > 1
    shot('boost', 0, 1.2, 0.59, linked ? 1.4 : 1.2)
    if (linked) effectSweep(540, 2800, 0.145)
  }
  exitBurst = c.exitPerfect || 0
  if (c.parry > blockBurst) effectSweep(780, 3140, 0.16)
  blockBurst = c.parry || 0
  if (c.confirm > confirmed) effectSweep(c.hitCount > 1 ? 1850 : 1340, 440, 0.088)
  confirmed = c.confirm || 0
  const v = c.v,
    f = Math.min(1, v / 40),
    gear = Math.floor(v / ratio)
  const rev = count > 0 ? c.rev || 0 : 0
  const rpm =
    0.7 +
    0.32 * f +
    (v / ratio - gear) * 0.45 +
    0.19 * powerslide +
    rev * (1.15 + 0.052 * Math.sin(count * 41))
  const road = Math.max(0, 1 - c.air - 5 * c.hop)
  const near = Math.max(0, 1 - Math.abs(c.d - Math.round(c.d / L) * L) / 90)
  layer('motors', (0.205 + f * 0.139 + rev * 0.19) * motorVolume, rpm * (c.air ? 1.16 : 1) * motorPitch)
  layer(
    'engine',
    (0.06 + f * 0.16 + rev * 0.21 + 0.056 * powerslide) * engineVolume,
    (0.64 + f * 0.62 + rev * 0.97 + 0.17 * powerslide) * enginePitch,
  )
  // Let the tire sound follow the actual angle of slip. Unwinding
  // the wheel on a charged slide should audibly unload the rear tires.
  const scrub = Math.min(1, Math.abs(c.yaw - Math.atan2(c.slide, Math.max(1, c.v))) * 1.85)
  layer(
    'drift',
    road * (c.drift ? 0.11 + 0.13 * scrub + 0.043 * c.tier : c.stun ? 0.37 : 0),
    0.72 + f * 0.13 + c.tier * 0.095 + scrub * 0.13,
  )
  layer('wind', 0.04 + 0.16 * f * f, 0.8 + 0.44 * f)
  layer('rain', courseId === 1 ? 0.18 * wetness(c.elapsed || 0) : 0)
  layer('shore', courseId === 2 ? 0.2 : 0)
  layer('arena', 0.16 * near)
  if (!boost && c.boost && !exitBurst) shot('boost', 0, 1.36, 0.52)
  if (!hit && c.hit) shot('impact', 0, 0.39, 0.66)
  if (!roll && c.roll) shot('impact', 1.97, 0.68, 0.42, 1.12)
  // Only the local driver leaving a real ramp. Drift taps use hop, not air.
  if (
    c.air > 0 &&
    !airborne &&
    c.rise > 3 &&
    c.i === 0 &&
    !c.stun &&
    on &&
    voices &&
    ctx.currentTime >= voiceUntil
  ) {
    const rate = [1.06, 0.94, 1.13, 0.98, 1.08, 1.04, 1.1, 0.96, 1.02, 0.91][c.character] || 1
    voice = shot('airtime', airLine * 1.42857, 1.4, 0.3, rate)
    airLine = 1 - airLine
    voiceUntil = ctx.currentTime + 7
  }
  airborne = !!c.air
  if (!land && c.landed) {
    if (c.settle) shot('impact', 0.02, 0.148, 0.116, 0.86)
    else shot('impact', 0, 0.36, 0.42, 0.73)
  }
  boost = !!c.boost
  hit = !!c.hit
  roll = !!c.roll
  land = !!c.landed
}
