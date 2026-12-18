import { stops, units } from '../board/stars.js'
import { lessons } from '../board/lessons.js'
import { play, aliases } from '../board/model.js'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const deck = JSON.parse(readFileSync('academies/lunalight/deck.json'))
assert.equal(units.length, 9)
const paths = {}
for (const n of stops) {
  const path = (paths[n.id] ??= []),
    l = lessons[n.id]
  assert.equal(n.start, path.length)
  assert(n.why && n.right !== n.wrong)
  for (const a of [n.right, n.wrong])
    if (a.startsWith('@')) assert(Object.values(aliases).includes(a.slice(1)), a)
  while (path.length < n.end) {
    const s = play(deck, aliases, l, path)
    path.push({ label: l.steps(s)[path.length].actions[0].label })
  }
  const s = play(deck, aliases, l, path)
  assert.equal(new Set('dehmsgbxau'.split('').flatMap((z) => s[z].map((c) => c.id))).size, 70)
  if (n.key === 'liger-6') assert(s.m.some((c) => c.k === 'Chick'))
  if (n.key === 'liger-10') assert(s.m.some((c) => c.k === 'Dancer'))
}
for (const [id, path] of Object.entries(paths)) {
  const l = lessons[id],
    s = play(deck, aliases, l, path)
  assert.equal(l.steps(s).length, path.length, id)
}
console.log(stops.length, 'linked positions tested')
import { credit, exercise, nextStop, streak } from '../board/stars.js'
const db = {},
  r = { mode: 'guide', errors: [] }
for (const n of stops) assert(exercise(n, true).variation, n.key)
credit(db, stops[0], { ...r, errors: [{ label: 'Gold' }] }, 1)
assert.equal(nextStop(db, 1), stops[1])
credit(db, stops[1], r, 1)
assert.equal(nextStop(db, 1), stops[0])
for (const [day, interval] of [
  [1, 1],
  [2, 3],
  [5, 7],
  [12, 14],
  [26, 30],
]) {
  credit(db, stops[0], { ...r, mode: 'solo', variation: true }, day)
  assert.equal(db.skills['liger-0'].due, day + interval)
}
assert.equal(db.skills['liger-0'].level, 4)
assert.equal(streak(db, 3), 2)
console.log('Adaptation, spacing, retry and streak checks passed')
