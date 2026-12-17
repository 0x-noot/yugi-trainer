import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { aliases, play, runStep } from '../board/model.js'
import { lessons } from '../board/lessons.js'
const read = (n) => JSON.parse(readFileSync('academies/lunalight/' + n + '.json'))
const mainDeck = read('deck'),
  names = { ...aliases }
const kit = {
  main: { Dragon: 1, Puppy: 1, Kalantosa: 1, Sage: 1, Roar: 1, Veiler: 1 },
  extra: {},
  side: {},
}
for (const k in kit.main) names[k] = k
function check(l, route = []) {
  const deck = l.group === 'Family' ? kit : mainDeck
  const s = play(deck, names, l, route)
  assert.equal(
    new Set('dehmsgbxau'.split('').flatMap((z) => s[z].map((c) => c.id))).size,
    deck === kit ? 6 : 70,
  )
  const step = l.steps(s)[route.length]
  if (s.lock) assert(s.m.find((c) => c.id === s.lock && c.k === (l.id === 'damage' ? 'Gold' : 'Chick')))
  if (s.copy) assert(s.m.find((c) => c.id === s.copy && c.k === 'Chick'))
  if (!step) {
    if (l.id === 'damage') assert.equal(s.opp, s.extraHit ? 0 : 400)
    if (l.id === 'heavy') assert.equal(s.lp, 4500)
    if (l.id === 'trickstar')
      assert.deepEqual(
        s.o.map((c) => c.k),
        ['Candina'],
      )
    if (l.id === 'side') assert.equal(s.a.length, 15)
    if (l.id === 'blue') assert.equal(s.opp, 5000)
    if (['liger', 'tenki', 'double', 'gold'].includes(l.id)) {
      assert(s.m.some((c) => c.k === 'Liger'))
      assert(['Hound', 'Leo'].every((k) => s.g.some((c) => c.k === k)))
      assert(!s.lock && !s.copy)
      if (l.id === 'gold') {
        assert.equal(s.h.length, 4)
        assert.deepEqual(
          s.x.map((c) => c.k),
          ['Gold', 'Marten'],
        )
        assert.equal(s.used.filter((k) => k.startsWith('Tenki')).length, 1)
      }
    }
    assert.equal(s.chain.length, 0, l.id)
    if (l.id === 'chain') {
      assert.equal(s.lock, s.m[1].id)
      assert(s.h.some((c) => c.k === 'Hound'))
    }
    return 1
  }
  assert(step.why && step.prompt && step.actions.length)
  return step.actions
    .filter((a) => !a.error)
    .reduce((n, a) => {
      if (a.source)
        assert(
          s[a.source[0]].some((c) => c.k === a.source.slice(1)),
          a.source,
        )
      if (a.pick)
        for (const pick of a.pick.split(' '))
          assert(
            s[pick[0]].some((c) => c.k === pick.slice(1)),
            pick,
          )
      if (s.lock) assert(!/e(King|IP|SP)>/.test(a.moves))
      if (a.moves.includes('eLiger>m') && a.moves.includes('mChick>')) assert(s.copy)
      const action = { label: a.label }
      assert.deepEqual(runStep(s, a), play(deck, names, l, [...route, action]))
      return n + check(l, [...route, action])
    }, 0)
}
let runs = 0
for (const l of Object.values(lessons)) runs += check(l)
console.log(Object.keys(lessons).length, 'scenarios,', runs, 'paths passed')
import { record, recommend, day } from '../board/progress.js'
const clean = { errors: [], hints: 0, mode: 'solo', path: [] }
let r = record(null, { ...clean, mode: 'watch' }, 0)
assert.equal(r.level, 1)
r = record(r, clean, 1)
assert.equal(r.level, 3)
r = record(r, { ...clean, changed: true }, 1)
assert.equal(r.level, 3)
r = record(r, clean, 2)
assert.equal(r.level, 5)
assert.equal(r.due, 5)
const miss = record(r, { ...clean, errors: [{ at: 0, label: 'miss' }] }, 3)
assert.equal(recommend({ second: miss }, ['first', 'second'], 4), 'second')
assert.equal(record(miss, clean, 5).first, undefined)
assert.equal(day(new Date(2026, 2, 9)) - day(new Date(2026, 2, 8)), 1)
import { deal, boardAt, supported, custom, variant } from '../board/sandbox.js'
const counts = {}
for (let i = 0; i < 400; i++) {
  const game = deal(mainDeck, names)
  const start = boardAt(mainDeck, names, game)
  assert.equal(start.h.length, 5)
  assert.equal(start.d.length, 35)
  assert.equal(new Set(game.cards).size, 40)
  const hand = start.h.map((c) => c.k)
  for (const id of supported(mainDeck, names, hand)) {
    counts[id] = (counts[id] || 0) + 1
    if (counts[id] <= 3) check(custom(lessons[id], hand))
  }
}
assert(!supported(mainDeck, names, ['Gold', 'Tenki', 'Hound', 'Poly', 'Slayer']).includes('liger'))
console.log('Shuffled 400 hands', counts)
assert.deepEqual(Object.keys(aliases).sort(), Object.keys(read('passcodes')).sort())
assert.equal(new Set(Object.values(aliases)).size, 43)
for (const key of Object.keys(aliases))
  assert(read('curriculum').cardSprint.questions.filter((x) => x.card === key).length === 2)

for (const l of Object.values(lessons)) {
  if (l.group === 'Family') continue
  const changed = variant(l)
  assert.notDeepEqual(changed.setup.h.split(' ').sort(), (l.setup.h || '').split(' ').sort(), l.id)
  check(changed)
}
