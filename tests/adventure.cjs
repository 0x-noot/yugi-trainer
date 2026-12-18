const assert = require('node:assert/strict')
;(async () => {
  const { trail } = await import('../melffy/trail.js')
  const b = await require('playwright').webkit.launch()
  try {
    const p = await b.newPage({
      viewport: { width: 375, height: 667 },
      isMobile: true,
      hasTouch: true,
    })
    p.setDefaultTimeout(4000)
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
    const click = async (a) =>
      p
        .locator('[data-action="' + a + '"]')
        .first()
        .click()
    const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('melffy-garden-paris-v1')))
    await p.goto((process.env.URL || 'http://127.0.0.1:8177/') + 'melffy/')
    await p.click('.welcome a')
    for (const n of trail) {
      await p.waitForSelector('[data-action="takeTurn"]')
      assert.equal((await state()).trip.key, n.key)
      await click('takeTurn')
      for (let i = n.start; i < n.end; i++) {
        await p.click('.answers .primary')
        assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth), n.key)
      }
      if (await p.locator('[data-action="check"]').count()) await click('check')
      for (let i = 0; i < n.answers.length; i++) await click('pick:' + i)
      await p.waitForSelector('.finish')
      console.log(n.key)
      if (n !== trail.at(-1)) await click('go')
    }
    assert.deepEqual(errors, [])
    console.log('Adventure passed')
  } finally {
    await b.close()
  }
})()
