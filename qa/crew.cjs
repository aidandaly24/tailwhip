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
    const touch = process.argv.includes('--touch')
    const wide = process.argv.includes('--wide')
    const tag = process.env.URL ? 'live' : touch ? 'touch' : wide ? 'big' : 'small'
    const page = await browser.newPage({
      ignoreHTTPSErrors: Boolean(process.env.CODEX_PROXY_CERT),
      viewport: touch
        ? { width: 390, height: 844 }
        : wide
          ? { width: 1440, height: 900 }
          : { width: 620, height: 520 },
      isMobile: touch,
      hasTouch: touch,
    })
    page.on('pageerror', (err) => {
      throw err
    })
    page.on('console', (msg) => {
      if (msg.type() === 'error') console.log(msg.text())
    })
    page.setDefaultTimeout(100000)
    await page.goto(base + '/?qa')
    const loaded = () => page.waitForSelector('body[data-ready]', { state: 'attached' })
    await loaded()
    const press = (key) => {
      const target = page.locator('[data-action="' + key + '"]')
      return touch ? target.tap() : target.click()
    }
    const step = (d = 0, n = 1) => page.evaluate(([d, n]) => qa.step(d, n), [d, n])
    const snap = async (name) => {
      await page.screenshot({ path: 'qa/' + tag + '-' + name + '.png' })
      console.log('image ' + name)
    }
    await snap('menu')
    if (touch) {
      await page.setViewportSize({ width: 844, height: 390 })
      await step()
      await snap('land')
      await page.setViewportSize({ width: 390, height: 844 })
    }
    await press('driver-3')
    await step()
    await snap('preview')
    assert.equal(await page.evaluate(() => qa.settings.character), 0)
    await press('driver-1')
    await press('races')
    assert.equal(await page.locator('.route').count(), 6)
    await snap('routes')
    await press('track-0')
    await press('launchsolo')
    assert.equal(await page.evaluate(() => qa.cars[0].character), 1)
    let r = await step(5.56, 0)
    assert.equal(r.v > 0, touch)
    if (!touch) await page.keyboard.down('w')
    let tries = 0
    while (r.d < 34 && ++tries < 100) r = await step(0.05, 0)
    assert(r.d > 30)
    await step(0, 2)
    await snap('tokens')
    while (!(await page.evaluate(() => qa.cars[0].roll)) && tries++ < 140) r = await step(0.05, 0)
    assert(tries < 140)
    await step(0.09)
    await snap('reel')
    const first = await page.locator('#item-icon').innerHTML()
    await step(0.11)
    assert.notEqual(first, await page.locator('#item-icon').innerHTML())
    await step(1)
    await snap('item')
    const item = await page.evaluate(() => qa.cars[0].item)
    console.log('won', item)
    assert(item)
    if (touch) {
      const session = await page.context().newCDPSession(page)
      const box = await page.locator('.fire').boundingBox()
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }],
      })
      await step(0.045, 0)
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await step(0.02, 0)
    } else {
      await page.keyboard.down('e')
      await step(0.045, 0)
      await page.keyboard.up('e')
    }
    assert.equal(await page.evaluate(() => qa.cars[0].stats.uses), 1)
    await step(0.03)
    await snap('use')
    if (wide) return
    if (!touch) await page.keyboard.up('w')
    await page.evaluate(() => qa.auto(true))
    await step(300, 1)
    await page.evaluate(() => qa.auto(false))
    assert.equal(await page.evaluate(() => qa.mode), 'results')
    assert(await page.locator('.finish').isVisible())
    assert(await page.locator('.reveal').isVisible())
    await page.locator('.reveal-title').evaluate((el) => el.getAnimations().forEach((a) => a.finish()))
    await snap('unlocked')
    while (await page.locator('.reveal').count()) await press('collect')
    await step()
    await snap('results')
    let p = await page.evaluate(() => qa.career)
    const unlocks = await page.evaluate(() => qa.reward.unlocks.map((k) => k.id))
    const driver = unlocks.at(-1)
    console.log('race result', p.xp, 'XP, unlocked', unlocks)
    assert(unlocks.includes(2), 'Zippy should unlock after the first completed race')
    assert(p.xp >= 100 && p.races === 1)
    await press('equip')
    assert.equal(await page.evaluate(() => qa.cars[0].character), driver)
    await page.reload()
    await loaded()
    assert.equal(await page.evaluate(() => qa.settings.character), driver)
    assert.deepEqual(await page.evaluate(() => qa.career), p)
    await press('stats')
    await press('career')
    await snap('save')
    const code = await page.inputValue('#backup')
    await page.fill('#restore', 'nonsense')
    await press('inspect')
    assert((await page.innerText('#saveStatus')).includes('Invalid'))
    await press('home')
    await press('driver-0')
    await press('stats')
    await press('career')
    await page.fill('#restore', code)
    await press('inspect')
    assert.equal(await page.evaluate(() => qa.settings.character), 0)
    await press('restore')
    assert.equal(await page.evaluate(() => qa.settings.character), driver)
    assert.deepEqual(await page.evaluate(() => qa.career), p)
    console.log('Passed unlock, equip, reload, save import and driver restore.')
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
