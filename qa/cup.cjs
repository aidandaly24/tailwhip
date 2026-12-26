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
      hasTouch: true,
      viewport: { width: 1240, height: 750 },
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
    const press = async (key) => page.locator('[data-action="' + key + '"]').click()

    const draw = async (name, n = 2) => {
      if (n) await page.waitForTimeout(160)
      if (n) await page.evaluate((n) => qa.step(0, n), n)
      await page.waitForTimeout(480)
      await page.screenshot({ path: 'qa/gp-' + name + '.jpg', quality: 91 })
    }
    const size = (width, height) => page.setViewportSize({ width, height })
    await draw('home', 0)
    await press('garage')
    await draw('garage')
    await size(390, 844)
    await draw('mobilegarage')
    await press('home')
    await draw('mobile')
    await press('races')
    await draw('routes', 0)
    await press('type-cup')
    await press('set-level-0')
    await draw('cup', 0)
    await press('launchsolo')
    await draw('intro')
    async function race(index) {
      const r = await page.evaluate(() => {
        qa.auto()
        qa.step(280, 0)
        return [qa.mode, qa.series.round, qa.career.races, qa.track, qa.reward?.gain, qa.reward?.medal]
      })
      console.log('round', r)
      assert.deepEqual(r.slice(0, 4), ['results', index, index, [0, 2, 3, 1][index - 1]])
      assert(r[4] >= 100)
      while (await page.locator('.reveal').count()) await press('collect')
      if (await page.locator('.film').count()) await press('film-stop')
    }
    await race(1)
    await draw('mobilefinish')
    await page.reload()
    await page.waitForSelector('body[data-ready]', { state: 'attached' })
    await press('races-cup')
    await press('continue')
    await race(2)
    await size(844, 390)
    await draw('landfinish')
    await press('cupnext')
    await race(3)
    await press('cupnext')
    await race(4)
    await size(1240, 750)
    await draw('podium')
    await press('home')
    await press('stats')
    await draw('progress')
    await press('stats-cups')
    await draw('medals', 0)
    await press('home')
    await size(844, 390)
    await draw('landhome')
    await press('garage')
    await draw('landgarage')
    console.log('full cup + resume + standings passed')
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
