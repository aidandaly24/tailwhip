// Keep recovery and crash reporting independent of the game bundle.
;(() => {
  const script = document.currentScript
  if (!script?.hasAttribute('data-health')) return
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
  const build = script.getAttribute?.('data-build') || ''
  let enabled = true
  function allowed() {
    try {
      return (
        enabled &&
        !navigator.globalPrivacyControl &&
        navigator.doNotTrack !== '1' &&
        JSON.parse(localStorage.getItem('apexCareerV1'))?.settings?.diagnostics !== false
      )
    } catch {
      return false
    }
  }
  function post(body) {
    try {
      fetch('/api/health', {
        method: 'POST',
        body,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        headers: { 'X-Race-Health': '1' },
        keepalive: true,
      }).catch(() => {})
    } catch {}
  }
  const signal = (window.raceHealth = (key) => {
    if (!allowed() || seen.has(key)) return
    seen.add(key)
    post(key)
  })
  signal.allowed = allowed
  signal.preference = (value) => {
    enabled = value !== false
    if (!enabled)
      try {
        localStorage.removeItem('tw.diagnosticDays')
      } catch {}
  }
  signal.batch = (keys) => {
    if (allowed() && keys.length) post(JSON.stringify({ keys }))
  }
  // Read only coordinates in our own bundles. Never submit an exception message,
  // raw stack, function arguments, paths, fragments, or a request URL.
  signal.error = (kind, error, event) => {
    if (!allowed() || seen.has(kind)) return
    seen.add(kind)
    const frames = []
    let name = 'Error'
    try {
      if (
        [
          'TypeError',
          'SyntaxError',
          'RangeError',
          'ReferenceError',
          'URIError',
          'DOMException',
          'WebAssemblyError',
        ].includes(error?.name)
      )
        name = error.name
      function coordinate(source, line, col) {
        const file = ['game', 'boot', 'clip-encoder'].find(
          (bundle) => source === location.origin + '/' + bundle + '.js',
        )
        if (
          file &&
          Number.isSafeInteger(line) &&
          Number.isSafeInteger(col) &&
          line > 0 &&
          col > 0 &&
          line <= 100000 &&
          col <= 10000000
        )
          frames.push([file, line, col])
      }
      for (const line of String(error?.stack || '')
        .slice(0, 5200)
        .split('\n')
        .slice(0, 24)) {
        const match = line.match(/(https:\/\/[^/\s]+\/(?:game|boot|clip-encoder)\.js):(\d+):(\d+)\)?\s*$/)
        if (match) coordinate(match[1], +match[2], +match[3])
        if (frames.length >= 6) break
      }
      if (!frames.length && event) coordinate(event.filename, event.lineno, event.colno)
    } catch {}
    const ua = navigator.userAgent || ''
    const browser = /Edg[eiA]*\//.test(ua)
      ? 'edge'
      : /Firefox|FxiOS/.test(ua)
        ? 'firefox'
        : /Chrome|Chromium|CriOS/.test(ua)
          ? 'chrome'
          : /Safari/.test(ua)
            ? 'safari'
            : 'other'
    const device =
      /iPhone|iPod|iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
        ? 'ios'
        : /Android/.test(ua)
          ? 'android'
          : 'other'
    post(JSON.stringify({ kind, name, frames, browser, device, build }))
  }
  addEventListener('error', (e) => signal.error('game_error', e.error, e))
  addEventListener('unhandledrejection', (e) => signal.error('promise_error', e.reason))
  document.addEventListener('webglcontextlost', () => signal.error('graphics_lost'), true)
  document.addEventListener('webglcontextrestored', () => signal.batch(['graphics_back']), true)
})()
// Keep recovery available even if the game module cannot be downloaded.
document.getElementById('retry-load').addEventListener('click', () => location.reload())
window.addEventListener(
  'error',
  (event) => {
    if (event.target?.tagName === 'SCRIPT' && event.target.getAttribute('src') === '/game.js') {
      window.raceHealth?.error?.('bundle_error')
      document.getElementById('load')?.classList.add('failed')
    }
  },
  true,
)
