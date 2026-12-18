const pw = require('playwright'),
  assert = require('node:assert/strict')
;(async () => {
  const b = await pw.webkit.launch()
  try {
    const p = await b.newPage({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true })
    p.setDefaultTimeout(10000)
    p.on('pageerror', (e) => {
      throw e
    })
    p.on('response', (r) => {
      if (r.status() >= 400) assert.fail(r.url())
    })
    const base = process.env.URL || 'http://127.0.0.1:8177/'
    await p.goto(base)
    await p.waitForSelector('.hero')

    await p.click('nav a[href="#practice"]')
    await p.click('a[href="#recall"]')
    for (let i = 0; i < 5; i++) {
      await p.click('[data-cmd=reveal]')
      await p.click('[data-cmd="answer:0"]')
      await p.click('[data-cmd=continue]')
    }
    await p.click('.page .option')
    await p.goto(base+'#classic')
    await p.click('[data-cmd^="paper:"]')
    await p.click('[data-cmd=paperDone]')
    await p.click('[data-cmd^="vary:"]')
    await p.click('[data-cmd=select]')
    await p.click('[data-cmd^="try:h:"]')
    await p.click('a[href="#practice"]')
    await p.click('a[href="#deck"]')
    assert.equal(await p.locator('.shelf img').count(), 45)
    await p.fill('#find', 'Gold Leo')
    await p.click('.shelf button:visible')
    await p.click('[data-cmd^="single:"]')
    await p.click('[data-cmd=reveal]')
    console.log('hub OK')
  } finally {
    await b.close()
  }
})()
