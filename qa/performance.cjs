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
      viewport: { width: 393, height: 690 },
    })
    page.on('pageerror', (err) => {
      throw err
    })
    page.on('console', (msg) => {
      if (msg.type() === 'error') console.log(msg.text())
    })
    page.setDefaultTimeout(165000)
    const portraits = []
    page.on('request', (req) => {
      if (req.url().includes('/crew.webp')) portraits.push(req.url().split('/').at(-1))
    })
    await page.goto(base + '/?benchmark=1')
    await page.waitForSelector('#runTime')
    const read = () => page.evaluate(() => JSON.parse(localStorage.apexCareerV1).career)
    const initial = await read()
    await page.waitForSelector('[data-action=benchmark]')
    const label = await page.innerText('#layer')
    assert(label.includes('FPS') && label.includes('95th percentile'))
    assert.deepEqual(await read(), initial)
    console.log('Completed the in-game test without changing XP or races', portraits)
    assert.deepEqual(portraits, ['crew.webp?v=13'])
    await page.locator('[data-action="home"]').tap()
    await page.waitForSelector('[data-action="races"]')
    assert.equal(new URL(page.url()).search, '')
    console.log('Returned to menu')
  } finally {
    await browser.close()
  }
})()
