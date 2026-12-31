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
    // A disposable browser profile using the save format from before the restoration.
    await page.addInitScript(() => {
      localStorage.setItem(
        'apexCareerV1',
        JSON.stringify({
          career: { xp: 340, races: 1 },
          settings: { character: 2, color: 2 },
          fresh: [],
        }),
      )
    })
    const requests = []
    page.on('request', (req) => {
      if (req.url().includes('/crew.webp')) requests.push(req.url().split('/').at(-1))
    })
    await page.goto(base + '/?qa')
    await page.waitForSelector('body[data-ready]', { state: 'attached' })
    const snap = async (name) =>
      page.screenshot({ path: 'qa/roster-' + name + '.png', animations: 'disabled' })
    const check = async () => page.evaluate(() => [qa.settings.character, qa.career.xp, qa.career.races])
    assert.deepEqual(await check(), [2, 340, 1])
    assert.deepEqual(requests, ['crew.webp?v=13'])
    assert.equal(await page.locator('.driver').count(), 17)
    assert.equal(await page.locator('.driver.picked').getAttribute('data-action'), 'driver-2')
    assert.deepEqual(await page.locator('.lineup .driver').evaluateAll(nodes =>
      nodes.map(n => n.dataset.action)), [0,1,2,3,4,5,6,7,10,11,8,9,12,13,14,15,16].map(id => 'driver-' + id))
    await snap('zippy')
    await page.locator('[data-action="driver-0"]').tap()
    await page.evaluate(() => qa.step(0, 1))
    await snap('ember')
    assert.deepEqual(await check(), [0, 340, 1])
    await page.evaluate(() => {
      qa.start()
      qa.step(5.5, 1)
    })
    assert.deepEqual(await page.evaluate(() => [qa.mode, qa.cars[0].character]), ['race', 0])
    await page.evaluate(() => {
      const cars = qa.cars
      qa.view.draw({
        mode: 'results',
        cars,
        ranking: [cars[2], cars[0], cars[1]],
        time: 110,
        dt: 1 / 60,
        podium: 0.78,
        angle: 0,
      })
      document.querySelector('#layer').style.visibility = 'hidden'
    })
    await page.screenshot({ path: 'qa/roster-podium.png', clip: { x: 0, y: 0, width: 393, height: 290 } })
    console.log('Existing save, single portrait request, Zippy, Ember, solo start and podium passed.')
  } finally {
    await browser.close()
  }
})()
