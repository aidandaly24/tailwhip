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
      viewport: { width: 860, height: 540 },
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
    await press('settings')
    await press('set-quality-fast')
    await press('set-level-0')
    await press('color-3')
    assert.equal(await page.evaluate(() => qa.settings.color), 3)
    await press('home')
    await press('controls')
    await press('home')
    await press('garage')
    await press('category-exhaust')
    assert(await page.locator('[data-action=kit-1]').isDisabled(), 'Flare exhaust should start locked')
    await press('home')
    await press('races')
    assert.equal(await page.locator('.route').count(), 12)
    await press('track-0')
    await press('launchsolo')
    const step = (seconds = 0, frames = 0) => page.evaluate(([s, n]) => qa.step(s, n), [seconds, frames])
    const opening = await step()
    assert.equal(opening.mode, 'race')
    assert(opening.count > 5)
    assert.equal((await step(5.48)).v, 0, 'Desktop should wait for throttle after the countdown')
    await page.keyboard.down('w')
    const a = await step(1.25, 1)
    await page.keyboard.up('w')
    assert(a.v > 10, 'W should accelerate to drift speed')
    await press('pause')
    assert.equal((await step(4)).time, a.time)
    await press('pause')
    await page.keyboard.down('ArrowUp')
    await page.keyboard.down('ArrowLeft')
    await page.keyboard.down('Space')
    await step(0.54)
    assert((await page.evaluate(() => qa.cars[0].tier)) >= 1, 'First drift tier should be charged')
    await page.keyboard.up('Space')
    await page.keyboard.up('ArrowLeft')
    await step(0.05)
    assert((await page.evaluate(() => qa.cars[0].boost)) > 0)
    await page.keyboard.up('ArrowUp')
    await page.evaluate(() => qa.auto(true))
    const finish = await step(300)
    await page.evaluate(() => qa.auto(false))
    assert.equal(finish.mode, 'results')
    const panel = page.locator('.finish')
    assert(await panel.isVisible())
    assert.equal(await page.evaluate(() => qa.career.races), 1)
    console.log('finish', finish, await panel.innerText())
    while (await page.locator('.reveal').count()) await press('collect')
    if (await page.locator('.film').count()) {
      assert(await page.evaluate(() => qa.replay.photo))
      await press('film-stop')
    }
    await press('solo')
    assert.equal((await step(0.5)).mode, 'race')
    await press('skip')
    assert((await step()).count <= 3)
    await step(3.2, 1)
    await press('pause')
    await press('home')
    assert.equal(await page.locator('h1').count(), 1)
    console.log('passed settings, input, drift boost, pause, 3 laps, results, restart, quit')

    await press('garage')
    await press('category-exhaust')
    await press('kit-1')
    assert.equal(await page.evaluate(() => qa.settings.exhaust), 1)
    await press('home')
    await press('races')
    await press('type-cup')
    assert.equal(await page.locator('.cup-row').count(), 3)
    await press('type-trial')
    assert(await page.locator('[data-action="track-4"]').isDisabled())
    await press('track-2')
    await press('launchsolo')
    const trial = await page.evaluate(() => [qa.track, qa.cars.length, qa.cars[0].exhaust, qa.ghost])
    assert.deepEqual(trial, [2, 1, 1, null])
    await page.evaluate(() => qa.auto(true))
    assert.equal((await step(300)).mode, 'results')
    assert(await page.evaluate(() => qa.reward.ghostSaved))
    assert.equal(await page.evaluate(() => qa.cars[0].stats.pickups), 0)
    while (await page.locator('.reveal').count()) await press('collect')
    await press('solo')
    await page.evaluate(() => qa.auto(false))
    await step(6.1, 1)
    const position = await page.evaluate(() => qa.ghost.d)
    await step(1)
    assert(
      await page.evaluate((d) => qa.ghost.d > d && qa.cars[0].v === 0, position),
      'Ghost should move independently of a parked player',
    )
    console.log('passed garage unlock, mode selection, Coconut Coast time trial and ghost playback')
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
