import { courseId, L, wetness } from './courses.js'
import { raceEffects } from './race-fx.js'
import { raceMix } from './race-mix.js'
import { radar } from './street.js'
import { raceVoices } from './voices.js'

let ctx,
  master,
  mix,
  previous = null,
  effects,
  callouts,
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
let enabled = true,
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
    source.connect(gain).connect(mix.track)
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
  source.connect(gain).connect(key === 'podium' ? mix.music : master)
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
    source.connect(gain).connect(mix.music)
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
    mix = raceMix(ctx, master)
    effects = raceEffects(ctx, master, shot, fade)
    callouts = raceVoices(ctx, prepare, shot, fade, mix.speech)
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

let patrolTone, lastStreet
function siren(m){
 const signal=m?.patrol?.length&&!m.ended?radar(m):null
 if(!signal||signal.metres>=87||!ctx.createOscillator){
   if(patrolTone){fade(patrolTone,.08);patrolTone=null}
   return
 }
 if(!patrolTone){
   const source=ctx.createOscillator(),gain=ctx.createGain(),pan=ctx.createStereoPanner?.()
   source.type='triangle';gain.gain.value=0
   source.connect(gain)
   if(pan)gain.connect(pan).connect(master)
   else gain.connect(master)
   source.start()
   patrolTone={source,gain:gain.gain,pan,phase:0,at:ctx.currentTime}
 }
 const t=ctx.currentTime,near=Math.max(0,1-signal.metres/87)
 const urgent=m.pinned>0||signal.metres<11
 patrolTone.phase+=(t-patrolTone.at)*(urgent?10.1:3.5+m.heat*.82)
 patrolTone.at=t
 const hz=683+214*Math.sin(patrolTone.phase)
 patrolTone.source.frequency.setTargetAtTime(hz,t,.038)
 patrolTone.pan?.pan.setTargetAtTime(.75*Math.sin(signal.bearing),t,.09)
 patrolTone.gain.setTargetAtTime((signal.seen?.111:.029)*near*(urgent?1.2:1),t,.13)
}
function streetAudio(m){
 const spin=Math.max(.13,m.rpm)
 const mix=[.82,1.07,.93][m.model]
 const load=Math.min(1,Math.abs(m.v)/80)
 layer('motors',.18+.11*spin,(.61+spin*1.09)*mix)
 layer('engine',.13+.12*load,(.53+spin*.97)*mix)
 layer('wind',.031+.19*load**2,.74+load*.73)
 const slip=Math.min(1,Math.abs(m.slip||0)*2.2)
 layer('drift',Math.abs(m.steer)*load*.052+slip*.32,.66+load*.46+slip*.22)
 layer('rain',0);layer('arena',0);layer('shore',0)
 if(lastStreet){
  if(m.hit>lastStreet.hit)shot('impact',.2,.33,.41,.98)
  if(m.boost>lastStreet.boost)shot('boost',.1,.81,.38)
  if(m.gear>lastStreet.gear)shot('impact',.31,.12,.12,1.33)
  if(m.near>lastStreet.near)shot('boost',.25,.24,.15,1.75)
 }
 lastStreet={gear:m.gear,hit:m.hit,boost:m.boost,near:m.near}
}
export function drive(c, audible, podium = false, { sound: on, music, voices }, count = 0, menu = false, won = false) {
  enabled = on
  if (!ctx) return
  const next = audible && c ? 'race' : podium ? 'results' : menu ? 'menu' : 'quiet'
  master.gain.setTargetAtTime(on ? 0.71 : 0, ctx.currentTime, 0.038)
  callouts(c, next, on && voices && !c?.motor, won)
  siren(on&&next==='race'?c?.motor:null)
  if(next!=='race'||!c?.motor)lastStreet=null
  if (fanfare && (next !== 'results' || !music || !on)) {
    fade(fanfare)
    fanfare = null
  }
  if (next !== scene) {
    if (next === 'race') {
      for (const name of [...layers, 'boost', 'impact', 'podium']) prepare(name)
    }
    if (next === 'results') shot('impact', 1.97, 0.62, 0.38)
    if (next !== 'race') for (const name of layers) layer(name, name === 'arena' && podium ? 0.22 : 0)
    scene = next
  }
  if (!on || !music) score('')
  else if (next === 'menu') score('paddock', 0.48)
  else if (next === 'race') score('sprint', count > 0 ? 0.17 : c.lap >= 2 ? 0.46 : 0.4, c.lap >= 2 ? 1.11 : 1)
  else score('')
  const active = on && next === 'race' ? c : null
  mix.update(active, count)
  effects(active)
  if (next !== 'race') {
    previous = null
    return
  }
  if (c !== previous) {
    previous = c
    digit = 4
  }
  const tick = Math.max(0, Math.ceil(count))
  if (tick !== digit && tick <= 3) {
    if (tick || digit === 1) light(tick === 0)
    digit = tick
  }
  if(c.motor)return streetAudio(c.motor)
  const [motorPitch, enginePitch, motorVolume, engineVolume, ratio] = engines[c.body] || engines[0]
  const powerslide = c.drift ? Math.min(1, c.drift * 0.44 + 0.1 * c.tier) : 0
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
  // Wind falls away inside a slipstream, then rushes back at breakaway.
  const airspeed = Math.min(1.22, (v + Math.abs(c.rise || 0)) / 40)
  const shelter = 1 - 0.57 * Math.min(1, c.draft || 0)
  layer('wind', 0.04 + 0.16 * airspeed ** 2 * shelter, 0.8 + 0.44 * airspeed)
  layer('rain', courseId === 1 ? 0.18 * wetness(c.elapsed || 0) : 0)
  layer('shore', courseId === 2 ? 0.2 : 0)
  layer('arena', 0.16 * near)
}
