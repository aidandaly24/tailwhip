const assert = require('node:assert/strict')
const fs = require('node:fs')
const playtest = require('./playtest.cjs')

playtest(async ({ page, tap, step, snap, collect }) => {
  await page.evaluate(() => {
    qa.start('cup')
    qa.auto()
  })
  await step(270)
  await collect()
  const live = () => page.evaluate(() => JSON.stringify([qa.career, qa.cars]))
  const before = await live()
  const category = (await page.locator('[data-action="film-skill"]').count()) ? 'skill' : 'play'
  await tap('film-' + category)
  await page.evaluate(() => qa.render(0.15))
  await tap('film-studio')
  const scrub = async (v) => {
    await page.locator('#film-scrub').evaluate((s, v) => {
      s.value = v
      s.dispatchEvent(new Event('input', { bubbles: true }))
    }, v)
    await step(0, 1)
  }
  // The same flyby should stay centered through a turn or jump,
  // including when going back to a point on the other side of the track.
  for (const p of [0, 80, 200, 740, 988, 80]) {
    await scrub(p)
    const error = await page.evaluate(() => {
      const { focus } = qa.replay
      const { camera, karts } = qa.view
      const center = karts[focus].localToWorld(karts[focus].position.clone().set(0, 0.8, 0))
      center.project(camera)
      return Math.abs(center.x)
    })
    assert(error < 0.25, 'Flyby lost focus at ' + p + ': ' + error)
  }
  await scrub(712)
  await snap('studio')
  const eye = () => page.evaluate(() => qa.view.camera.position.toArray())
  const camera = await eye()
  await page.mouse.move(146, 340)
  await page.mouse.down()
  await page.mouse.move(94, 403, { steps: 6 })
  await page.mouse.up()
  await tap('film-in')
  await snap('orbit')
  assert.notDeepEqual(await eye(), camera)
  assert.equal(
    await page
      .locator('[data-action="film-camera"]')
      .innerText()
      .then((t) => t.toLowerCase()),
    'orbit',
  )
  const checkDownload = async () => {
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('.studio a[download]').click(),
    ])
    const name = download.suggestedFilename()
    const file = await download.path()
    assert.match(name, /^tailwhip-[a-z]+-[0-9]+\.(png|webm|mp4)$/)
    const size = fs.statSync(file).size
    assert(size > 10000)
    if (process.env.CAPTURE_DIR) await download.saveAs(process.env.CAPTURE_DIR + '/' + name)
    console.log(name, size, 'bytes')
  }
  const contrast = async (selector) =>
    page.locator(selector).evaluate((el) => {
      const canvas = document.createElement('canvas')
      canvas.width = 48
      canvas.height = 64
      const ctx = canvas.getContext('2d')
      ctx.drawImage(el, 0, 0, canvas.width, canvas.height)
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data
      let lo = 255,
        hi = 0
      for (let i = 0; i < data.length; i += 4) {
        const brightness = (data[i] + data[i + 1] + data[i + 2]) / 3
        lo = Math.min(lo, brightness)
        hi = Math.max(hi, brightness)
      }
      return hi - lo
    })
  await tap('film-photo')
  await step(0, 1)
  await page.waitForFunction(() => document.querySelector('.studio img')?.naturalWidth > 0)
  assert((await contrast('.studio img')) > 60)
  await snap('print')
  await checkDownload()
  await tap('film-edit')
  await tap('film-reset')
  const encoderRequests = () =>
    page.evaluate(
      () =>
        performance
          .getEntriesByType('resource')
          .filter((r) => new URL(r.name).pathname === '/clip-encoder.js').length,
    )
  assert.equal(await encoderRequests(), 0)
  if (await page.locator('[data-action="film-clip"]').count()) {
    await tap('film-clip')
    await page.waitForFunction(() => {
      const progress = document.querySelector('.studio progress')
      if (!progress) throw new Error('Clip export did not start')
      qa.render(1 / 24)
      return progress.value > 0
    })
    assert.equal(await encoderRequests(), 1)
    await tap('film-cancel')
    assert.equal(await page.evaluate(() => qa.replay.progress), 0.712)
    const resolution = await page.evaluate(() => qa.view.renderer.domElement.width)
    for (const kind of ['clip', 'vertical']) {
      await tap('film-' + kind)
      await page.waitForFunction(
        (width) => {
          if (!document.querySelector('.studio progress')) return true
          qa.render(1 / 24)
          if (qa.view.renderer.domElement.width !== width)
            throw Error('Studio changed resolution during export')
          return false
        },
        resolution,
        { timeout: 360000 },
      )
      assert.equal(
        await page
          .locator('.studio [role="status"]')
          .innerText()
          .then((t) => t.includes('unavailable')),
        false,
      )
      await page.waitForFunction(() => document.querySelector('.studio video')?.readyState >= 2)
      assert((await contrast('.studio video')) > 60)
      const status = await page
        .locator('.studio video')
        .evaluate((v) => [v.videoWidth, v.videoHeight, v.duration])
      console.log('Video preview', kind, status)
      if (kind === 'vertical') assert.equal(status[0] * 16, status[1] * 9)
      assert(status[0] > 0 && status[1] > 0)
      assert(Math.abs(status[2] - (await page.evaluate(() => qa.replay.duration))) < 0.055)
      assert.equal(await encoderRequests(), 1)
      await checkDownload()
      await tap('film-edit')
    }
  }
  await page.setViewportSize({ width: 320, height: 568 })
  await page.evaluate(() => qa.view.resize())
  await snap('studio-small')
  assert(await page.locator('.shot-tools').evaluate((el) => el.scrollWidth <= el.clientWidth + 2))
  await tap('film-back')
  await snap('film-small')
  assert.deepEqual(await page.evaluate(() => [qa.replay.progress, qa.replay.paused]), [0.712, true])
  await tap('film-stop')
  assert.equal(await live(), before)
  console.log('Camera drag, zoom, export, reframe and return to results passed')
}).catch((e) => {
  console.error(e)
  process.exitCode = 1
})
