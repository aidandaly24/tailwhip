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
      isMobile: !process.env.DESK,
      hasTouch: !process.env.DESK,
      deviceScaleFactor: Number(process.env.DPR || 1),
      viewport: { width: process.env.DESK ? 1120 : 393, height: process.env.DESK ? 660 : 690 },
    })
    page.on('pageerror', (err) => {
      throw err
    })
    page.on('console', (msg) => {
      if (msg.type() === 'error') console.log(msg.text())
    })
    page.setDefaultTimeout(90000)

    await page.addInitScript(() => {
      let state = 42
      Math.random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
    })
    await page.goto(base + '/?qa')
    await page.waitForSelector('body[data-ready]', { state: 'attached' })
    const step = (s) => page.evaluate((s) => qa.step(s, 1), s)
    const screen = (k) =>
      page.screenshot({ path: 'qa/' + (process.env.PREFIX || 'handling') + '-' + k + '.png' })
    await page.evaluate(() => qa.start())
    await step(3.43)
    await screen('grid')
    await page.keyboard.down('w')
    await step(1.83)
    await screen('go')
    await page.keyboard.up('w')
    await page.evaluate(() => {
      qa.start('trial')
      qa.step(5.99, 0)
      Object.assign(qa.cars[0], { d: 705, x: 0, v: 34, heading: 0, slide: 0 })
    })
    await step(0)
    await screen('entry')
    await page.keyboard.down('w')
    await page.keyboard.down('d')
    await page.keyboard.down('Space')
    for (const seconds of [0.25, 0.25, 0.25, 0.25, 0.25, 0.25]) await step(seconds)
    await screen('turn')
    console.log(
      'at 1.5 s',
      await page.evaluate(() => {
        const { v, x, tier, blocked } = qa.cars[0]
        return { v, x, tier, blocked }
      }),
    )
    await page.keyboard.up('d')
    await page.keyboard.up('Space')
    await step(0.18)
    await screen('exit')
    if (!process.env.BASELINE)
      assert(await page.evaluate(() => qa.cars[0].stats.perfect === 1 && qa.cars[0].v > 38))
  } finally {
    await browser.close()
  }
})()
