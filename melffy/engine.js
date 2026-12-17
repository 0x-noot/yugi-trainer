import { initial, runStep } from '../board/model.js'
import { lessons } from './course.js'
export const modes = { guide: 'Play along', watch: 'Watch', predict: 'Predict', solo: 'Try alone' }
export const order = Object.keys(lessons)
export function position(kit, id, index, hand = null) {
  const l = lessons[id]
  let s = initial(kit.deck, kit.names, {
    phase: 'Your Main Phase 1',
    links: [],
    ...l.setup,
    ...(hand ? { h: hand.join(' ') } : {}),
  })
  for (const a of l.steps.slice(0, index)) {
    s = runStep(s, { label: a.choices[0], moves: a.moves })
    Object.assign(s, a.patch)
  }
  return s
}
export function nextLesson(stats) {
  return order.find((k) => !stats[k]?.done) || order.find((k) => !stats[k]?.clean) || 'round'
}
export function complete(prev, run, day) {
  const old = prev || {}
  const score = { ...old, visits: (old.visits || 0) + 1 }
  if (run.mode === 'watch') return { ...score, watched: true }
  if (run.review) {
    if (!run.missed.length && !run.hints) delete score.retry
    return { ...score, due: day + 1 }
  }
  score.done = true
  if (run.missed.length) {
    score.retry = run.missed[0]
    score.missedHand = run.hand
  } else if (!run.hints && !run.rewind && run.mode !== 'guide') delete score.retry
  if (run.mode === 'solo' && !run.hints && !run.rewind && !run.missed.length) {
    score.clean = true
    score.days = [...new Set([...(old.days || []), day])]
  }
  score.due =
    day + (score.retry == null && score.clean ? [1, 3, 7][Math.min(2, score.days.length - 1)] : 1)
  return score
}
export function plan(hand, kit) {
  const has = (k) => hand.includes(k)
  const inDeck = (k) => hand.filter((c) => c === k).length < kit.cards[k].n
  const out = []
  if (has('Footsteps'))
    out.push([
      'steps',
      'Footsteps',
      'Skip non-Melffy Special Summons this turn. Only search names still in your Deck.',
    ])
  if (has('Beaver') && inDeck('Beaver'))
    out.push(['forest', 'Beaver', 'Normal Summon a Beaver. Another copy is available in the Deck.'])
  if (has('Rescue'))
    out.push([
      'cat',
      'Rescue',
      'Use Cat to bring two Level 2 Beasts from the Deck. Choose ones still there.',
    ])
  if (has('School'))
    out.push([
      'mommy',
      'School',
      'Play this before you control any monsters. Choose three different names.',
    ])
  if (has('Wally'))
    out.push([
      'wally',
      'Wally',
      'Save Wally until your End Phase. Check that two different Melffys remain.',
    ])
  if (has('Puppy') && inDeck('Kalantosa'))
    out.push(['puppy', 'Puppy', 'Puppy can bring out Kalantosa on their turn.'])
  if (has('Catty') && inDeck('Pinny'))
    out.push(['pinny', 'Catty', 'Summon Catty in your End Phase. Have it find Pinny on their turn.'])
  if (has('Device')) out.push(['trap', 'Device', 'Set Device before passing your turn.'])
  if (has('Veiler')) out.push(['cost', 'Veiler', 'Keep Veiler in your hand for their Main Phase.'])
  return out
}

export function supports(kit, id, hand) {
  if (!['steps', 'forest', 'cat', 'mommy', 'wally', 'puppy', 'trap', 'cost'].includes(id)) return false
  try {
    position(kit, id, lessons[id].steps.length, hand)
    return true
  } catch (e) {
    if (e.message.startsWith('Invalid move')) return false
    throw e
  }
}

// Keep the opening choice grounded in the five cards actually dealt.
export function lessonStep(id, index, hand) {
  const step = lessons[id].steps[index]
  if (!hand || index !== 0 || !['forest', 'cat'].includes(id)) return step
  const first = step.choices[0]
  const other = hand.find((k) => '@' + k !== first)
  return {
    ...step,
    prompt: id === 'forest'
      ? 'Who can call another Nimble monster when Normal Summoned?'
      : 'Who can send itself to the Graveyard to call two Beasts?',
    choices: [first, '@' + other],
  }
}
