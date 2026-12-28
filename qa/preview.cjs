const { chromium } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  const base = process.env.URL || 'http://localhost:4173'
  const browser = await chromium.launch({
    proxy: process.env.URL && process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined,
    executablePath: process.env.CHROME || chromium.executablePath(),
    args: ['--no-sandbox'],
  })
  try {
    const p = await browser.newPage({
      javaScriptEnabled: false,
      ignoreHTTPSErrors: Boolean(process.env.CODEX_PROXY_CERT),
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    })
    await p.route('**/*', (r) => (r.request().resourceType() === 'document' ? r.continue() : r.abort()))
    const invite = 'abcdef90'.repeat(4)
    for (let uri of ['/', '/?room=' + invite, '/?moment=' + invite]) {
      const r = await p.goto(base + uri, { timeout: 75000 })
      assert.equal(r.status(), 200)
      assert.equal(p.url(), base + uri)
      const get = (prop) => p.locator('meta[property="' + prop + '"]').getAttribute('content')
      assert.equal(await get('og:title'), 'Tailwhip — Kart Racing')
      const description = await p.locator('meta[name="description"]').getAttribute('content')
      assert.match(description, /Tailwhip/i)
      assert.equal(await get('og:description'), description)
      assert.equal(await p.locator('meta[name="twitter:description"]').getAttribute('content'), description)
      assert.equal(await get('og:url'), 'https://www.playtailwhip.com/')
      assert.equal(await p.locator('link[rel="canonical"]').getAttribute('href'), 'https://www.playtailwhip.com/')
      const link = await get('og:image')
      assert.equal(link, 'https://www.playtailwhip.com/tailwhip-duel.jpg')
      assert.equal(await get('og:image:secure_url'), link)
      assert.equal(await get('og:image:width'), '1200')
      assert.equal(await get('og:image:height'), '630')
      assert.equal(await get('og:image:type'), 'image/jpeg')
      const alt = await get('og:image:alt')
      assert.match(alt, /Ember.*Reef.*Alpine GP/)
      assert.equal(await p.locator('meta[name="twitter:image:alt"]').getAttribute('content'), alt)
      assert.equal(await p.locator('meta[name="twitter:card"]').getAttribute('content'), 'summary_large_image')
      assert.equal(await p.locator('meta[name="twitter:image"]').getAttribute('content'), link)
      assert.equal(await p.locator('link[rel="apple-touch-icon"]').getAttribute('href'), '/tailwhip-icon.png')
      console.log(uri, 'static metadata verified', link)
    }
    for (let f of ['tailwhip-duel.jpg', 'tailwhip-icon.png']) {
      const res = await p.goto(base + '/' + f, { timeout: 65000 })
      assert.equal(res.status(), 200)
      assert.equal(
        res.headers()['content-type'].split(';')[0],
        f.endsWith('png') ? 'image/png' : 'image/jpeg',
      )
      if (f.endsWith('.jpg')) {
        const size = await p.locator('img').evaluate(async (image) => {
          await image.decode()
          return [image.naturalWidth, image.naturalHeight]
        })
        assert.deepEqual(size, [1200, 630])
      }
      const bytes = await res.body()
      assert(bytes.equals(require('fs').readFileSync('public/' + f)))
      console.log(f, bytes.length, 'bytes verified')
    }
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
