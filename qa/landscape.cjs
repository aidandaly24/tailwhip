const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const [prefix = 'environment', ...shots] = process.argv.slice(2)
const out = process.env.QA_OUT || 'qa'
;(async () => {
  const browser = await chromium.launch({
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
    const page = await browser.newPage({
      hasTouch: true,
      isMobile: true,
      viewport: { width: 844, height: 390 },
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 500))
    })
    await page.addInitScript(() => {
      localStorage.apexCareerV1 = JSON.stringify({
        career: { cups: [1, 1, 0], records: Array.from({ length: 12 }, () => [222]) },
      })
      let seed = 12590
      Math.random = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    })
    await page.goto((process.env.URL || 'http://127.0.0.1:' + (process.env.QA_PORT || 4173) + '') + '/?qa')
    await page.waitForSelector('body[data-ready]', { state: 'attached', timeout: 100000 })
    // Keep quality constant across the before/after memory checks.
    if (shots.some((shot) => shot.includes('art')))
      await page.evaluate(() => {
        qa.settings.quality = 'high'
      })
    const log = {}
    for (let shot of shots.length
      ? shots
      : [
          'home',
          'portrait',
          '0',
          '1',
          '2',
          '3',
          '4',
          '5',
          '6',
          '7',
          '8',
          '9',
          '10',
          '11',
          '0a',
          '1a',
          '0b',
        ]) {
      const portrait = shot === 'portrait'
      await page.setViewportSize(portrait ? { width: 390, height: 844 } : { width: 844, height: 390 })
      const data = await page.evaluate((shot) => {
        qa.view.resize()
        let [id, pos] = shot.split('@')
        if (!isNaN(parseInt(id))) {
          const art = id.endsWith('art')
          qa.settings.track = parseInt(id)
          qa.start(shot.includes('pack') ? 'quick' : 'trial')
          qa.step(5.2, 0)
          if (qa.track !== parseInt(id)) throw Error('Wrong track loaded for ' + shot)
          qa.cars[0].offline = art
          qa.cars[0].d = Number(pos ?? 6)
          qa.cars[0].x = 0
          document.getElementById('layer').style.visibility = 'hidden'
        }
        qa.step(0, 1)
        const r = qa.view.renderer,
          counts = r.userDataStats || r.info.render
        return {
          calls: counts.calls,
          triangles: counts.triangles,
          ...r.info.memory,
          camera: qa.view.camera.position.toArray().map((v) => +v.toFixed(3)),
        }
      }, shot)
      console.log(shot, JSON.stringify(data))
      log[shot] = data
      if (!/^\d+[ab]$/.test(shot))
        await page.screenshot({ path: out + '/' + prefix + '-' + shot + '.jpg', quality: 92 })
    }
    fs.writeFileSync(out + '/' + prefix + '.json', JSON.stringify(log, null, 2))
    if (log['0a'] && log['0b']) {
      for (const key of ['geometries', 'textures'])
        assert(log['0b'][key] <= log['0a'][key] + 1, 'Course rebuild leaked ' + key)
    }
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
