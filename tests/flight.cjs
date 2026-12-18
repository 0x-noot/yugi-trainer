const assert = require('node:assert/strict')
;(async () => {
  const b = await require('playwright').webkit.launch()
  try {
    const p = await b.newPage({
      viewport: { width: 375, height: 667 },
      isMobile: true,
      hasTouch: true,
    })
    const { stops } = await import('../board/stars.js')
    p.setDefaultTimeout(5000)
    const errors = []
    p.on('pageerror', (e) => errors.push(String(e)))
    const cmd = (c) =>
      p
        .locator('[data-cmd="' + c + '"]')
        .first()
        .click()
    const saved = () => p.evaluate(() => JSON.parse(localStorage.getItem('moon-board-v1')))
    await p.goto((process.env.URL || 'http://127.0.0.1:8177/') + '#train')
    for (const n of stops) {
      await p.waitForSelector('.decision')
      assert.equal((await saved()).trip.star, n.key)
      if (n.id === 'defend') {
        const db = await saved()
        for (const z of ['h', 'm', 's', 'b', 'g'])
          assert.deepEqual(db.trip.carry[z], db.ligerBoard[z])
      }
      if (n.key === 'liger-8' || n.key === 'liger-12') {
        const before = await saved()
        await p.click('.toolbar a')
        await p.reload()
        await p.click('.hero .primary')
        await p.waitForSelector('.decision')
        assert.deepEqual((await saved()).trip.path, before.trip.path)
      }
      await cmd('decide:0')
      await cmd('execute')
      for (let i = n.start; i < n.end; i++) {
        if (n.key === 'liger-4' && i === 4) await cmd('pick:1')
        else await p.click('.options .primary')
        while (await p.locator('dialog[open] .zonequiz .suggest').count())
          await p.locator('dialog[open] .zonequiz .suggest').first().click()
        if (await p.locator('dialog[open] .suggest').count()) {
          for (const c of await p
            .locator('dialog[open] .suggest')
            .evaluateAll((es) => es.map((e) => e.dataset.cmd)))
            await cmd(c)
          if (await p.locator('dialog[open] [data-cmd=confirm]').count()) await cmd('confirm')
        }
      }
      if (await p.locator('[data-cmd="transfer:0"]').count()) await cmd('transfer:0')
      await p.waitForSelector('.earned')
      assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth), n.key)
      console.log(n.key)
      if (n !== stops.at(-1)) await cmd('advanceStar')
    }
    assert.deepEqual(errors, [])
    console.log('Full flight passed')
  } finally {
    await b.close()
  }
})()
