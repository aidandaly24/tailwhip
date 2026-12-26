const assert = require('node:assert/strict')
const playtest = require('./playtest.cjs')

playtest(async ({ page, open, tap, step, snap, collect }) => {
  await page.evaluate(() => {
    qa.start('cup')
    qa.auto()
  })
  await step(25.8)
  await snap('rival')
  const slot = await page.evaluate(() => qa.duel.opponent?.i)
  assert(slot > 0 && slot < 8)
  assert.match(await page.locator('#challenge').innerText(), /RIVAL/i)
  await step(245)
  await collect()
  const round = await page.evaluate(() => qa.series)
  assert.equal(round.rivalry.slot, slot)
  assert.equal(round.rivalry.races, 1)
  const total = await page.locator('.moments button').count()
  assert(total >= 2)
  const before = await page.evaluate(() => JSON.stringify([qa.career, qa.cars]))
  await tap('film-play')
  await page.evaluate(() => qa.render(0.05))
  await tap('film-pause')
  const seek = async (n) =>
    page.locator('#film-scrub').evaluate((slider, n) => {
      slider.value = n
      slider.dispatchEvent(new Event('input', { bubbles: true }))
    }, n)
  await seek(627)
  await snap('replay')
  const at = await page.evaluate(() => qa.replay.time)
  assert.equal(await page.evaluate(() => qa.replay.progress), 0.627)
  for (let i = 1; i <= 4; i++) {
    await tap('film-camera')
    await page.evaluate(() => qa.render(0.054))
    assert.deepEqual(await page.evaluate(() => [qa.replay.time, qa.replay.angle]), [at, i % 4])
  }
  const seen = new Set()
  for (let i = 0; i < total; i++) {
    const category = await page.evaluate(() => qa.replay.category)
    seen.add(category)
    await seek(613)
    await snap(category)
    await tap('film-next')
  }
  assert.equal(seen.size, total)
  assert(seen.has('skill') && (seen.has('personal') || seen.has('finish')))
  await tap('film-prev')
  await tap('film-stop')
  assert.equal(await page.evaluate(() => JSON.stringify([qa.career, qa.cars])), before)
  console.log('Independent clips, pause, scrub, four cameras and wraparound passed', ...seen)
  const resume = async () => {
    await open('/')
    await tap('races-cup')
    await tap('continue')
    await step(0.48)
    assert.equal(await page.evaluate(() => qa.series.round), 1)
    assert.deepEqual(await page.evaluate(() => qa.series.totals), round.totals)
  }
  await resume()
  assert.deepEqual(await page.evaluate(() => qa.duel.previous), round.rivalry)
  await snap('rematch')
  await page.evaluate(() => {
    const key = 'apexCareerV1',
      old = JSON.parse(localStorage.getItem(key))
    delete old.active.rivalry
    localStorage.setItem(key, JSON.stringify(old))
  })
  await resume()
  assert.equal(await page.evaluate(() => qa.duel.opponent), null)
  await page.evaluate(() => qa.auto())
  await step(27)
  assert(await page.evaluate(() => !!qa.duel.opponent))
  console.log('Resumed current and legacy cups, preserving scores and choosing a new rival where needed')
  await page.evaluate(() => {
    qa.start('trial')
    qa.auto()
  })
  await step(240)
  await collect()
  assert.equal(await page.evaluate(() => qa.reward.ghostSaved), true)
  assert.equal(await page.locator('.sector-sheet tr').count(), 4)
  await tap('solo')
  await page.evaluate(() => qa.auto())
  await step(10)
  await snap('pace')
  assert.match(await page.locator('#challenge').innerText(), /PB/)
  await step(230)
  await collect()
  const report = await page.evaluate(() => qa.reward.sectors)
  assert.equal(report.reference.length, 9)
  assert.equal(report.seconds.length, 9)
  assert(
    Math.abs(
      report.seconds.reduce((a, b) => a + b) - report.reference.reduce((a, b) => a + b) - report.delta,
    ) < 0.001,
  )
  await snap('times')
  await page.setViewportSize({ width: 320, height: 568 })
  await page.evaluate(() => qa.view.resize())
  await page.locator('.sector-sheet').scrollIntoViewIfNeeded()
  await snap('compact')
  assert.equal(await page.locator('.sector-sheet small').count(), 9)
  assert(await page.locator('.sector-sheet').evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
  console.log('Solo ghost and all nine sectors passed at two screen sizes')
}).catch((e) => {
  console.error(e)
  process.exitCode = 1
})
