const assert = require('node:assert/strict')
;(async () => {
  const b = await require('playwright').webkit.launch()
  try {
    const p = await b.newPage({ viewport: { width: 375, height: 667 }, isMobile: true })
    p.setDefaultTimeout(5000)
    await p.goto((process.env.URL || 'http://127.0.0.1:8177/') + '#play/chain/guide')
    for (let i = 0; i < 3; i++) await p.click('.options .primary')
    await p.locator('dialog [data-cmd^="target:"]:not(.suggest)').first().click()
    await p.click('dialog .suggest')
    await p.reload()
    for (let i = 0; i < 5; i++) {
      await p.click('.options .primary')
      if (await p.locator('dialog[open] .suggest').count()) await p.click('dialog[open] .suggest')
    }
    const stat = await p.evaluate(
      () => JSON.parse(localStorage.getItem('moon-board-v1')).stats.chain,
    )
    assert.match(stat.first.kind, /search/)
    assert.equal(stat.first.at, 2)
    assert.equal(stat.misses, 1)
    console.log('Search retry survived reload')
  } finally {
    await b.close()
  }
})()
