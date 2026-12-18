const assert = require('node:assert/strict')
;(async () => {
  const b = await require('playwright').webkit.launch()
  try {
    const base = process.env.URL || 'http://127.0.0.1:8177/'
    const p = await b.newPage({ viewport: { width: 360, height: 660 }, isMobile: true })
    p.setDefaultTimeout(5000)
    const cmd = (x) => p.click('[data-cmd="' + x + '"]')
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    await p.goto(base)
    await p.waitForSelector('.hero')
    await p.evaluate(() =>
      localStorage.setItem('moon-board-v1', JSON.stringify({ stats: {}, trainDay: 1 })),
    )
    await p.reload()
    await p.click('.hero a[href="#cold"]')
    for (let i = 0; i < 3; i++) {
      await cmd('quickPick:cold:' + (i === 2 ? 1 : 0))
      await cmd('quickNext:cold')
    }
    await p.waitForSelector('.page')
    assert.match(await p.innerText('.page'), /Make Liger/)
    await p.goto(base + '#locals')
    for (let i = 0; i < 9; i++) {
      await cmd('quickPick:locals:0')
      if (i === 4) await p.reload()
      await cmd('quickNext:locals')
    }
    assert.match(await p.innerText('h1'), /9 \/ 9/)
    await p.goto(base + '#ambush')
    await cmd('unmask:ambush')
    await p.waitForSelector('.chain')
    while (await p.locator('.decision').count()) {
      await cmd('quickPick:ambush:0')
      await cmd('quickNext:ambush')
    }
    assert.deepEqual(errors, [])
    console.log('Return check, locals, interruption and reload passed')
  } finally {
    await b.close()
  }
})()
