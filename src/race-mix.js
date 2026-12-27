// Keep the recordings in sync. Steer two persistent submixes instead of
// restarting the score or changing pitch as the kart moves. Event stings,
// the start lights and the spoken lines stay on the clear master path.
export function raceMix(ctx, master) {
  const music = ctx.createGain()
  const track = ctx.createGain()
  track.connect(master)
  const filter = ctx.createBiquadFilter?.()
  const open = Math.min(18500, (ctx.sampleRate || 44100) * 0.46)
  if (filter) {
    filter.type = 'lowpass'
    filter.frequency.value = open
    filter.Q.value = -3
    music.connect(filter)
    filter.connect(master)
  } else music.connect(master)

  // Avoid flooding the Web Audio automation timeline with unchanged values.
  // The audio clock smooths changes independently of simulation frame rate.
  function control(param, initial, threshold, attack, release) {
    let last = initial
    return (value) => {
      if (param && last !== value && (value === initial || Math.abs(value - last) >= threshold)) {
        param.setTargetAtTime(value, ctx.currentTime, value < last ? attack : release)
        last = value
      }
    }
  }
  const score = control(music.gain, 1, 0.005, 0.018, 0.16)
  const road = control(track.gain, 1, 0.005, 0.014, 0.105)
  const cutoff = control(filter?.frequency, open, 110, 0.041, 0.22)

  let speaking = false
  let bed = 1
  let motors = 1
  function apply() {
    // Strongest cue wins. Stacking a taunt with a warning must not mute
    // the road, and releasing speech must not cancel an active warning.
    score(speaking ? Math.min(0.59, bed) : bed)
    road(speaking ? Math.min(0.68, motors) : motors)
  }
  function speech(active) {
    speaking = active
    apply()
  }
  function update(c, count) {
    if (!c || count > 0) {
      bed = 1
      motors = 1
      cutoff(c ? Math.min(open, 4600) : open)
    } else {
      const speed = Math.min(1, Math.max(0, c.v / 49))
      const charge = Math.min(1, (c.tier || 0) / 3)
      const push = Math.min(1, c.boost || 0)
      const link = Math.min(1, (c.chain || 0) / 3)
      const skill = Math.min(1, charge * 0.55 + push * 0.7 + link * 0.4)
      const energy = Math.min(1, 0.62 * speed + 0.38 * skill + (c.lap >= 2 ? 0.11 : 0))
      // A normal landing also compresses the chassis for 89 ms. Save the
      // momentary muffled sound for actual strikes and heavy barrier hits.
      const impact = Math.min(1, Math.max(0, ((c.hit || 0) - 0.09) / 0.135, (c.stun || 0) * 2))
      const danger = c.mark ? (c.mark < 0.36 ? 1 : 0.67) : 0
      const accent = Math.min(1, Math.max((c.exitPerfect || 0) * 2, (c.parry || 0) * 3, (c.confirm || 0) * 3))
      bed = Math.min(0.84 + 0.25 * energy, 1.09 - Math.max(0.55 * danger, 0.58 * impact, 0.28 * accent))
      motors = 1 - Math.max(0.46 * danger, 0.38 * impact, 0.29 * accent)
      cutoff(Math.min(open, 6100 + 12500 * energy) * (1 - 0.73 * impact))
    }
    apply()
  }
  return { music, track, update, speech }
}
