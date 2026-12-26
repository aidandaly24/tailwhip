let pad = null,
  last = null,
  state = 0,
  previousTier = 0
export function controller() {
  try {
    pad = navigator.getGamepads?.()?.find?.((p) => p?.mapping === 'standard')
  } catch {
    pad = null
  }
  if (!pad) return null
  const axis = pad.axes[0] || 0
  const down = (i) => !!pad.buttons[i]?.pressed
  return {
    axis: Math.abs(axis) < 0.13 ? 0 : (Math.sign(axis) * (Math.abs(axis) - 0.13)) / 0.87,
    gas: down(7),
    brake: down(6),
    drift: down(0),
    use: down(1) || down(2),
    rear: down(2),
    view: down(3),
    swap: down(4),
  }
}
export function feedback(c, enabled, touch) {
  if (!enabled || !c) return
  const now =
    +!!c.hit +
    2 * !!c.exitPerfect +
    4 * !!c.confirm +
    8 * !!c.landed +
    16 * !!c.boost +
    32 * !!(c.mark && c.mark < 0.36) +
    64 * !!c.parry
  const flags = c === last ? now & ~state : 0
  const tier = c === last && c.tier > previousTier
  last = c
  state = now
  previousTier = c.tier
  if (!flags && !tier) return
  const hard = flags & 1,
    duration = hard ? 105 : flags & 64 ? 86 : flags & 2 ? 67 : tier ? 21 : 40
  try {
    if (pad?.vibrationActuator?.playEffect)
      pad.vibrationActuator
        .playEffect('dual-rumble', {
          startDelay: 0,
          duration,
          weakMagnitude: hard ? 0.77 : 0.42,
          strongMagnitude: hard ? 0.8 : tier ? 0.13 : 0.35,
        })
        ?.catch(() => {})
    else if (touch) navigator.vibrate?.(Math.round(duration * 0.56))
  } catch {}
}
