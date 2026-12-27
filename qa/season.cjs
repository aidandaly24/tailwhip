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
    await page.goto(base + '/?qa' + (process.env.PORTABLE ? '&portable' : ''))
    await page.waitForSelector('body[data-ready]', { state: 'attached' })
    const snap = async (name) => {
      await page.screenshot({ path: 'qa/season-' + name + '.png', animations: 'disabled', timeout: 60000 })
      console.log('captured', name)
    }
    const tap = async (name) => page.locator('[data-action="' + name + '"]').tap()
    const step = (s = 0, n = 1) => page.evaluate(([s, n]) => qa.step(s, n), [s, n])
    const collect = async () => {
      while (await page.locator('.reveal').count()) await tap('collect')
    }
    const screen = async (name) => {
      await step()
      await snap(name)
    }
    await tap('garage')
    await screen('garage')
    await tap('mastery-0')
    await snap('mastery')
    await tap('dress-0')
    assert.equal(await page.evaluate(() => qa.career.hiddenGear), 1)
    await tap('dress-0')
    await tap('garage')
    await tap('home')
    if (!process.env.URL) {
      await tap('pit')
      await tap('friends')
      await tap('clubs')
      await page.fill('#club-title', 'Sunday Racers')
      await tap('clubnew')
      await page.waitForSelector('[data-action=clubhost]', { timeout: 5000 })
      await snap('club')
      await tap('clubhost')
      await page.fill('#room-name', 'Ember')
      await tap('hostroom')
      await page.waitForSelector('#link', { timeout: 8000 })
      assert.match(
        await page.inputValue('#link'),
        process.env.PORTABLE ? /&team=[a-f0-9]{32}/ : /&club=[a-f0-9]{32}/,
      )
      await snap('room')
      await page.goto(base + '/?qa' + (process.env.PORTABLE ? '&portable' : ''))
      await page.waitForSelector('body[data-ready]', { state: 'attached' })
    }
    await page.evaluate(() => {
      qa.start()
      qa.auto()
      qa.step(250, 0)
      qa.auto(false)
    })
    await collect()
    if (!(await page.locator('.film').count())) await tap('film-play')
    await page.evaluate(() => {
      qa.render(0.05)
      qa.render(0.05)
      qa.render(0.05)
    })
    await snap('replay')
    assert.equal(await page.evaluate(() => !!qa.replay), true)
    await tap('film-stop')
    await step()
    await page.locator('.pilot-level').scrollIntoViewIfNeeded()
    await snap('awards')
    assert(await page.locator('.honors b').count())
    assert(await page.evaluate(() => qa.career.mastery[0] > 0))
    await page.evaluate(() => {
      qa.start('trial')
      qa.auto()
      qa.step(250, 0)
      qa.auto(false)
    })
    await collect()
    assert(await page.locator('.ghost-share').count())
    if (!process.env.URL || process.env.TEST_GHOST) {
      page.on('response', (r) => {
        if (r.url().includes('api/paddock')) console.log('Ghost', r.status())
      })
      await tap('share-ghost')
      await page.waitForSelector('#social-link', { timeout: 15000 })
      const link = await page.inputValue('#social-link')
      if (!process.env.PORTABLE) assert.match(link, /\?ghost=[a-f0-9]{32}$/)
      await screen('share')
      await page.goto(link.includes('#') ? link.replace('#', '?qa&portable#') : link + '&qa')
      await page.waitForSelector('body[data-ready]', { state: 'attached' })
      await page.waitForSelector('[data-action=ghostgo]', { timeout: 6000 })
      await snap('challenge')
      if (process.env.PORTABLE) {
        await page.reload()
        await page.waitForSelector('body[data-ready]', { state: 'attached' })
        await page.waitForSelector('[data-action=ghostgo]', { timeout: 6000 })
      }
      await tap('ghostgo')
      await step(6)
      assert(await page.evaluate(() => !!qa.ghost))
    }
    console.log('Mastery, finish replay, race awards and ghost checks passed')
  } finally {
    await browser.close()
  }
})().catch((err) => {
  console.error(err)
  process.exit(1)
})
