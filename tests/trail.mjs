import assert from 'node:assert/strict'
import { trail, current } from '../melffy/trail.js'
import { lessons } from '../melffy/course.js'
import { keys } from '../melffy/cards.js'
for (const l of Object.values(lessons)) {
  let i = 0
  for (const n of trail.filter((x) => x.id === l.id)) {
    assert.equal(n.start, i)
    assert(n.end > i && n.why && n.q && n.title && (n.wrong || n.answers.length > 1), n.key)
    for (const a of [...n.answers, n.wrong])
      if (a.startsWith('@')) assert([...keys, 'Ash'].includes(a.slice(1)))
    i = n.end
  }
  assert.equal(i, l.steps.length, l.id)
}
assert.equal(current({ stats: { hello: { done: true } } }).id, 'puppy')
console.log(trail.length, 'checkpoints cover every step')
import { learn, schedule } from '../melffy/trail.js'
const db = { stats: {} }
const rep = { mistakes: [], attempt: 0 }
learn(db, trail[0], { ...rep, attempt: 1 }, 1)
assert.equal(schedule(db, 1), trail[1])
learn(db, trail[1], rep, 1)
assert.equal(schedule(db, 1), trail[0])
learn(db, trail[0], { ...rep, review: true }, 1)
assert.equal(schedule(db, 1), trail[2])
assert.equal(schedule(db, 2), trail[0])
let today = 2
for (const gap of [3, 7, 14, 30]) {
  learn(db, trail[0], { ...rep, review: true }, today)
  today += gap
  assert.equal(db.skills['hello-0'].due, today)
}
assert.equal(schedule({ ...db, trip: { key: 'turn-0' } }, today).key, 'turn-0')
console.log('Mistake recovery, resume and spaced reviews passed')
import { reward, streak, unlocked } from '../melffy/trail.js'
assert(!unlocked(db, 0))
for (const t of [1, 2, 4, 4, 5]) reward(db, t, false)
assert.equal(db.xp, 50)
assert.equal(streak(db, 5), 4)
assert.equal(streak(db, 8), 0)
assert.equal(db.days[4], 2)
console.log('Streak grace, XP and daily goal passed')
