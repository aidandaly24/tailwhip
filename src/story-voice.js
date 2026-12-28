// Reuse one element so that the first user gesture also unlocks subsequent lines on iOS.
// The scene clock is still authoritative if playback is blocked, stalled or unavailable.
let player, active, failed, previous
export function speak(scene, settings) {
  if (!scene || !settings.voices || !settings.sound) {
    if (player && active) {
      player.pause()
      player.removeAttribute('src')
      player.load()
      active = null
    }
    return
  }
  const key = '' + scene.index + Number(scene.ending) + scene.line
  const paused = scene.paused || document.hidden
  if (key !== active) {
    player ??= new Audio()
    player.pause()
    active = key
    failed = false
    previous = true
    player.src = '/story/' + key + '.mp3'
    player.onerror = () => { if (key === active) failed = true }
  }
  if (paused !== previous && !failed) {
    previous = paused
    if (paused) player.pause()
    else player.play().catch(() => { if (key === active && !previous) failed = true })
  }
}
export function talking() {
  return active && !failed && !player.ended && !player.paused
}
