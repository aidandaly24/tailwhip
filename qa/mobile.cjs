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
      deviceScaleFactor: 3,
      viewport: { width: 393, height: 690 },
    })
    page.on('pageerror', (err) => {
      throw err
    })
    page.on('console', (msg) => {
      if (msg.type() === 'error') console.log(msg.text())
    })
    page.setDefaultTimeout(90000)
    await page.goto(base + '/?qa')
    await page.waitForSelector('body[data-ready]', { state: 'attached' })
    const prefix = process.argv[2] || 'mobile'
    const results = {}
    const snap = async (name, seconds) => {
      results[name] = await page.evaluate(
        ([name, seconds]) => {
          if (name === 'grid') qa.start()
          if (seconds) qa.step(seconds, 0)
          const { renderer, camera } = qa.view
          const info = renderer.info
          info.autoReset = false
          info.reset()
          const state = qa.step(0, 1)
          return {
            ...state,
            camera: camera.position.toArray(),
            width: renderer.domElement.width,
            height: renderer.domElement.height,
            ...info.render,
            ...info.memory,
          }
        },
        [name, seconds],
      )
      console.log(name, results[name])
      await page.screenshot({ path: 'qa/' + prefix + '-' + name + '.png', scale: 'device', timeout: 60000 })
    }
    await snap('home', 0)
    await snap('grid', 2.25)
    await snap('start', 3.5)
    require('fs').writeFileSync('qa/' + prefix + '.json', JSON.stringify(results, null, 2))
    assert(results.start.v > 0)
  } finally {
    await browser.close()
  }
})()
