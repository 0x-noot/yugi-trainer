import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { collection, keys } from '../melffy/cards.js'
import { lessons, chapters } from '../melffy/course.js'
import { position, complete, order, plan } from '../melffy/engine.js'
const list = JSON.parse(readFileSync('learn/melffy.json')),
  kit = collection(list)
assert.equal(keys.length, 25)
assert.deepEqual(
  chapters.flatMap((c) => c.ids),
  order,
)
let count = 0
for (const id of order) {
  const l = lessons[id]
  for (let i = 0; i <= l.steps.length; i++) {
    const s = position(kit, id, i)
    const own = ['d', 'e', 'm', 's', 'g', 'h', 'x', 'b'].flatMap((k) => s[k])
    assert.equal(new Set(own.map((c) => c.id)).size, 49, id)
    assert(own.every((c) => kit.cards[c.k]))
    if (i === l.steps.length) {
      assert(!s.links.length)
      if (id === 'round') {
        assert(s.stopped)
        assert.equal(s.x.length, 1)
        assert.equal(s.m.length, 3)
      }
      if (id === 'joy') assert.equal(s.opp, 0)
      if (id === 'puppy' || id === 'recover') assert(s.h.some((c) => c.k === 'Puppy') && !s.o.length)
      if (id === 'pinny') assert(s.m.some((c) => c.k === 'Merry') && s.g.length === 2)
      if (id === 'mommy') assert(s.x.length === 4)
      if (id === 'direct') assert.equal(s.opp, 7600)
      if (id === 'damage') assert.equal(s.lp, 7400)
    } else {
      const a = l.steps[i]
      assert(a.prompt && a.why && a.choices.length)
      for (const v of a.choices) if (v.startsWith('@')) assert(kit.cards[v.slice(1)])
      count++
    }
  }
}
assert.equal(complete(null, { mode: 'watch' }, 1).done, undefined)
assert.equal(complete(null, { mode: 'solo', missed: [1] }, 1).retry, 1)
assert.equal(complete(null, { mode: 'solo', missed: [] }, 1).clean, true)
assert(!plan(['Beaver', 'Beaver', 'Beaver', 'Book', 'Hide'], kit).some((x) => x[0] === 'forest'))
console.log(order.length, 'Melffy lessons,', count, 'steps and 49-card conservation passed')
import { supports, lessonStep } from '../melffy/engine.js'
let matching = 0
for (let i = 0; i < 400; i++) {
  const deck = keys.flatMap((k) =>
    kit.cards[k].section === 'Extra' ? [] : Array(kit.cards[k].n).fill(k),
  )
  const hand = Array.from(
    { length: 5 },
    () => deck.splice(Math.floor(Math.random() * deck.length), 1)[0],
  )
  for (const [id] of plan(hand, kit)) {
    if (supports(kit, id, hand)) {
      if (id === "forest" || id === "cat") {
        const choices = lessonStep(id, 0, hand).choices
        assert.equal(new Set(choices).size, 2)
        assert(choices.every((choice) => hand.includes(choice.slice(1))))
      }
      assert.deepEqual(
        position(kit, id, 0, hand).h.map((c) => c.k),
        hand,
      )
      const s = position(kit, id, lessons[id].steps.length, hand)
      assert.equal(s.links.length, 0)
      matching++
    }
  }
}
assert(matching > 0)
console.log(matching, 'Melffy openings replayed across 400 hands')
