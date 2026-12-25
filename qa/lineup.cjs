// Generate a before/after screenshot board from two matched character-look captures.
const fs = require('node:fs')
const { chromium } = require('playwright')
;(async () => {
  const [old, current, dest] = process.argv.slice(2)
  const image = (f) => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64')
  const type = (f) => 'data:font/woff2;base64,' + fs.readFileSync('dist/' + f + '.woff2').toString('base64')
  const { crew } = await import('../src/career.js')
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || chromium.executablePath(),
    args: ['--no-sandbox'],
  })
  try {
    const p = await browser.newPage({ viewport: { width: 2020, height: 1970 } })
    const row = (n, after) =>
      '<div class="capture ' +
      (after ? 'after' : 'before') +
      '"><small>' +
      (after ? 'AFTER' : 'BEFORE') +
      '</small><div style="background-position:0px -' +
      380 * n +
      'px"></div></div>'
    await p.setContent(`<style>
    @font-face{font-family:Fast;src:url(${type('barlow-condensed')})}
    @font-face{font-family:Text;src:url(${type('barlow')})}
    *{margin:0;box-sizing:border-box} body{background:#10182d;color:#fff3ce}
    header{height:186px;display:flex;align-items:center;gap:22px;padding:10px 58px;background:#0b1123;font:82px Fast}
    header i{font:82px Fast;transform:skew(-10deg);color:#ff5421}
    header span{margin-left:auto;font:36px Text;color:#d0daef}
    section{padding-bottom:26px}
    .names{margin:0 0 0 120px;display:grid;grid-template-columns:repeat(5,1fr);height:106px;align-items:center}
    b{text-align:center;font:50px Fast;text-transform:uppercase}
    .capture{display:flex;align-items:center;background:#17203a}
    small{writing-mode:vertical-rl;transform:rotate(180deg);width:120px;font:38px Fast;letter-spacing:3px;text-align:center;display:grid;place-items:center}
    .capture div{width:1900px;height:380px;background-size:1900px 760px}
    .before{color:#a7b5d0}
    .before div{background-image:url(${image(old)})}
    .after small{color:#ffbc4f}
    .after div{background-image:url(${image(current)})}
    </style><header><i>TAILWHIP</i> DRIVER LINEUP<span>Same camera and lighting</span></header>
    ${[0, 1]
      .map(
        (i) =>
          '<section><div class="names">' +
          crew
            .slice(i * 5, i * 5 + 5)
            .map((k) => '<b>' + k.name + '</b>')
            .join('') +
          '</div>' +
          row(i, false) +
          row(i, true) +
          '</section>',
      )
      .join('')}`)
    await p.evaluate(() => document.fonts.ready)
    await p.screenshot({ path: dest })
  } finally {
    await browser.close()
  }
})()
