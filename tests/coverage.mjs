import { aliases, initial, runStep } from '../board/model.js'
import { shuffle, supported, custom } from '../board/sandbox.js'
import { lessons } from '../board/lessons.js'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const deck = JSON.parse(readFileSync('academies/lunalight/deck.json'))
let state = 612247
const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
const pool = initial(deck, aliases, {}).d.map((c) => c.k)
let totals = { none: 0, full: 0, onlyShort: 0 }
for (let i = 0; i < 10000; i++) {
  const hand = shuffle(pool, random).slice(0, 5),
    options = supported(deck, aliases, hand)
  const id = options.find((o) => ['liger', 'tenki'].includes(o))
  if (!options.length) totals.none++
  else if (id) {
    totals.full++
    const l = custom(lessons[id], hand)
    let s = initial(deck, aliases, l.setup)
    for (let j = 0; j < l.steps(s).length; j++) {
      const a = l.steps(s)[j].actions[0]
      s = runStep(s, a)
    }
    assert(
      s.m.some((c) => c.k === 'Liger') && ['Hound', 'Leo'].every((k) => s.g.some((c) => c.k === k)),
      hand.join(),
    )
  } else totals.onlyShort++
}
console.log('Seeded 10,000 hands', totals)
assert(totals.full > 1009 && totals.none < 3648)
