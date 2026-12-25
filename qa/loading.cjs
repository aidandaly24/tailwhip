const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const base = process.env.URL || 'http://localhost:' + (process.env.QA_PORT || 4173)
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
    const page = await browser.newPage({
      ignoreHTTPSErrors: Boolean(process.env.CODEX_PROXY_CERT),
      viewport: { width: 390, height: 844 },
    })
    page.setDefaultTimeout(90000)
    const errors = []
    page.on('pageerror', (err) => errors.push(err.message))
    await page.addInitScript(() => {
      window.samples = []
      new MutationObserver(() => {
        const track = document.getElementById('load-track')
        if (!track) return
        const value = Number(track.getAttribute('aria-valuenow'))
        if (window.samples.at(-1)?.value === value) return
        window.samples.push({
          value,
          label: document.getElementById('load-percent').textContent,
          stage: document.getElementById('load-stage').textContent,
          ratio: value
            ? new DOMMatrixReadOnly(getComputedStyle(document.getElementById('load-fill')).transform).a
            : 0,
          frames: window.qa?.view.frames,
        })
      }).observe(document, { childList: true, attributes: true, subtree: true })
    })
    async function verify() {
      await page.waitForSelector('body[data-ready]', { state: 'attached' })
      const history = await page.evaluate(() => window.samples)
      console.log('Progress', history.map((item) => item.value).join(' '), history.at(-1))
      assert.equal(history[0].value, 0)
      assert.equal(history.at(-1).value, 100)
      assert(history.at(-1).frames >= 1)
      assert(history.length > 6)
      history.forEach(({ value, label, ratio }, i) => {
        assert(!i || value > history[i - 1].value)
        assert.equal(label, value + '%')
        assert(Math.abs(value / 100 - ratio) < 0.02)
      })
      await page.waitForSelector('[data-action=races]')
      assert.equal(await page.locator('#load').count(), 0)
    }
    if (!process.env.URL) {
      let release
      const hold = new Promise((resolve) => {
        release = resolve
      })
      await page.route('**/sun.hdr', async (route) => {
        await hold
        await route.continue()
      })
      await page.goto(base + '/?qa', { waitUntil: 'domcontentloaded' })
      await page.waitForFunction(() => window.samples.at(-1)?.value >= 65)
      await page.screenshot({ path: 'qa/load-phone.png' })
      await page.setViewportSize({ width: 1024, height: 620 })
      await page.screenshot({ path: 'qa/load-desktop.png' })
      assert.equal(await page.locator('body').getAttribute('data-ready'), null)
      release()
      await verify()
      await page.unroute('**/sun.hdr')
      await page.route('**/ridge.webp', (r) => r.abort())
      await page.reload()
      await page.waitForSelector('#load.failed button')
      assert(!(await page.evaluate(() => window.samples.some((x) => x.value === 100))))
      await page.unroute('**/ridge.webp')
      await page.click('#load.failed button')
      await verify()
      console.log('Network error and retry passed')
    } else {
      await page.goto(base + '/?qa')
      await verify()
    }
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.reload()
    await verify()
    await page.locator('[data-action=races]').click()
    assert.equal(await page.locator('[data-action^=track-]').count(), 12)
    await page.locator('[data-action=launchsolo]').click()
    assert.equal(await page.evaluate(() => qa.mode), 'race')
    assert.deepEqual(errors, [])
    console.log('Reload and race start passed')
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
