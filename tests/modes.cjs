const pw = require('playwright'),
  assert = require('node:assert/strict')
;(async () => {
  const b = await pw.chromium.launch()
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
    p.setDefaultTimeout(10000)
    p.on('pageerror', (e) => {
      throw e
    })
    const base = process.env.URL || 'http://127.0.0.1:8177/'
    const click = (x) => p.click('[data-cmd="' + x + '"]')
    const choose = async (k) => {
      await click('select')
      await p.locator('dialog[open] button').filter({ hasText: k }).first().click()
    }
    await p.goto(base + '#play/chain/solo')
    await choose('Gold Leo')
    await choose('Gold Leo')
    await click('pick:0')
    await p.locator('dialog[open] button').filter({ hasText: 'Black Sheep' }).first().click()
    await click('pick:0')
    await click('pick:1')
    await click('pick:0')
    await click('resolve:Hound')
    await p.locator('dialog[open] button').filter({ hasText: 'Kaleido Chick' }).first().click()
    await click('pick:0')
    assert.equal(
      await p.evaluate(() => JSON.parse(localStorage.getItem('moon-board-v1')).stats.chain.level),
      3,
    )
    await p.goto(base + '#play/liger/assist')
    await click('hint')
    await click('pick:0')
    await choose('Gold Leo')
    await click('pick:1')
    await click('pick:0')
    await p.locator('dialog[open] button').filter({ hasText: 'Black Sheep' }).first().click()
    await click('pick:0')
    await p.click('.toolbar a')
    await p.click('a[href="#today"]')
    await p.click('.hero .primary')
    await p.waitForSelector('.coach')
    assert.equal(
      await p.evaluate(() => JSON.parse(localStorage.getItem('moon-board-v1')).session.path.length),
      4,
    )
    await p.goto(base + '#play/chain/guide')
    await p.dragAndDrop('.hand button:first-child', '.m > div:first-child')
    await p.waitForSelector('.m img')
    console.log('Solo, reverse Chain, hint, retry, drag and resume OK')
  } finally {
    await b.close()
  }
})()
