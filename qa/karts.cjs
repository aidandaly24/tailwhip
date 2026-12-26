// Capture the same grid position, focal length and lighting on each build.
const { chromium } = require('playwright')
const fs = require('node:fs')
const assert = require('node:assert/strict')
const [prefix = 'karts', ...requested] = process.argv.slice(2)
const shots = requested.length
  ? requested
  : ['sprint', 'tail', 'side', 'aero', 'rally', 'formula', 'pack', 'boost', 'chase']
;(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || chromium.executablePath(),
    proxy: process.env.URL && process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined,
    args: [
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
    ],
  })
  try {
    if (prefix === '--compare') {
      assert.equal(requested.length, 2)
      const uri = (file, mime) => 'data:' + mime + ';base64,' + fs.readFileSync(file).toString('base64')
      const page = await browser.newPage({ viewport: { width: 1154, height: 920 } })
      const frames = ['sprint', 'tail'].flatMap((shot) =>
        requested.map(
          (name) => '<div><img src="' + uri('qa/' + name + '-' + shot + '.png', 'image/png') + '"></div>',
        ),
      )
      await page.setContent(`<!doctype html><style>
    @font-face {font-family:Grid;src:url(${uri('dist/barlow-condensed.woff2', 'font/woff2')})}
    body{margin:0;background:#0c101c;display:grid;grid-template-columns:574px 574px;gap:6px}
    header{font:34px/60px Grid,sans-serif;letter-spacing:.4px;text-align:center;color:#fff3d8}
    header+header{background:#f74b0a}
    div{overflow:hidden;height:424px;position:relative}
    img{position:absolute;left:-268px;top:-210px}
   </style><header>BEFORE</header><header>AFTER</header>${frames.join('')}`)
      await page.evaluate(() => document.fonts.ready)
      fs.mkdirSync('docs/qa', { recursive: true })
      await page.screenshot({ path: 'docs/qa/karts.jpg', quality: 93 })
      return
    }
    const errors = []
    const p = await browser.newPage({ viewport: { width: 860, height: 830 }, ignoreHTTPSErrors: true })
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 480))
    })
    await p.addInitScript(() => {
      let seed = 12345
      Math.random = () => ((seed = Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
    })
    await p.goto((process.env.URL || 'http://localhost:' + (process.env.QA_PORT || 4173)) + '/?qa')
    await p.waitForSelector('body[data-ready]', { state: 'attached', timeout: 100000 })
    for (const shot of shots) {
      const phone = shot === 'phone',
        race = ['pack', 'boost', 'chase'].includes(shot)
      await p.setViewportSize(
        phone
          ? { width: 393, height: 712 }
          : race
            ? { width: 960, height: 500 }
            : { width: 860, height: 830 },
      )
      const stats = await p.evaluate(
        ({ shot, race, phone }) => {
          document.querySelector('#layer').style.visibility = phone ? 'visible' : 'hidden'
          const [body, color, angle] = {
            tail: [0, 0, -1.99],
            rear: [0, 0, Math.PI + 0.68],
            side: [0, 0, -0.87],
            face: [0, 0, 0.68],
            aero: [1, 1, 0],
            rally: [2, 5, 0],
            formula: [3, 3, 0],
            wing: [3, 3, -1.89],
            dark: [1, 7, -0.32],
          }[shot] || [0, 0, 0]
          Object.assign(qa.settings, {
            quality: phone ? 'auto' : 'high',
            body,
            color,
            wheels: body,
            character: color,
            exhaust: 0,
            sound: false,
          })
          qa.view.resize()
          if (race) {
            qa.start(shot === 'pack' ? 'quick' : 'trial')
            qa.step(5.2, 0)
            if (shot === 'boost') Object.assign(qa.cars[0], { boost: 1, v: 40, d: 102 })
          }
          if (phone) document.querySelector('[data-action=home]')?.click()
          const scene = {
            mode: race ? 'race' : 'home',
            angle,
            time: 1.81,
            dt: 1 / 60,
            cars: race ? qa.cars : [],
          }
          for (let i = 0; i < 2; i++) qa.view.draw(scene)
          const r = qa.view.renderer
          const { calls, triangles } = r.userDataStats || r.info.render
          return { calls, triangles, camera: qa.view.camera.position.toArray(), ...r.info.memory }
        },
        { shot, race, phone },
      )
      console.log(shot, stats)
      await p.screenshot({
        path: 'qa/' + prefix + '-' + shot + '.png',
        animations: 'disabled',
        timeout: 80000,
      })
      assert.deepEqual(errors, [])
    }
  } finally {
    await browser.close()
  }
})().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
