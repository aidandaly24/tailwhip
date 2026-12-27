const { chromium } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  const base = process.env.URL || 'http://localhost:' + (process.env.QA_PORT || 4173)
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || chromium.executablePath(),
    proxy: process.env.URL && process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined,
    args: [
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
    ],
  })
  try {
    const p = await browser.newPage({
      viewport: { width: 393, height: 690 },
      ignoreHTTPSErrors: true,
      isMobile: true,
      hasTouch: true,
    })
    p.setDefaultTimeout(90000)
    p.on('pageerror', (err) => {
      throw err
    })
    const button = (id) => p.locator('[data-action="' + id + '"]')
    const tap = (id) => button(id).tap()
    const shot = async (id) => p.screenshot({ path: 'qa/progress-' + id + '.png', animations: 'disabled' })
    const boot = async () => {
      await p.goto(base + '/?qa')
      await p.locator('body[data-ready]').waitFor({ state: 'attached' })
    }
    const checkSecrets = async () => {
      assert.doesNotMatch(
        await p.locator('#layer').innerHTML(),
        /\bRook\b|\bSol\b|\bRaven\b|\bLion\b|Land 3 tricks in a race|Win a Grand Prix cup/i,
      )
      assert.equal(await p.locator('.unknown .portrait').count(), 0)
    }
    const collect = async () => {
      while (await p.locator('.reveal').count()) await tap('collect')
      if (await p.locator('.film').count()) await tap('film-stop')
    }
    // Stage specific finishes, leaving all reward, save and menu code active.
    const finish = async (place = 1, tricks = 0) => {
      await p.evaluate(
        ([place, tricks]) => {
          qa.step(5.2, 0)
          qa.cars[0].stats.tricks = tricks
          qa.cars.forEach((c, i) => {
            c.done = 96 + (i === 0 ? place : i < place ? i : i + 1)
            c.times = [30, 32, c.done - 62]
          })
          qa.step(0.02, 0)
        },
        [place, tricks],
      )
      assert.equal(await p.evaluate(() => qa.mode), 'results')
    }
    await boot()
    await tap('driver-9')
    await p.evaluate(() => qa.render())
    await checkSecrets()
    await shot('mystery')
    await tap('garage')
    await tap('driver-8')
    await p.evaluate(() => qa.render())
    await checkSecrets()
    await shot('garage')
    await tap('home')
    await tap('stats')
    await checkSecrets()
    await shot('hints')
    await tap('stats-cups')
    await shot('cups-progress')
    await tap('stats-times')
    await shot('records')
    await tap('home')
    await tap('pit')
    await tap('friends')
    await tap('driver-9')
    await checkSecrets()
    await tap('home')
    await tap('driver-1')
    await tap('races')
    assert.equal(await p.locator('.route:disabled').count(), 11)
    await shot('fresh')
    await tap('page-1')
    assert.equal(await p.locator('.route:visible:disabled').count(), 4)
    assert.equal(await p.locator('.route:visible').count(), 4)
    const preview = await button('track-6').evaluate((el) => getComputedStyle(el, '::before').backgroundImage)
    assert.match(preview, /grand-prix\.jpg/)
    await shot('afterdark-locked')
    await tap('page-0')
    await tap('type-trial')
    assert.equal(await p.locator('.route:disabled').count(), 11)
    await tap('type-cup')
    assert.equal(await p.locator('.cup-row:disabled').count(), 2)
    await shot('cups')
    await tap('type-quick')
    await p.evaluate(() => {
      qa.settings.track = 5
    })
    await tap('launchsolo')
    assert.equal(await p.evaluate(() => qa.track), 0)
    assert(await p.evaluate(() => qa.cars.every((c) => c.character < 8)))
    await finish(7)
    assert.equal(
      await p
        .locator('.reveal .ticket b')
        .innerText()
        .then((s) => s.toLowerCase()),
      'coconut coast',
    )
    await collect()
    await tap('unlocked-2')
    assert.equal(await p.evaluate(() => qa.track), 2)
    await finish(8)
    assert.equal(await p.evaluate(() => qa.reward.access.tracks[0]), 3)
    await shot('new-track')
    await collect()
    await tap('home')
    await boot()
    await tap('races')
    assert.equal(await p.locator('.route:enabled').count(), 3)
    await shot('new-badges')
    await tap('type-cup')
    await tap('launchsolo')
    for (const place of [4, 3, 1]) {
      for (let round = 1; round <= 4; round++) {
        assert.equal(await p.evaluate(() => qa.track), (place === 1 ? [6, 7, 8, 4] : [0, 2, 3, 1])[round - 1])
        await finish(place)
        if (place === 3 && round === 4) {
          assert.equal(await p.evaluate(() => qa.reward.access.cup), 1)
          await shot('new-cup')
        }
        await collect()
        if (round < 4) await tap('cupnext')
      }
      if (place === 4) {
        assert(await p.locator('.cup-retry').count())
        await tap('home')
        await tap('races-cup')
        assert(await button('cup-1').isDisabled())
        await tap('launchsolo')
      } else if (place === 3) {
        await tap('unlocked-cup')
        assert.equal(await button('cup-1').getAttribute('aria-pressed'), 'true')
        assert(await button('cup-2').isDisabled())
        await tap('launchsolo')
      } else {
        await tap('unlocked-cup')
        assert.equal(await button('cup-2').getAttribute('aria-pressed'), 'true')
        await tap('type-quick')
        assert.equal(await p.locator('.route:enabled').count(), 9)
        await tap('page-1')
        await shot('afterdark')
        await tap('page-2')
        assert.equal(await p.locator('.route:visible:enabled').count(), 1)
        await tap('type-cup')
        await tap('launchsolo')
        for (const id of [9, 10, 11, 5]) {
          assert.equal(await p.evaluate(() => qa.track), id)
          await finish(2)
          await collect()
          if (id !== 5) await tap('cupnext')
        }
        await tap('home')
        await boot()
        await tap('races')
        assert.equal(await p.locator('.route:enabled').count(), 12)
        await tap('page-2')
        const photos = await p.locator('.route:visible').evaluateAll((cards) =>
          cards.map((card) => {
            const art = getComputedStyle(card, '::before')
            return [art.backgroundImage, art.backgroundPosition].join(' ')
          }),
        )
        assert.equal(new Set(photos).size, 4)
        assert.equal(photos.filter((style) => style.includes('grand-prix.jpg')).length, 3)
        await shot('horizon')
        await tap('track-11')
        await tap('launchsolo')
        assert.equal(await p.evaluate(() => qa.track), 11)
        await finish(1, 3)
        await collect()
        await tap('home')
        assert.equal(await p.locator('.unknown').count(), 0)
        await tap('driver-9')
        assert.equal(await p.evaluate(() => qa.settings.character), 9)
      }
    }
    // An old save with one race left. This finish earns a driver, a cup,
    // and a course at once. The claim actions must fit on small displays.
    await p.evaluate(() => {
      const old = JSON.parse(localStorage.apexCareerV1)
      old.career = { xp: 300, records: [[101], null, [110], [111]], races: 3 }
      old.settings.character = 1
      old.active = {
        id: 0,
        round: 3,
        level: 0,
        character: 1,
        grid: [1, 2, 3, 4, 5, 6, 7, 8],
        last: [0, 1, 2, 3, 4, 5, 6, 7],
        totals: [45, 36, 30, 24, 18, 12, 6, 3],
      }
      localStorage.apexCareerV1 = JSON.stringify(old)
    })
    await boot()
    await tap('races-cup')
    await tap('continue')
    assert(await p.evaluate(() => qa.cars.every((c) => c.character < 8)))
    await finish(1)
    assert.equal(await p.locator('.reveal .ticket').count(), 2)
    for (const [width, height] of [
      [320, 568],
      [667, 375],
      [393, 690],
    ]) {
      await p.setViewportSize({ width, height })
      await shot('bundle-' + width)
      const rect = await button('collect').boundingBox()
      assert(rect.y + rect.height <= height, 'collect button clipped at ' + width)
    }
    console.log(
      'Mystery slots, track chain, reload, overall P4 / bronze / gold, direct reward shortcuts and all unlocks passed',
    )
  } finally {
    await browser.close()
  }
})().catch((err) => {
  console.error(err)
  process.exit(1)
})
