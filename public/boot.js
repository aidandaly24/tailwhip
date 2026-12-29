// Drop data even before the game starts when browser privacy settings request it.
;(() => {
  if (!document.currentScript?.hasAttribute('data-health')) return
  const seen = new Set()
  const search = new URLSearchParams(location.search)
  if (
    location.pathname === '/test-drive' ||
    search.has('qa') ||
    search.has('benchmark') ||
    navigator.globalPrivacyControl ||
    navigator.doNotTrack === '1' ||
    location.protocol !== 'https:'
  )
    return
  window.raceHealth = (key) => {
    if (seen.has(key)) return
    try {
      if (JSON.parse(localStorage.getItem('apexCareerV1'))?.settings?.diagnostics === false) return
      seen.add(key)
      fetch('/api/health', {
        method: 'POST',
        body: key,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        headers: { 'X-Race-Health': '1' },
        keepalive: true,
      }).catch(() => {})
    } catch {}
  }
  addEventListener('error', () => window.raceHealth('game_error'))
  addEventListener('unhandledrejection', () => window.raceHealth('game_error'))
  document.addEventListener('webglcontextlost', () => window.raceHealth('graphics_lost'), true)
})()
// Keep recovery available even if the game module cannot be downloaded.
document.getElementById('retry-load').addEventListener('click', () => location.reload())
window.addEventListener(
  'error',
  (event) => {
    if (event.target?.tagName === 'SCRIPT' && event.target.getAttribute('src') === '/game.js') {
      document.getElementById('load')?.classList.add('failed')
    }
  },
  true,
)
