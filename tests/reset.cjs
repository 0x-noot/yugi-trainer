const assert = require('node:assert/strict')
;(async () => {
  const b = await require('playwright').webkit.launch()
  try {
    const base = process.env.URL || 'http://127.0.0.1:8177/'
    for (const page of ['', 'melffy/']) {
      const p = await b.newPage({ viewport: { width: 375, height: 667 }, isMobile: true })
      await p.addInitScript(() => {
        if (localStorage.getItem('seeded')) return
        localStorage.setItem('seeded', 'yes')
        for (const key of ['moon-board-v1', 'melffy-garden-paris-v1'])
          localStorage.setItem(
            key,
            JSON.stringify({ stats: { old: 1 }, days: { old: 1 }, xp: 200, reduce: true }),
          )
        localStorage.setItem('first-duel-garden-v1', JSON.stringify({ owned: [20003027] }))
      })
      await p.goto(base + page)
      await p.waitForSelector(page ? '.welcome' : '.hero')
      assert(
        await p.evaluate(() =>
          ['moon-board-v1', 'melffy-garden-paris-v1'].every((k) => {
            const v = JSON.parse(localStorage.getItem(k))
            return !v.stats?.old && !v.days && !v.xp && v.reduce
          }),
        ),
      )
      await p.goto(base + 'melffy/')
      await p.click('.welcome a')
      await p.click('[data-action="takeTurn"]')
      await p.goto(base + '#train')
      await p.click('[data-cmd="decide:0"]')
      await p.reload()
      await p.waitForSelector('[data-cmd="execute"]')
      assert(
        await p.evaluate(
          () =>
            JSON.parse(localStorage.getItem('melffy-garden-paris-v1')).trip.stage === 'guide' &&
            JSON.parse(localStorage.getItem('first-duel-garden-v1')).owned[0] === 20003027,
        ),
      )
      await p.close()
    }
    console.log('Reset from both entry points passed. New progress and collection survive.')
  } finally {
    await b.close()
  }
})()
