// Each round is a fresh position. Two correct first attempts out of three win the round.
const task = (text, good, other, why, cards, drill) => ({ text, good, other, why, cards, drill })
const responses = {
  ash: [
    task(
      'Ash Blossom resolves against Gold. What do you do with your hand?',
      'Skip both parts',
      'Discard a card',
      'Gold does not add or discard. Its separate recovery effect is still available.',
      ['Gold', 'Ash'],
      'ash',
    ),
    task(
      'You activate Masquerade. How can you still reach Chick?',
      'Send Hound',
      'Send Wolf',
      'Sending Hound by effect starts another Chain.',
      ['Mask', 'Hound', 'Wolf'],
      'ash',
    ),
    task(
      'Hound activates. Can Gold still recover it?',
      'Yes, target Hound',
      'No, skip Gold',
      'Ash only negated the search. Add Gold as link 2, return Hound and then summon Chick.',
      ['Gold', 'Hound', 'Chick'],
      'ash',
    ),
  ],
  imperm: [
    task(
      'Infinite Impermanence resolves on Gold. What happens at link 1?',
      'Skip the search and discard',
      'Discard without searching',
      'Gold resolves negated. The discard is part of the same effect.',
      ['Gold', 'Imperm'],
      'imperm',
    ),
    task(
      'Masquerade sends Hound. Can Gold successfully return it right now?',
      'No, use Hound alone',
      'Yes, add Gold as usual',
      'Gold is still face-up and negated for this turn. Hound can still summon Chick.',
      ['Mask', 'Gold', 'Hound'],
      'imperm',
    ),
    task(
      'Chick arrives. Gold is still negated. Which Fusion can you make with just those two?',
      'Perfume Dancer',
      'Liger Dancer',
      'Negation does not stop Gold being material. Liger needs four materials.',
      ['Gold', 'Chick', 'Poly'],
      'imperm',
    ),
  ],
  pass: [
    task(
      'Your rival passes. You have Polymerization but no Hound. How can Gold get Chick out without using Masquerade?',
      'Find and discard Hound',
      'Search another Gold',
      'Gold cannot search itself. Its discard sends Hound by effect.',
      ['Gold', 'Poly', 'Hound'],
      'chain',
    ),
    task(
      'Choose Hound as link 1, then Gold as link 2. What resolves first?',
      'Gold returns Hound',
      'Hound summons Chick',
      'Resolve in reverse order. Hound can resolve even after moving.',
      ['Gold', 'Hound'],
      'chain',
    ),
    task(
      'Chick arrives. You want Perfume Dancer and a future Leo substitute. Who should fuse?',
      'Gold and Hound',
      'Gold and Chick',
      'Use Hound from hand and Gold on the field. Keep Chick to copy Leo Dancer.',
      ['Gold', 'Hound', 'Chick', 'Poly'],
      'liger',
    ),
  ],
}
const trick = [
  task(
    'You have 6,100 LP. Nibiru has 3,000 ATK. What happens if you attack their 4,000 DEF Token?',
    'Lose 1,000 LP',
    'Clear the Token',
    'You are still in Main Phase 1. Avoid that battle. Their Normal Summoned Candina is also on the field.',
    ['Nib', 'Dancer'],
    'trickstar',
  ),
  task(
    'Use Heavy, banish Leo Dancer from Extra and fuse three Lunalights from hand. How much LP remains?',
    '2,600',
    '3,100',
    'Heavy loses you 3,500 LP here. Check your remaining LP before risking burn.',
    ['Heavy', 'Leo', 'Liger'],
    'heavy',
  ),
  task(
    'Liger sends Sabre Dancer for its wipe. What remains on their field?',
    'Candina only',
    'Nothing',
    'The Token was Special Summoned. This Candina was Normal Summoned. Plan your attacks around her.',
    ['Liger', 'Sabre'],
    'trickstar',
  ),
]
const close = [
  task(
    'They have 8,000 LP and one destroyable monster summoned from Extra. Which card can use Leo Dancer from Extra without losing LP?',
    'Lunalight Fusion',
    'Heavy Polymerization',
    'Use Gold, Bird and Hound in hand with Leo from Extra. Assume no responses.',
    ['Fusion', 'Heavy', 'Leo'],
    'damage',
  ),
  task(
    'Liger arrives. Bird declines. How can Hound close the gap if Liger will attack directly twice?',
    'Summon Gold in Attack Position',
    'Decline Hound',
    'Two attacks total 7,600. Gold provides another 600 ATK. Decline Gold’s search.',
    ['Hound', 'Liger', 'Gold'],
    'damage',
  ),
  task(
    'You have another Lunalight in Extra. What clears their blocker before combat?',
    'Liger’s Quick Effect',
    'Hound’s negate',
    'Liger destroys their Special Summoned monster. Your three direct attacks total 8,200.',
    ['Liger', 'Gold'],
    'damage',
  ),
]
const protect = [
  task(
    'They activate a Spell on the field. Your Liger is face-up. Hound and Leo are in the Graveyard. Who negates?',
    'Banish Hound and Leo',
    'Send Sabre for Liger',
    'Hound stops the activation. Liger can destroy monsters later.',
    ['Liger', 'Hound', 'Leo'],
    'defend',
  ),
  task(
    'Liger sends Sabre during their turn. When can Sabre boost Liger?',
    'Your next Main Phase',
    'Immediately',
    'Sabre needs a later turn and your Main Phase.',
    ['Liger', 'Sabre'],
    'defend',
  ),
  task(
    'Liger now has 6,800 ATK. Their last monster has 2,000 ATK. How much damage does your first attack deal?',
    '4,800',
    '6,800',
    'After the first battle, your second attack can be direct if the field is clear.',
    ['Liger'],
    'defend',
  ),
]
export const sideQuestion = task(
  'You saw several dangerous Set Traps. You’re going second. Which two cards could replace two Ultimate Slayers?',
  'Two Cosmic Cyclones',
  'Two Effect Veilers',
  'Cyclone answers a Spell or Trap. Restore your original list after the match.',
  ['Slayer', 'Cosmic', 'Veiler'],
  'side',
)
export function newMatch(rng = Math.random) {
  return {
    response: ['ash', 'imperm', 'pass'][Math.floor(rng() * 3)],
    last: rng() < 0.5 ? 'close' : 'protect',
    flip: Array.from({ length: 10 }, () => rng() < 0.5),
    round: 0,
    at: 0,
    wins: 0,
    history: [],
    stage: 'reveal',
  }
}
export function question(m) {
  if (m.stage === 'side') return sideQuestion
  return [responses[m.response], trick, m.last === 'close' ? close : protect][m.round][m.at]
}
export function playMatch(m, answer) {
  if (m.stage === 'done') return
  if (m.stage === 'reveal') {
    m.stage = 'question'
    return
  }
  if (m.feedback) {
    delete m.feedback
    if (m.stage === 'side') {
      m.stage = 'question'
      return
    }
    if (++m.at < 3) return
    if (m.history.slice(-3).filter((r) => r.ok).length >= 2) m.wins++
    m.round++
    m.at = 0
    m.stage = m.wins === 2 || m.round - m.wins === 2 ? 'done' : m.round === 1 ? 'side' : 'question'
    return
  }
  if (typeof answer !== 'boolean') return
  const q = question(m)
  m.feedback = { ok: answer, drill: q.drill, text: q.text }
  m.history.push(m.feedback)
}
