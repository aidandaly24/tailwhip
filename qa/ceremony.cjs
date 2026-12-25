// Capture the actual in-game podium without overlays. Run on both builds using the same drivers and elapsed times.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  const browser = await chromium.launch({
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
    const p = await browser.newPage({
      isMobile: true,
      hasTouch: true,
      viewport: { width: 393, height: 690 },
      deviceScaleFactor: 2,
    })
    p.setDefaultTimeout(120000)
    p.on('pageerror', (error) => {
      throw error
    })
    await p.goto('http://localhost:' + (process.env.QA_PORT || 4173) + '/?qa')
    await p.waitForSelector('body[data-ready]', { state: 'attached' })
    await p.evaluate(() => {
      qa.start()
      document.querySelector('#layer').style.visibility = 'hidden'
      window.paintAt = (podium) => {
        const ranking = [qa.cars[0], qa.cars[1], qa.cars[4]]
        qa.view.draw({ mode: 'results', cars: qa.cars, ranking, time: 110, dt: 1 / 60, podium, angle: 0 })
      }
    })
    for (const ms of [0, 350, 525, 700, 775, 850, 1000, 1150, 1500, 2000]) {
      const dims = await p.evaluate((ms) => {
        if (ms > 0) paintAt(ms / 1000 - 1 / 60)
        paintAt(ms / 1000)
        let { width, height } = qa.view.renderer.domElement
        return [width, height]
      }, ms)
      console.log(ms, dims)
      if (process.argv[2] === 'tuned') assert.deepEqual(dims, [786, 1380])
      await p.screenshot({
        path: 'qa/' + process.argv[2] + '-stage-' + ms + '.png',
        clip: { x: 0, y: 0, width: 393, height: 290 },
      })
    }
  } finally {
    await browser.close()
  }
})()
