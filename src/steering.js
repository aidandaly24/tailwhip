// One captured pointer owns direction. Keep vertical travel out of steering,
// even when the thumb arcs upwards to make a sharp turn.
export const modes = { buttons: 'Buttons', drag: 'Drag', stick: 'Thumbstick' }
const clamp = (v, n) => Math.max(-n, Math.min(n, v))
export function canStart(mode, x, y, width, height) {
  return mode === 'drag' || (mode === 'stick' && x <= width * 0.56 && y >= height * 0.32)
}
// Touch.identifier and PointerEvent.pointerId are different namespaces.
// The Touch target stays at the original element when sliding across arrows.
// Bind once by target, then track the exact contact, including identifier 0.
export function stillTouching(state, event) {
  const { touches, changedTouches, type } = event
  const matches = (t) => t.target === state.target || state.target.contains(t.target)
  if (state.touchId == null && type === 'touchstart') {
    for (const t of changedTouches) {
      if (matches(t)) {
        state.touchId = t.identifier
        break
      }
    }
  }
  for (const t of touches) {
    if (state.touchId != null ? state.touchId === t.identifier : matches(t)) return true
  }
  return false
}

export function begin(mode, x, y, width, height, rect) {
  const buttons = mode === 'buttons',
    stick = mode === 'stick'
  const short = Math.min(width, height)
  const range = buttons
    ? rect.width * 0.245
    : stick
      ? Math.min(53, Math.max(34, short * 0.108))
      : Math.min(94, Math.max(54, short * 0.177))
  return { mode, center: buttons ? rect.left + rect.width / 2 : x, y, range, axis: 0 }
}
export function move(state, x, y) {
  const { mode, range } = state
  if (mode === 'buttons') {
    const raw = (x - state.center) / range
    state.axis = Math.sign(raw) * Math.min(1, Math.max(0, (Math.abs(raw) - 0.095) / 0.756))
    return
  }
  // Follow past the throw limit so a reversal always responds immediately.
  state.center = x - clamp(x - state.center, range)
  const dx = x - state.center
  const vertical = mode === 'stick' ? Math.sqrt(Math.max(0, range * range - dx * dx)) : 0
  state.dy = clamp(y - state.y, vertical)
  if (mode === 'stick') state.y = y - state.dy
  const dead = mode === 'stick' ? 3.25 : 5
  const fraction = Math.min(1, Math.max(0, (Math.abs(dx) - dead) / (range - dead)))
  state.axis = Math.sign(dx) * (fraction > 0.999 ? 1 : fraction * (0.83 + 0.17 * fraction))
  state.dx = dx
}

// At 120 Hz a fresh tap can straddle the lip of a ramp. Carry only the
// trick edge for eleven ticks. The physical drift input remains untouched.
// Apply before input encoding so the server replays the same button press.
export function trickBuffer() {
  let ticks = 0
  return {
    clear() {
      ticks = 0
    },
    sample(c, pressed) {
      if (c.stun || c.rail || c.iced || c.done) ticks = 0
      else if (c.air > 0) {
        const fire = pressed || ticks > 0
        ticks = 0
        return fire
      } else if (pressed) ticks = 11
      else if (ticks) ticks--
      return false
    },
  }
}
