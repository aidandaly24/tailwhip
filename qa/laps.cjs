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
      deviceScaleFactor: Number(process.env.DPR || 2),
      viewport: { width: 393, height: 690 },
    })
    page.on('pageerror', (err) => {
      throw err
    })
    page.on('console', (msg) => {
      if (msg.type() === 'error') console.log(msg.text())
    })
    page.setDefaultTimeout(90000)
    await page.goto(base + '/test-drive?qa')
    await page.waitForSelector('body[data-ready]', { state: 'attached' })
    const tracks = await import('../src/courses.js')
    const { sites } = await import('../src/sector-plan.js')
    for (const i of [8, 5, 1, 0, 11, 7, 4, 2, 6, 3, 9, 10]) {
      tracks.selectCourse(i)
      const info = await page.evaluate(
        ([track, d]) => {
          qa.settings.track = track
          qa.settings.character = 0
          qa.settings.sound = false
          qa.start()
          qa.step(6.2, 0)
          Object.assign(qa.cars[0], { d, x: 0, v: 36, lap: 2, item: 'nitro', reserve: 'shield', roll: 0 })
          qa.step(0, 2)
          return [qa.track, qa.view.renderer.info.render.calls]
        },
        [i, 2 * tracks.L + sites[i].d - 17],
      )
      assert.equal(info[0], i)
      console.log('Approach', sites[i].name, info)
      await page.screenshot({ path: 'qa/' + (process.env.PREFIX || 'lap') + '-' + i + '.png' })
    }
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
