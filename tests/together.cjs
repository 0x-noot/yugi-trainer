const assert = require('node:assert/strict')
;(async () => {
  const { tables } = await import('../melffy/together.js')
  const b = await require('playwright').webkit.launch()
  try {
    const p = await b.newPage({ viewport: { width: 320, height: 640 }, isMobile: true })
    p.setDefaultTimeout(4000)
    await p.goto((process.env.URL || 'http://127.0.0.1:8177/') + 'melffy/')
    await p.waitForSelector('.welcome')
    const { lessons } = await import('../melffy/course.js')
    await p.evaluate(
      (ids) =>
        localStorage.setItem(
          'melffy-garden-paris-v1',
          JSON.stringify({ stats: Object.fromEntries(ids.map((id) => [id, { done: true }])) }),
        ),
      Object.keys(lessons),
    )
    await p.reload()
    await p.click('nav [href="#progress"]')
    for (const [i, [title, id]] of tables.entries()) {
      await p.click('summary:text-is("Play together")')
      await p.click('[data-action="duo:' + i + ':0"]')
      assert.equal(await p.innerText('dialog h2'), title)
      assert.equal(
        await p
          .locator('dialog img')
          .evaluateAll((imgs) => imgs.every((img) => img.src.includes('/shared/cards/'))),
        true,
      )
      for (const text of ['PARTNER SETUP', 'PARIS’S TURN', 'CHECK TOGETHER']) {
        assert.equal((await p.innerText('dialog small')).toUpperCase(), text)
        await p.click('dialog .primary')
      }
      assert(
        await p.evaluate(
          (id) => JSON.parse(localStorage.getItem('melffy-garden-paris-v1')).stats[id].paper,
          id,
        ),
      )
    }
    console.log('10 two-player activities passed')
  } finally {
    await b.close()
  }
})()
