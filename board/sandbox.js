import { initial, play, runStep } from './model.js'
import { lessons } from './lessons.js'
export function shuffle(xs, rng = Math.random) {
  const copy = xs.slice()
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}
export function deal(deck, names) {
  const cards = shuffle(initial(deck, names, {}).d)
  return { cards: cards.map((c) => c.id), history: [], cursor: 0 }
}
export function boardAt(deck, names, game) {
  let s = initial(deck, names, {})
  const byId = new Map(s.d.map((c) => [c.id, c]))
  s.d = game.cards.map((id) => byId.get(id))
  s.h = s.d.splice(0, 5)
  for (const { label, moves, id, source } of game.history.slice(0, game.cursor))
    s = runStep(s, { label, moves, source }, id)
  return s
}
export function custom(l, hand) {
  return { ...l, setup: { ...l.setup, h: hand.join(' ') } }
}
// Offer a scenario only if every cost, target and search is still present.
export function supported(deck, names, hand) {
  const result = []
  for (const id of ['liger', 'tenki', 'chain', 'fraktall', 'mask', 'burial', 'bird']) {
    const l = custom(lessons[id], hand)
    let s = play(deck, names, l, []),
      ok = true
    for (let i = 0; i < l.steps(s).length; i++) {
      const action = l.steps(s)[i].actions[0]
      if (action.source && !s[action.source[0]].some((c) => c.k === action.source.slice(1))) {
        ok = false
        break
      }
      try {
        s = runStep(s, action)
      } catch (e) {
        if (!e.message.startsWith('Invalid move')) throw e
        ok = false
        break
      }
    }
    if (ok) result.push(id)
  }
  return result
}

export function variant(l) {
  const spare = ['Ash', 'Slayer', 'Nib', 'Storm', 'Fuwalos', 'Purulia']
  const used = l.setup.h?.split(' ') || []
  const next = spare.find((k) => !used.includes(k) && !JSON.stringify(l.setup).includes(k))
  if (!next) return l
  // Add a previously unspecified card in partial hands, or replace a nonessential card.
  const filler =
    l.id === 'double'
      ? used.indexOf('Foolish')
      : used.findIndex(
          (k) =>
            ['Ash', 'Nib', 'Storm', 'Fuwalos', 'Purulia'].includes(k) &&
            !(k === 'Ash' && l.id === 'restart'),
        )
  if (used.length < 5 || l.id === 'heavy') used.unshift(next)
  else if (filler >= 0) {
    used[filler] = next
    used.reverse()
  } else used.reverse()
  return { ...l, setup: { ...l.setup, h: used.join(' ') } }
}
