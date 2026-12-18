const assert = require('node:assert/strict')
;(async () => {
  const b = await require('playwright').webkit.launch()
  try {
    const p = await b.newPage({
      viewport: { width: 320, height: 568 },
      isMobile: true,
      hasTouch: true,
      reducedMotion: 'reduce',
    })
    p.setDefaultTimeout(5000)
    const base = (process.env.URL || 'http://127.0.0.1:8177/') + 'melffy/'
    const click = (a) =>
      p
        .locator('[data-action="' + a + '"]')
        .first()
        .click()
    const load = () => p.evaluate(() => JSON.parse(localStorage.getItem('melffy-garden-paris-v1')))
    await p.goto(base)
    await p.click('.welcome a')
    await click('takeTurn')
    for (let i = 0; i < 3; i++) await p.click('.answers .primary')
    await click('pick:1')
    await click('pick:1')
    await click('showMe')
    await click('takeTurn')
    for (let i = 0; i < 3; i++) await p.click('.answers .primary')
    await click('pick:0')
    await click('go')
    await click('takeTurn')
    await p.click('.answers .primary')
    await click('check')
    await p.reload()
    await p.waitForSelector('.targets')
    assert.equal((await load()).trip.key, 'hello-3')
    await p.tap('.drop')
    await click('go')
    await p.waitForSelector('.spot')
    assert((await load()).trip.review)
    await click('pick:0')
    assert.equal((await load()).xp, 25)
    await p.click('.finish .primary')
    await p.waitForSelector('.welcome')
    assert.match(await p.innerText('.welcome a'), /Puppy calls/)
    await p.click('nav [href="#progress"]')
    await p.waitForSelector('.gardenArt')
    assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth))
    await p.evaluate(() =>
      localStorage.setItem(
        'melffy-garden-paris-v1',
        JSON.stringify({
          stats: { hello: { done: true, clean: true } },
          saved: { puppy: { id: 'puppy', i: 2, mode: 'guide' } },
          memory: { Puppy: { level: 2 } },
        }),
      ),
    )
    await p.goto(base)
    await p.reload()
    await p.click('.welcome a')
    await p.waitForSelector('.answers')
    const restored = await load()
    assert.equal(restored.trip.i, 2)
    assert.equal(restored.memory.Puppy.level, 2)
    assert(restored.stats.hello.clean)
    console.log('Recovery, assisted review, tap placement, daily stop and prior saves passed')
  } finally {
    await b.close()
  }
})()
