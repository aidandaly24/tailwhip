const { chromium } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  const browser = await chromium.launch({
    proxy:
      process.env.URL && (process.env.HTTPS_PROXY || process.env.https_proxy)
        ? { server: process.env.HTTPS_PROXY || process.env.https_proxy }
        : undefined,
    executablePath: process.env.CHROME || chromium.executablePath(),
    args: [
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
    ],
  })
  try {
    const base = process.env.URL || 'http://localhost:' + (process.env.QA_PORT || 4173)
    const page = await browser.newPage({
      ignoreHTTPSErrors: Boolean(process.env.CODEX_PROXY_CERT),
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: Number(process.env.DPR || 1),
      viewport: { width: 540, height: 900 },
    })
    page.on('pageerror', (err) => {
      throw err
    })
    page.on('console', (msg) => {
      if (msg.type() === 'error') console.log(msg.text())
    })
    page.setDefaultTimeout(90000)

    // Render the game's own mixer onto an offline clock, since WebGL capture
    // on a software renderer runs more slowly than playback on a device.
    const fs = require('node:fs')
    const out = process.env.OUT || '/tmp/tailwhip-frames'
    fs.mkdirSync(out, { recursive: true })
    await page.addInitScript(() => {
      localStorage.apexCareerV1 = JSON.stringify({
        career: { xp: 5200, stars: Array(10).fill(3), aerial: true, cups: [3, 3, 3] },
        settings: { character: 1, quality: 'high', track: 4 },
        fresh: [],
      })
      const ctx = (window.offline = new OfflineAudioContext(2, 44100 * 8, 44100))
      window.clock = 0
      window.samples = 0
      window.events = []
      window.AudioContext = class {
        get destination() {
          return ctx.destination
        }
        get currentTime() {
          return window.clock
        }
        resume() {
          return Promise.resolve()
        }
        suspend() {
          return Promise.resolve()
        }
        createGain() {
          return ctx.createGain()
        }
        async decodeAudioData(buf) {
          const b = await ctx.decodeAudioData(buf)
          window.samples++
          return b
        }
        createBufferSource() {
          const node = ctx.createBufferSource()
          const start = node.start.bind(node)
          node.start = (when, offset = 0, duration) => {
            if (node.buffer.duration > 30 || (!node.loop && Math.abs(node.buffer.duration - 14.4) < 0.04))
              window.events.push([window.clock, node.buffer.duration, offset])
            start(when || window.clock, offset, duration)
          }
          return node
        }
      }
    })
    await page.goto(base + '/?qa')
    await page.waitForSelector('body[data-ready]', { state: 'attached' })
    await page.locator('[data-action="driver-0"]').tap()
    await page.waitForFunction(() => window.samples >= 1)
    await page.evaluate(() => {
      const canvas = (window.shot = document.createElement('canvas'))
      canvas.width = canvas.height = 540
    })
    if (process.env.MIX_ONLY)
      await page.evaluate(() => {
        qa.view.draw = () => {}
      })
    const fps = 30
    for (let i = 0; i < (process.env.RACE_ONLY ? 150 : fps * 8); i++) {
      if (process.env.RACE_ONLY && i < 60) continue
      if (i === 60) {
        await page.evaluate(() => {
          window.clock = 2
          qa.settings.character = qa.settings.color = 2
          qa.start()
          qa.step(0.01, 0)
        })
        await page.waitForFunction(() => window.samples >= 14)
      }
      const result = await page.evaluate(
        ({ i, fps, mixOnly }) => {
          window.clock = i / fps
          if (i === 60) {
            qa.step(5.11, 0)
            Object.assign(qa.cars[0], { d: qa.ramps.find((r) => !r.side).d - 26, v: 35, x: 0 })
          }
          const car = qa.cars[0]
          if (car?.air && car.flight < 0.05 && !car.trick)
            document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true }))
          if (i === 108)
            document.body.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', bubbles: true }))
          if (i === 150) {
            console.assert(car.stats.tricks, 'Trick was not performed')
            Object.assign(car, { d: 3 * 1341.0361621533048 - 0.03, lap: 2, x: 0 })
            qa.cars[1].character = 0
            qa.cars[2].character = 1
          }
          qa.render(1 / fps)
          if (mixOnly) return null
          const src = qa.view.renderer.domElement
          const top = qa.mode === 'results' ? 0 : qa.mode === 'home' ? 108 : 178
          const c = window.shot.getContext('2d')
          c.drawImage(src, 0, (top * src.height) / 900, src.width, src.height * 0.6, 0, 0, 540, 540)
          return {
            frame: window.shot.toDataURL('image/jpeg', 0.973).split(',')[1],
            info: [i, qa.mode, car?.air, car?.trick, src.width],
          }
        },
        { i, fps, mixOnly: !!process.env.MIX_ONLY },
      )
      if (!result) continue
      if (i % 15 === 0) console.log(result.info)
      fs.writeFileSync(out + '/f' + String(i).padStart(4, '0') + '.jpg', Buffer.from(result.frame, 'base64'))
    }
    if (process.env.RACE_ONLY) return
    const mix = await page.evaluate(async () => {
      const b = await window.offline.startRendering()
      const stereo = new Int16Array(b.length * 2)
      for (let c = 0; c < 2; c++) {
        const x = b.getChannelData(c)
        for (let i = 0; i < x.length; i++)
          stereo[2 * i + c] = Math.min(32767, Math.max(-32767, Math.round(32767 * x[i])))
      }
      const bytes = new Uint8Array(stereo.buffer)
      let raw = ''
      for (let i = 0; i < bytes.length; i += 32000)
        raw += String.fromCharCode(...bytes.subarray(i, i + 32000))
      return { events: window.events, audio: btoa(raw) }
    })
    console.log(mix.events)
    fs.writeFileSync(out + '/mix.raw', Buffer.from(mix.audio, 'base64'))
    assert.deepEqual(
      mix.events.map(([, duration]) => Math.round(duration)),
      [48, 40, 14, 14],
    )
  } finally {
    await browser.close()
  }
})()
