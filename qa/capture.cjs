const { chromium } = require('playwright')
;(async () => {
  const [name = 'after', w = '1440', h = '900', shots = 'menu,race', n = '3'] = process.argv.slice(2)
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
    const page = await browser.newPage({
      ignoreHTTPSErrors: Boolean(process.env.CODEX_PROXY_CERT),
      viewport: { width: +w, height: +h },
    })
    page.on('pageerror', (e) => console.log('error', e))
    page.on('console', (m) => console.log(m.text().slice(0, 1700)))
    await page.addInitScript(() => {
      let seed = 12590
      Math.random = () => ((seed = Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
    })
    page.setDefaultTimeout(120000)
    await page.goto(
      (process.env.URL || 'http://localhost:4173') + '/?qa' + (name.startsWith('before') ? '&baseline' : ''),
    )
    await page.waitForSelector('body[data-ready]', { state: 'attached' })
    for (let shot of shots.split(',')) {
      console.time(shot)
      if (shot === 'race' || shot === 'turn') {
        await page.evaluate(() => qa.start())
        await page.keyboard.down('ArrowUp')
        await page.evaluate(() => qa.step(2.15, 0))
      }
      if (shot.startsWith('at'))
        await page.evaluate(
          (d) => {
            qa.start()
            qa.step(5.2, 0)
            const delta = d - qa.cars[0].d
            for (let k of qa.cars) {
              k.d += delta
            }
          },
          Number(shot.slice(2)),
        )
      if (shot === 'turn') await page.evaluate(() => qa.step(5.61, 0))
      if (shot === 'clean')
        await page.evaluate(() => (document.getElementById('layer').style.display = 'none'))
      console.log(
        await page.evaluate((n) => {
          let info = qa.step(0, n)
          return [
            info,
            qa.view.renderer.userDataStats || qa.view.renderer.info.render,
            qa.view.camera.position.toArray(),
          ]
        }, +n),
      )
      if (name === 'social')
        await page.addStyleTag({
          content:
            '.tools,.actions,.roster,.course{display:none!important}.logo{margin-bottom:0;font-size:min(18vh,11vw)}.menuMain{top:50%}',
        })
      if (shot !== 'menu')
        await page.evaluate(() => (document.getElementById('layer').style.visibility = 'hidden'))
      await page.screenshot({ path: 'qa/' + name + '-' + shot + '.png', timeout: 120000 })
      console.timeEnd(shot)
    }
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
