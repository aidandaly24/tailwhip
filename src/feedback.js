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
    fuse: down(5),
    party: down(12),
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
    64 * !!c.parry +
    128 * !!c.whip +
    256 * !!(c.fusionTime || c.surfFlash)
  const flags = c === last ? now & ~state : 0
  const tier = c === last && c.tier > previousTier
  last = c
  state = now
  previousTier = c.tier
  if (!flags && !tier) return
  const [duration, weakMagnitude, strongMagnitude] = pulse(c, flags, tier)
  try {
    if (pad?.vibrationActuator?.playEffect)
      pad.vibrationActuator
        .playEffect('dual-rumble', {
          startDelay: 0,
          duration,
          weakMagnitude,
          strongMagnitude,
        })
        ?.catch(() => {})
    else if (touch) navigator.vibrate?.(Math.round(duration * 0.56))
  } catch {}
}

// Resolve one physical pulse per frame, even when a trick also fires boost.
export function pulse(c, flags, tier) {
  if (flags & 1 && (c.stun || c.iced || !c.landed || c.hit > 0.09)) {
    const force = c.stun || c.iced ? 1 : Math.min(1, c.hit * 4)
    return [Math.round(35 + 72 * force), 0.41 + 0.36 * force, 0.24 + 0.56 * force]
  }
  if (flags & 128) return [88, 0.79, 0.59]
  if (flags & 256) return [66, 0.48, 0.33]
  if (flags & 64) return [86, 0.64, 0.49]
  if (flags & 2) {
    const link = Math.min(4, Math.max(1, c.chain || 1))
    return [54 + link * 9, 0.38 + link * 0.08, 0.27 + link * 0.08]
  }
  if (flags & 8) return c.settle ? [23, 0.19, 0.14] : [57, 0.34, 0.43]
  if (flags & 4) return [43, 0.59, 0.25]
  if (flags & 32) return [34, 0.48, 0.17]
  if (tier) return [14 + 6 * c.tier, 0.2 + 0.13 * c.tier, 0.05 + 0.06 * c.tier]
  return [40, 0.42, 0.35]
}
