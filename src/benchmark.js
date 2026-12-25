// Only measure visible frames after the grid countdown. Times stay on-device.
export function summary(samples) {
  const times = Array.from(samples).sort((a, b) => a - b)
  if (!times.length) return null
  const p = (n) => times[Math.ceil(n * times.length) - 1]
  return {
    fps: Math.round((10000 * times.length) / times.reduce((a, b) => a + b, 0)) / 10,
    median: Math.round(p(0.5) * 10) / 10,
    p95: Math.round(p(0.95) * 10) / 10,
    slow: Math.round((times.filter((t) => t > 25).length * 1000) / times.length) / 10,
  }
}
export function benchmark() {
  const times = []
  let last = 0,
    elapsed = 0,
    seconds
  return (now, count, visible) => {
    const text = document.getElementById('runTime')
    if (!text || !visible || count > 0) {
      seconds = undefined
      last = elapsed = 0
      times.length = 0
      if (text) text.textContent = 'Warming up'
      return
    }
    if (last > 0) {
      times.push(now - last)
      elapsed += now - last
    }
    last = now
    if (elapsed >= 20000) return summary(times)
    if (seconds !== Math.ceil(20 - elapsed / 1000)) {
      seconds = Math.ceil(20 - elapsed / 1000)
      text.textContent = seconds + 's remaining'
    }
  }
}
