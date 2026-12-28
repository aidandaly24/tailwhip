import { crush, deck, deflect, dodge } from './items.js'

// Drive the effects from simulation edges, never the rendered pose. A held
// mine has two separate actions (arm and release), while a successful trick
// changes hit, landed and boost on the very same physics tick.
export function raceEffects(ctx, output, shot, fade) {
  const live = new Set()
  const last = {}
  let kart, noise, ignition

  function track(sample) {
    if (!sample) return
    live.add(sample)
    sample.source.onended = () => {
      live.delete(sample)
      if (sample === ignition) ignition = null
    }
  }
  function sample(...args) {
    track(shot(...args))
  }
  // A pitch bend gives a mechanical thump or spring. Filtered air sweeps
  // travel across the stereo field in the direction of the throw or flip.
  function sweep(from, to, duration, level = 0.125, pan = 0, air = false) {
    if (!ctx.createOscillator) return
    const t = ctx.currentTime
    const end = t + duration
    const env = ctx.createGain()
    let source, pitch
    if (air && ctx.createBiquadFilter && ctx.createBuffer) {
      if (!noise) {
        // One small shared buffer. Do not advance the game's random stream.
        noise = ctx.createBuffer(1, 8192, 24000)
        const data = noise.getChannelData(0)
        let seed = 87
        for (let i = 0; i < data.length; i++) {
          seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
          data[i] = seed / 2147483648 - 1
        }
      }
      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.Q.value = 1.4
      source = ctx.createBufferSource()
      source.buffer = noise
      source.connect(filter).connect(env)
      pitch = filter.frequency
    } else {
      source = ctx.createOscillator()
      source.type = 'triangle'
      source.connect(env)
      pitch = source.frequency
      if (air) level *= 0.18
    }
    if (pan && ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner()
      panner.pan.setValueAtTime(-pan, t)
      panner.pan.linearRampToValueAtTime(pan, end)
      env.connect(panner).connect(output)
    } else env.connect(output)
    pitch.setValueAtTime(from, t)
    pitch.exponentialRampToValueAtTime(to, end)
    env.gain.setValueAtTime(0, t)
    env.gain.linearRampToValueAtTime(level, t + (air ? duration * 0.24 : 0.005))
    if (air) env.gain.linearRampToValueAtTime(level * 0.56, t + duration * 0.56)
    env.gain.exponentialRampToValueAtTime(0.001, end)
    track({ source, gain: env.gain })
    source.start(t)
    source.stop(end)
  }

  function launch(c) {
    const item = deck[Math.abs(c.gesture) - 1]
    const side = c.gesture < 0 ? -0.62 : 0.62
    if (c.guard || item === 'shield' || item === 'sig6') sweep(380, 1630, 0.19, 0.115)
    else if (item === 'mine' || item === 'oil') sweep(575, 106, 0.135, 0.14)
    else if (item === 'bolt' || item === 'pulse' || item === 'sig7') {
      sweep(1860, 115, 0.21, 0.12, side)
      sweep(6100, 500, 0.14, 0.36, side, true)
    } else if (item === 'freeze' || item === 'sig5') {
      sample('impact', 2.48, 0.91, 0.72, 1.33)
      sweep(340, 5300, 0.3, 0.43, side, true)
    } else if (item === 'hook' || item === 'magnet' || item === 'crown' || c.shotId !== last.shotId) {
      sweep(item === 'crown' ? 420 : 990, item === 'crown' ? 2100 : 145, 0.19, 0.14, side)
      sweep(5100, 480, 0.21, 0.49, side, true)
    }
  }

  function accents(c, impact) {
    if (c.tier > last.tier) sweep(410 + c.tier * 165, 1580 + c.tier * 310, 0.082)
    if (c.roll && !last.roll) sample('impact', 1.97, 0.68, 0.32, 1.12)
    if (c.stats.uses > last.uses || (c.shotId !== last.shotId && c.gestureTime)) launch(c)
    if (c.clash > last.clash) {
      sample('impact', 2.48, 0.53, 0.69, 1.55)
      sweep(3700, 260, 0.18, 0.44, 0, true)
    }
    if (c.confirm > last.confirm) {
      sweep(c.hitCount > 1 ? 1850 : 1340, 440, 0.088, 0.12)
      sweep(294, 102, 0.12, 0.129)
    }
    if (c.reaction !== last.reaction && c.reaction === dodge) sweep(300, 2950, 0.26, 0.32, -0.57, true)
    if (c.whip && !last.whip) {
      sweep(185, 2600, 0.16, 0.28, -c.whipDir * 0.55, true)
      sample('impact', 1.9, 0.22, 0.1, 1.35)
    }
    if (c.whiff && !last.whiff) sweep(470, 98, 0.21, 0.18, 0.2, true)
    if (c.fusionTime && !last.mix) sweep(560, 3200, 0.27, 0.19, -0.42, true)
    if (c.surfFlash && !last.surf) sweep(230, 1140, 0.29, 0.23, 0.35, true)
    last.whip = c.whip
    last.whiff = c.whiff
    last.mix = c.fusionTime
    last.surf = c.surfFlash
    if (c.parry > last.parry) sweep(780, 3140, 0.16, 0.14)
    else if (c.reaction === deflect && last.reaction !== deflect) sweep(1940, 820, 0.16, 0.085)
    if (c.reaction === crush) {
      if (last.reaction !== crush && c.reactionTime > 0.5) sweep(330, 64, 0.18)
      if (last.reactionTime > 0.44 && c.reactionTime <= 0.44) sweep(166, 660, 0.21)
    }

    const trick = c.stats.tricks > last.tricks
    if (c.trick && !last.trick && c.air) {
      const side = c.character % 2 ? -0.8 : 0.8
      sweep(390, 2240, 0.25, 0.14, side)
      sweep(3720, 250, 0.315, 0.43, side, true)
    }
    // The sim sets hit briefly on every landing to bounce the chassis.
    // A real strike on touchdown takes precedence over the suspension.
    const landing = c.landed && !last.landed
    const hard = impact === 2
    if (impact > last.impact && (hard || !landing)) {
      sample('impact', 0, 0.39, hard ? 0.55 : 0.34, hard ? 0.91 : 1.15)
      sweep(hard ? 227 : 320, 63, hard ? 0.22 : 0.135, hard ? 0.23 : 0.146)
      if (hard) sample('impact', 2.5, 0.5, 0.48, 0.85)
    } else if (landing) {
      if (c.settle) sample('impact', 0.02, 0.148, 0.116, 0.86)
      else {
        sample('impact', 0, 0.32, 0.33, 0.74)
        sweep(238, 53, 0.162, 0.235)
      }
    }

    // One ignition per event even if two boosts stack. Repeated tether
    // refreshes sit at the same duration and never retrigger this envelope.
    const clean = c.exitPerfect > last.exit
    const released = c.stats.slides > last.slides
    if (c.boost && (clean || released || trick || !last.boost || c.boost > last.boost + 0.16)) {
      const linked = clean && c.chain > 1
      const rate = linked ? 1.4 : clean ? 1.2 : trick ? 1.31 : released ? 0.93 + c.exitTier * 0.07 : 1
      if (ignition) {
        fade(ignition, 0.014)
        live.delete(ignition)
      }
      ignition = shot('boost', 0, 1.36, clean || trick ? 0.68 : 0.57, rate)
      track(ignition)
      if (clean || trick) {
        sweep(trick ? 935 : 540, linked ? 2930 : 2180, 0.164, 0.12)
        sweep(650, 4740, 0.23, 0.33, linked ? 0.58 * c.exitDir : 0, true)
      } else if (!c.parry && !c.trick) sweep(131, 670, 0.21, 0.158)
    }
  }

  return function update(c) {
    const changed = c !== kart
    if (changed) {
      // Pause, restart, mute, and switching to another kart while
      // spectating must not replay events already in progress.
      for (const sound of live) fade(sound, 0.012)
      live.clear()
      ignition = null
      kart = c
    }
    if (!c) return
    const impact = !c.hit ? 0 : c.stun || c.hit > 0.15 ? 2 : 1
    if (!changed) accents(c, impact)
    // A pending Crownshot is still actionable after resuming.
    const stage = !c.mark ? 0 : c.mark > 0.95 ? 1 : c.mark > 0.36 ? 2 : 3
    if (stage && (changed || stage > last.stage)) sweep(690 + stage * 120, 430 + stage * 180, 0.115)
    last.stage = stage
    last.tier = c.tier
    last.roll = !!c.roll
    last.uses = c.stats.uses
    last.shotId = c.shotId
    last.clash = c.clash
    last.confirm = c.confirm
    last.reaction = c.reaction
    last.reactionTime = c.reactionTime
    last.parry = c.parry
    last.trick = !!c.trick
    last.tricks = c.stats.tricks
    last.landed = !!c.landed
    last.impact = impact
    last.exit = c.exitPerfect
    last.slides = c.stats.slides
    last.boost = c.boost
  }
}
