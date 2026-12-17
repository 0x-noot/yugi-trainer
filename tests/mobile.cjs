const pw = require('playwright'),
  assert = require('node:assert/strict')
;(async () => {
  const b = await pw.webkit.launch()
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
    p.setDefaultTimeout(3500)
    p.on('pageerror', (e) => {
      throw e
    })
    p.on('response', (r) => {
      if (r.status() >= 400) assert.fail(r.url())
    })
    const open = async (id) => {
      await p.goto((process.env.URL || 'http://127.0.0.1:8177/') + '#play/' + id + '/guide')
      await p.waitForSelector('.coach')
    }
    const click = (cmd) => p.click('[data-cmd="' + cmd + '"]')
    const next = async () => {
      await p.click('.options .primary')
      if (await p.locator('dialog[open] .suggest[data-cmd^="target:"]').count())
        await p.click('dialog[open] .suggest')
    }
    await open('chain')
    for (let i = 0; i < 6; i++) await next()
    await click('undo')
    await next()
    await p.reload()
    await p.waitForSelector('.chain')
    assert.equal(await p.locator('.chain button').count(), 2)
    await next()
    await next()
    await p.waitForSelector('[data-cmd="mode:solo"]')
    async function traverse(id) {
      await open(id)
      await p.waitForFunction(
        (id) => JSON.parse(localStorage.getItem('moon-board-v1')).session.id === id,
        id,
      )
      for (let i = 0; i < 55; i++) {
        if (await p.locator('[data-cmd="mode:solo"]').count()) {
          console.log(id, i)
          return
        }
        await next()
        if (await p.locator('dialog[open] .suggest').count()) {
          const from = await p
            .locator('dialog[open] .suggest')
            .evaluateAll((els) => els.map((e) => e.dataset.cmd))
          for (const cmd of from) await click(cmd)
          await click('confirm')
        }
      }
      throw Error(id)
    }
    const { lessons } = await import('../board/lessons.js')
    for (const id of process.argv.length > 2
      ? process.argv.slice(2)
      : Object.keys(lessons).filter((k) => k !== 'chain' && lessons[k].group !== 'Family'))
      await traverse(id)
  } finally {
    await b.close()
  }
})()
