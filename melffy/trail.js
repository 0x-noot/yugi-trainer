import { checks } from './course-map.js'

export const worlds = [
  ['Meet Puppy', 'Puppy', 'hello puppy'],
  ['The forest clearing', 'Catty', 'setup'],
  ['Your first duel', 'Fenny', 'turn positions direct damage tribute'],
  ['Magic in the garden', 'Pony', 'spells trap'],
  ['When two things happen', 'Wally', 'chain cost'],
  ['The Melffy family', 'Pinny', 'wally steps'],
  ['The enchanted forest', 'Forest', 'forest cat pinny mommy'],
  ['Think like a duelist', 'Joyous', 'round joy recover'],
  ['Ready for open play', 'Merry', 'locals'],
  ['Beyond the forest', 'Sandayu', 'other link scales speed build replay timing'],
]
export const trail = worlds.flatMap(([, friend, ids], world) =>
  ids.split(' ').flatMap((id) => {
    let start = 0
    return checks[id].map((line) => {
      const [to, title, q, answer, wrong, why] = line.split('|')
      const n = {
        id,
        world,
        friend,
        key: id + '-' + start,
        title,
        start,
        end: +to,
        q,
        answers: answer.split('>'),
        wrong,
        why,
      }
      start = n.end
      return n
    })
  }),
)
export const finished = (db, n) => db.stats[n.id]?.done || db.skills?.[n.key]?.passed
export function current(db) {
  return trail.find((n) => !finished(db, n))
}
export function schedule(db, today) {
  const active = trail.find((n) => n.key === db.trip?.key)
  if (active) return active
  const todo = current(db)
  const skills = db.skills || {}
  const due = trail.filter((n) => skills[n.key]?.due <= today)
  const fix = due.find((n) => skills[n.key].retry && skills[n.key].after <= (db.count || 0))
  if (fix) return fix
  if (db.lastReview !== today || !todo) {
    const first = due.sort((a, b) => skills[a.key].due - skills[b.key].due)[0]
    if (first && (!skills[first.key].retry || !todo)) return first
  }
  return (
    todo || trail.slice().sort((a, b) => (skills[a.key]?.due || 0) - (skills[b.key]?.due || 0))[0]
  )
}
export function learn(db, n, run, today) {
  db.skills ??= {}
  db.count = (db.count || 0) + 1
  const prev = db.skills[n.key] || {}
  const aided = !!(run.mistakes.length || run.attempt)
  const level = aided ? 0 : Math.min(5, (prev.level || 0) + 1)
  const retry = aided && !run.review
  const due = today + (retry ? 0 : [1, 1, 3, 7, 14, 30][level])
  db.skills[n.key] = {
    level,
    due,
    passed: true,
    retry,
    after: db.count + 1,
    tries: (prev.tries || 0) + 1,
  }
  if (run.review) db.lastReview = today
  return level
}
export const unlocked = (db, w) => trail.filter((n) => n.world === w).every((n) => finished(db, n))
export function reward(db, today, review) {
  const xp = review ? 5 : 10
  db.xp = (db.xp || 0) + xp
  db.days ??= {}
  db.days[today] = (db.days[today] || 0) + 1
  return xp
}
export function streak(db, today) {
  let count = 0,
    freeze = 1
  let i = db.days?.[today] ? today : today - 1
  while (db.days?.[i] || (freeze && db.days?.[i - 1])) {
    if (!db.days[i]) freeze--
    else count++
    i--
  }
  return count
}
