// Shared phone fixture for browser checks. Each run gets an empty, temporary
// profile. The same checks can target a deployed build without a game account.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')

module.exports = async function playtest(run, path = '/') {
  const proxy = process.env.HTTPS_PROXY || process.env.https_proxy
  const browser = await chromium.launch({
    proxy: process.env.URL && proxy ? { server: proxy } : undefined,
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
      reducedMotion: process.env.REDUCED ? 'reduce' : 'no-preference',
      viewport: { width: 393, height: 765 },
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (e) => {
      if (/shader error|not compiled|invalid operation|webgl.*context lost/i.test(e.text()))
        errors.push(e.text().slice(0, 600))
    })
    page.setDefaultTimeout(90000)
    await page.addInitScript(() => {
      let x = 448
      Math.random = () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296
    })
    const ready = async () => {
      await page.waitForSelector('body[data-ready]', { state: 'attached' })
      await page.evaluate(() => {
        qa.settings.sound = false
      })
    }
    const open = async (path) => {
      await page.goto(base + path + (path.includes('?') ? '&' : '?') + 'qa')
      await ready()
    }
    const tap = (key) =>
      page
        .locator('[data-action="' + key + '"]')
        .first()
        .tap()
    const step = (s = 0, n = 0) => page.evaluate(([s, n]) => qa.step(s, n), [s, n])
    const snap = async (label) => {
      await step(0, 1)
      await page.screenshot({
        path: 'qa/' + (process.env.PREFIX || 'race') + '-' + label + '.png',
        animations: 'disabled',
      })
    }
    const collect = async () => {
      while (await page.locator('.reveal').count()) await tap('collect')
      if (await page.locator('.film').count()) {
        assert(!process.env.REDUCED, 'Reduced motion must suppress auto-play')
        assert(await page.evaluate(() => qa.replay.photo))
        await tap('film-stop')
      }
    }
    await open(path)
    await run({ page, open, tap, step, snap, collect })
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
}
