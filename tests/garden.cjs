const assert = require('node:assert/strict')
;(async () => {
  const { lessons } = await import('../melffy/course.js')
  const browser = await require('playwright').webkit.launch()
  const base = process.env.URL || 'http://127.0.0.1:8177/'
  try {
    const p = await browser.newPage({
      viewport: { width: 375, height: 740 },
      isMobile: true,
      hasTouch: true,
    })
    p.setDefaultTimeout(9000)
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
    const open = async (hash, sel = '.coach') => {
      await p.goto(base + 'melffy/#' + hash)
      await p.waitForSelector(sel)
    }
    const cmd = (x) => p.click('[data-action="' + x + '"]')
    const data = () => p.evaluate(() => JSON.parse(localStorage.getItem('melffy-garden-paris-v1')))
    await p.goto(base + 'blue-eyes/')
    await p.waitForSelector('.welcome')
    assert(p.url().includes('/melffy/'))
    await p.click('.welcome a')
    await p.waitForSelector('.sample img[src="/shared/cards/20003027.jpg"]')
    await cmd('takeTurn')
    await cmd('choose:1')
    assert.match(await p.innerText('#tip'), /Life Points/)
    await cmd('choose:0')
    await p.reload()
    await p.waitForSelector('.coach')
    assert.match(await p.innerText('.coach'), /attack/)
    await open('play/hello/guide')
    await cmd('choose:0')
    await cmd('undo')
    let steps = 0
    for (const l of Object.values(lessons)) {
      await open('play/' + l.id + '/guide')
      await p.waitForFunction(
        (id) => JSON.parse(localStorage.getItem('melffy-garden-paris-v1')).saved[id]?.i === 0,
        l.id,
      )
      for (let i = 0; i < l.steps.length; i++) {
        const width = await p.evaluate(() => document.body.scrollWidth)
        assert(width <= 375, l.id + ' step ' + i + ' width ' + width)
        await p.click('.answers .primary')
        steps++
      }
      await p.waitForSelector('[data-action="menu:' + l.id + '"]')
      assert.equal((await data()).stats[l.id].done, true)
      console.log(l.id, l.steps.length)
    }
    assert.equal(steps, 157)
    await open('play/puppy/predict')
    await cmd('choose:0')
    await cmd('continue')
    await cmd('choose:0')
    await cmd('hint')
    await cmd('choose:0')
    await open('play/chain/watch')
    await cmd('play')
    await cmd('step')
    await cmd('step')
    assert.match(await p.innerText('.links'), /Beaver/)
    await open('progress', 'h1')
    await open('hand', '.dealt')
    await cmd('plans')
    await cmd('deal')
    assert.equal(await p.locator('.dealt button').count(), 5)
    await open('recall', '#reply')
    for (let i = 0; i < 3; i++) {
      await p.click('#reply .rowlink')
      await cmd('nextFlash')
    }
    await open('deck', '#find')
    assert.equal(await p.locator('.catalog button').count(), 25)
    const scans = p.locator('.catalog img')
    assert.equal(await scans.count(), 25)
    await scans.evaluateAll(images => Promise.all(images.map(img => img.decode())))
    await p.fill('#find', 'Wally')
    await p.click('.catalog button:visible')
    assert.match(await p.innerText('dialog'), /Wally/)
    await cmd('zoom')
    await p.waitForSelector('dialog [aria-pressed="true"] img[src="/shared/cards/98416533.jpg"]')
    await cmd('close')
    await open('words', 'details')
    await p.click('details summary')
    assert.deepEqual(errors, [])
    console.log('Garden navigation, 157 moves, review, watch, hands and card library OK')
  } finally {
    await browser.close()
  }
})()
