const pw = require('playwright'),
  assert = require('node:assert/strict')
;(async () => {
  const b = await pw.webkit.launch()
  try {
    const p = await b.newPage({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true })
    p.setDefaultTimeout(10000)
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
    const base = process.env.URL || 'http://127.0.0.1:8177/'
    const cmd = (x) => p.click('[data-cmd="' + x + '"]')
    await p.goto(base + '#practice')
    await cmd('deal')
    await p.waitForSelector('.hand button')
    assert.equal(await p.locator('.hand button').count(), 5)
    await cmd('draw')
    assert.equal(await p.locator('.hand button').count(), 6)
    await p.click('.hand button')
    await p.click('[data-cmd^="move:"][data-cmd$=":m"]')
    await cmd('back')
    await cmd('forward')
    await cmd('bookmark')
    await p.fill('#title', 'Test hand')
    await cmd('store')
    await p.click('dialog a')
    await cmd('rewatch:0')
    await cmd('forward')
    await cmd('forward')
    assert.equal(await p.locator('.m button').count(), 1)
    await cmd('resetHand')
    await cmd('routes')
    await cmd('close')
    for (const id of ['blue', 'puppy', 'trap', 'sage']) {
      await p.goto(base + 'family/#play/' + id + '/guide')
      await p.waitForSelector('.coach')
      for (let i = 0; i < (id === 'trap' ? 5 : 6); i++) await p.click('.options .primary')
      await p.waitForSelector('[data-cmd="mode:solo"]')
    }
    await p.goto(base + '#play/chain/watch')
    await cmd('toggle')
    await cmd('speed')
    await cmd('settings')
    await cmd('autoplay')
    await cmd('toggle')
    await p.waitForSelector('[data-cmd="mode:solo"]', { timeout: 12000 })
    await cmd('replay')
    await p.click('dialog [data-cmd=bookmark]')
    await cmd('store')
    await p.click('dialog a')
    await cmd('rewatch:0')
    await p.waitForSelector('[data-cmd=toggle]')
    assert.deepEqual(errors, [])
    await p.goto(base + 'learn/#table')
    for (const label of [
      'Pass to player two',
      'Respond with Ash',
      'Player one is ready',
      'Ash Blossom',
      'Switch roles',
      'Pass to player two',
      'Pass',
      'Player one is ready',
      'Effect Veiler',
    ]) {
      await p.getByRole('button', { name: label, exact: true }).click()
    }
    assert.match(await p.innerText('#script article'), /Correct/)
    console.log('Free table, four family lessons, playback, saves OK')
  } finally {
    await b.close()
  }
})()
