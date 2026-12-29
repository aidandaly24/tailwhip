const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const base = process.env.URL || 'http://localhost:' + (process.env.QA_PORT || 4173)
;(async () => {
  const b = await chromium.launch({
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
    async function open(url) {
      const p = await b.newPage({
        ignoreHTTPSErrors: Boolean(process.env.CODEX_PROXY_CERT),
        viewport: { width: 760, height: 460 },
      })
      p.setDefaultTimeout(70000)
      p.on('console', (e) => {
        console.log(e.text().slice(0, 190))
      })
      p.on('pageerror', (e) => console.log(e))
      await p.goto(url + (url.includes('?') ? '&' : '?') + 'qa')
      await p.waitForSelector('body[data-ready]', { state: 'attached' })
      return p
    }
    let press = (p, btn) => p.locator('[data-action="' + btn + '"]').click()
    const portable = process.argv.includes('--portable')
    const club = process.argv.includes('--club')
    let clubUrl
    const a = await open(base + (portable ? '/?portable' : '/'))
    await press(a, 'garage')
    await press(a, 'look-1')
    await press(a, 'home')
    await press(a, 'pit')
    await press(a, 'friends')
    if (portable || club) {
      await press(a, 'clubs')
      await a.fill('#club-title', 'Night Drivers')
      await press(a, 'clubnew')
      clubUrl = await a.locator('#social-link').inputValue()
      await press(a, 'clubhost')
    }
    await a.locator('#room-name').fill('Skipper')
    await press(a, 'hostroom')
    const link = await a.locator('#link').inputValue()
    console.log('created room')
    if (portable) assert.match(link, /&team=[a-f0-9]{32}/)
    if (club) {
      assert.match(clubUrl, /\?club=[a-f0-9]{32}$/)
      assert.match(link, /&club=[a-f0-9]{32}/)
    }
    const g = await open(club ? clubUrl : link)
    if (club) await press(g, 'clubjoin')
    await g.locator('#room-name').fill('SeaFox')
    await press(g, 'driver-1')
    assert.equal(await g.locator('#room-name').inputValue(), 'SeaFox')
    await press(g, 'join')
    await a.waitForSelector('[data-action="launch"]')
    console.log('joined room')
    await a.locator('#link').waitFor()
    if (process.argv.includes('--bots')) {
      await press(a, 'launch')
      for (const p of [a, g])
        await p.waitForFunction(() => qa.mode === 'race' && qa.cars.filter((c) => c.bot).length === 6)
      await a.waitForFunction(() => qa.net.now() > qa.net.epoch + 200)
      await a.evaluate(() => {
        qa.tick(0.08)
        qa.cars[0].d = 3670.81
        qa.cars[0].lap = 2
        qa.cars[0].v = 36
      })
      await a.waitForFunction(() => {
        qa.tick(0.1)
        return qa.mode === 'spectate'
      })
      console.log('Spectating after an early finish')
      const current = await a.locator('.watch b').textContent()
      await press(a, 'lens')
      await a.evaluate(() => qa.render(0.03))
      assert.match(await a.locator('[data-action=lens]').innerText(), /trackside/i)
      await press(a, 'lens')
      await a.evaluate(() => qa.render(0.03))
      assert.match(await a.locator('[data-action=lens]').innerText(), /aerial/i)
      await press(a, 'watch-next')
      assert.notEqual(await a.locator('.watch b').textContent(), current)
      await press(a, 'standings')
      assert.equal(await a.evaluate(() => qa.mode), 'results')
      console.log('Switched watch target. Starting rematch.')
      while (await a.locator('.reveal').count()) await press(a, 'collect')
      if (await a.locator('.film').count()) await press(a, 'film-stop')
      await press(a, 'rematch')
      await Promise.all(
        [a, g].map((p) => p.waitForFunction(() => qa.mode === 'race' && qa.net.log.length === 1)),
      )
      assert.equal(await a.evaluate(() => qa.career.races), 1)
      console.log('Rematch with 6 CPUs started')
      await a.waitForFunction(() => qa.net.now() >= qa.net.epoch - 2900)
      for (const p of [g, a]) {
        await p.evaluate(() => qa.tick(0.05))
        await press(p, 'pause')
        const sound = p.getByRole('switch', { name: 'Game sound' })
        await sound.click()
        assert.equal(await sound.getAttribute('aria-checked'), 'false')
        await sound.press('Space')
        assert.equal(await sound.getAttribute('aria-checked'), 'true')
        assert.ok(await p.evaluate(() => qa.mode === 'race' && !!qa.net))
        await press(p, 'home')
      }
      console.log('Bots, spectating, changing live camera, standings and instant rematch passed')
      return
    }
    await press(a, 'bots')
    await a.waitForFunction(() => !qa.net.fill)
    await g.waitForFunction(() => !qa.net.fill)
    await press(a, 'launch')
    for (let p of [a, g]) await p.waitForFunction(() => qa.mode === 'race')
    for (const p of [a, g]) {
      assert.equal(await p.evaluate(() => qa.cars.find((c) => c.slot === 0).look), 1)
      assert.equal(await p.evaluate(() => qa.cars.find((c) => c.slot === 1).look), 0)
    }
    let states = () =>
      Promise.all(
        [a, g].map((p) =>
          p.evaluate(() => ({
            epoch: qa.net.epoch,
            slot: qa.net.slot,
            ws: qa.net.live,
            age: qa.net.now() - qa.net.epoch,
            offset: qa.net.offset,
            ping: qa.net.latency,
            mode: qa.mode,

            drivers: qa.cars.map((c) => [c.slot, c.d, c.color]),
          })),
        ),
      )
    let initial = await states()
    console.log(JSON.stringify(initial))
    assert.equal(initial[0].epoch, initial[1].epoch)
    // Sample the shared countdown on both machines. The guest holds early,
    // the host waits for the second light. Neither is allowed to move yet.
    await g.keyboard.down('ArrowUp')
    await g.evaluate(() => qa.tick(0.08))
    await a.waitForFunction(() => qa.net.epoch - qa.net.now() <= 1800)
    await a.keyboard.down('w')
    await Promise.all([a, g].map((p) => p.evaluate(() => qa.tick(0.08))))
    for (const p of [a, g]) assert.equal(await p.evaluate(() => qa.cars[0].v), 0)
    await a.waitForFunction(() => qa.net.now() - qa.net.epoch > 0)
    for (let i = 0; i < 26; i++) {
      await Promise.all(
        [a, g].map((p) =>
          p.evaluate(() => (qa.mode === 'race' ? qa.tick(0.08) : console.log(qa.mode, qa.net?.error))),
        ),
      )
      if (i % 10 === 0) console.log(JSON.stringify(await states()))
      await new Promise((r) => setTimeout(r, 100))
    }
    assert.equal(await a.evaluate(() => qa.cars[0].startGrade), 2)
    assert.equal(await g.evaluate(() => qa.cars[0].startGrade), 0)
    console.log('Online start timing validated for both drivers')
    let current = await states()
    console.log(JSON.stringify(current))
    assert(current.every((o) => o.drivers.every((d) => d[1] > -4)))
    assert.equal(await a.evaluate(() => qa.cars[1].character), 1)
    await a.evaluate(() => {
      qa.cars[0].roll = 0
      qa.cars[0].item = 'pulse'
    })
    await a.keyboard.down('e')
    await a.waitForFunction(() => {
      qa.tick(0.04)
      return qa.cars[0].stats.uses === 1
    })
    await a.keyboard.up('e')
    await g.waitForFunction(() => qa.cars[0].stun > 0, null, { timeout: 10000 })
    console.log('pulse received', await g.evaluate(() => qa.cars[0].stun))
    // Put the host well ahead, outside normal projectile range. The warning
    // must arrive before impact and the guest must see exactly one hit.
    // Keep the test on the straight before the avalanche at 286 m.
    await a.evaluate(() => {
      Object.assign(qa.cars[0], { d: 163, x: 0, yaw: 0, heading: 0, slide: 0, immune: 0, shield: 0 })
    })
    await g.waitForFunction(
      () => {
        qa.tick(0.04)
        return qa.cars[1].d > 150 && !qa.cars[0].stun
      },
      null,
      { timeout: 7000 },
    )
    await g.evaluate(() => {
      Object.assign(qa.cars[0], { roll: 0, item: 'crown', heldUse: false })
    })
    await g.keyboard.down('e')
    await g.waitForFunction(
      () => {
        qa.tick(0.04)
        return qa.cars[0].effect === 10
      },
      null,
      { timeout: 7000 },
    )
    await g.keyboard.up('e')
    await a.waitForFunction(
      () => {
        qa.tick(0.04)
        return qa.cars[0].mark > 0 && !document.querySelector('#crown-alert').hidden
      },
      null,
      { timeout: 7000 },
    )
    await a.waitForFunction(
      () => {
        qa.tick(0.04)
        return qa.cars[0].reaction === 10
      },
      null,
      { timeout: 7000 },
    )
    await g.waitForFunction(
      () => {
        qa.tick(0.04)
        return qa.cars[1].reaction === 10
      },
      null,
      { timeout: 7000 },
    )
    assert.equal(await g.evaluate(() => qa.cars[0].stats.hits), 1)
    console.log('Long-range Crownshot warned, hit and replicated')
    for (let p of [a, g])
      await p.evaluate(() => {
        qa.cars[0].d = 3670.81
        qa.cars[0].lap = 2
        qa.tick(0.1)
      })
    // The QA clock is paused. Both pages must keep ticking until the
    // last driver crosses and the other page exits spectator mode.
    await Promise.all(
      [a, g].map((p) =>
        p.waitForFunction(
          () => {
            qa.tick(0.1)
            return qa.mode === 'results'
          },
          null,
          { timeout: 12000 },
        ),
      ),
    ).catch(async (e) => {
      console.log('Finish timeout', JSON.stringify(await states()))
      throw e
    })
    for (let p of [a, g]) await p.waitForFunction(() => qa.cars.every((c) => c.done))
    console.log('both finished')
    if (portable) {
      for (const p of [a, g])
        await p.waitForFunction(
          () => {
            const r = JSON.parse(localStorage.getItem('apexCareerV1')).history[0]
            return r?.team && r.entries.length === 2
          },
          null,
          { timeout: 6000 },
        )
      console.log('Device club results saved by both racers')
    }
    for (const p of [a, g]) assert.equal(await p.evaluate(() => qa.career.races), 1)
    while (await a.locator('.reveal').count()) await press(a, 'collect')
    if (await a.locator('.film').count()) await press(a, 'film-stop')
    assert.equal(await a.locator('.scores .own strong').textContent(), 'Skipper')
    assert.match(await a.locator('.scores').textContent(), /SeaFox/)
    await a.setViewportSize({ width: 393, height: 690 })
    await a.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))))
    await a.evaluate(() => qa.ceremony(1.55))
    await a.waitForFunction(
      () => Number(getComputedStyle(document.querySelector('.friend-finish article')).opacity) === 1,
    )
    assert.ok(
      await a
        .locator('.scores')
        .evaluate(
          (el) => el.getBoundingClientRect().bottom <= el.closest('article').getBoundingClientRect().bottom,
        ),
    )
    await a.screenshot({ path: 'qa/friends-final.png', animations: 'disabled' })
    await press(a, 'board-cup')
    assert.equal(await a.locator('.scores li').count(), 2)
    await press(a, 'reset')
    for (let p of [a, g]) await p.waitForFunction(() => qa.mode === 'lobby')
    assert.equal(await g.evaluate(() => qa.net.log.length), 1)
    await press(g, 'vote-11')
    await press(a, 'vote-11')
    await a.waitForFunction(() => qa.net.course === 11)
    console.log('rematch ready')
    await press(g, 'home')
    await press(a, 'home')
    await a.waitForTimeout(500)
    if (club) {
      for (const [p, driver] of [
        [a, 'Skipper'],
        [g, 'SeaFox'],
      ]) {
        await press(p, 'pit')
        await press(p, 'friends')
        await press(p, 'clubs')
        await p.locator('.club-row').first().click()
        await p.waitForSelector('.club-rows .mine')
        assert.match(await p.locator('.club-rows .mine').innerText(), new RegExp(driver, 'i'))
        assert.equal(await p.locator('.club-rows li').count(), 2)
        assert.equal(await p.locator('.club-time').count(), 1)
      }
      console.log('Both club members see shared points and track records after leaving the room')
      await a.screenshot({ path: 'qa/club-records.png' })
    }
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
