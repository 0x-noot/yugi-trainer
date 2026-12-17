// Card labels are stable across shuffles. Instances keep their own IDs as they move.
export const aliases = {
  'Ash Blossom & Joyous Spring': 'Ash',
  'Brotherhood of the Fire Fist - Tiger King': 'King',
  'Cosmic Cyclone': 'Cosmic',
  'D.D. Crow': 'Crow',
  'Dark Ruler No More': 'Ruler',
  'Droll & Lock Bird': 'Droll',
  'Effect Veiler': 'Veiler',
  'Fire Formation - Tenki': 'Tenki',
  'Foolish Burial': 'Foolish',
  'Heavy Polymerization': 'Heavy',
  'I:P Masquerena': 'IP',
  'Infinite Impermanence': 'Imperm',
  'Lightning Storm': 'Storm',
  'Luna Light Perfume': 'Perfume',
  'Lunalight Black Sheep': 'Sheep',
  'Lunalight Cat Dancer': 'Cat',
  'Lunalight Emerald Bird': 'Bird',
  'Lunalight Fusion': 'Fusion',
  'Lunalight Gold Leo': 'Gold',
  'Lunalight Kaleido Chick': 'Chick',
  'Lunalight Leo Dancer': 'Leo',
  'Lunalight Liger Dancer': 'Liger',
  'Lunalight Masquerade': 'Mask',
  'Lunalight Panther Dancer': 'Panther',
  'Lunalight Perfume Dancer': 'Dancer',
  'Lunalight Sabre Dancer': 'Sabre',
  'Lunalight Scarlet Tiger': 'Scarlet',
  'Lunalight Silver Hound': 'Hound',
  'Lunalight Tiger': 'Tiger',
  'Lunalight Wolf': 'Wolf',
  'Lunalight Yellow Marten': 'Marten',
  'Mulcharmy Fuwalos': 'Fuwalos',
  'Mulcharmy Purulia': 'Purulia',
  'Nibiru, the Primal Being': 'Nib',
  Polymerization: 'Poly',
  'S:P Little Knight': 'SP',
  'Solemn Judgment': 'Judgment',
  'Solemn Warning': 'Warning',
  'Stardust Dragon - Victim Sanctuary': 'Stardust',
  'Super Starslayer TY-PHON - Sky Crisis': 'Typhon',
  'Time Thief Redoer': 'Redoer',
  'Tri-Brigade Fraktall': 'Fraktall',
  'Ultimate Slayer': 'Slayer',
}
export const zones = {
  d: 'Deck',
  e: 'Extra',
  h: 'Hand',
  m: 'Monsters',
  s: 'Spells / Traps',
  g: 'Graveyard',
  b: 'Banished',
  x: 'Materials',
  a: 'Side',
  o: 'Opponent',
  r: 'Responses',
  z: 'Their GY',
  u: 'Link zone',
}
export function initial(deck, names, setup) {
  const state = {
    chain: [],
    used: [],
    turn: 'Main 1',
    lp: 8000,
    opp: 8000,
    count: 0,
    flags: [],
    log: [],
  }
  for (const z of Object.keys(zones)) state[z] = []
  let n = 0
  for (const [section, z] of Object.entries({ main: 'd', extra: 'e', side: 'a' })) {
    for (const [name, q] of Object.entries(deck[section]))
      for (let i = 0; i < q; i++) state[z].push({ id: ++n, k: names[name] })
  }
  for (const [z, cards] of Object.entries(setup)) {
    if (!zones[z]) {
      state[z] = cards
      continue
    }
    for (const k of cards.split(' ').filter(Boolean)) {
      if ('orz'.includes(z)) state[z].push({ id: ++n, k })
      else {
        const src = ['d', 'e', 'a'].find((src) => state[src].some((c) => c.k === k))
        if (!src) throw Error('Missing setup card ' + k)
        move(state, src + k + '>' + z)
      }
    }
  }
  state.count = setup.count || 0
  if (setup.asLeo) state.copy = state.m.find((c) => c.k === 'Chick').id
  return state
}
export function move(state, cmd, id) {
  const [from, to] = cmd.split('>'),
    pile = state[from[0]]
  const i = pile.findIndex((c) => c.k === from.slice(1) && (!id || c.id === id))
  if (i < 0 || !state[to]) throw Error('Invalid move ' + cmd)
  if ('ms'.includes(to) && state[to].length >= 5) throw Error('Zone full')
  const [card] = pile.splice(i, 1)
  if (state.lock === card.id && to !== 'm') delete state.lock
  if (state.copy === card.id && to !== 'm') delete state.copy
  if (to === 'm' && from[0] !== 'u') state.count++
  state[to].push(card)
  return card
}
export function runStep(before, action, id, selected = []) {
  const s = structuredClone(before)
  const moved = []
  for (const cmd of (action.moves || '').split(' ').filter(Boolean)) {
    const source = cmd.split('>')[0]
    moved.push(
      move(
        s,
        cmd,
        selected.find((c) => c.z + c.k === source)?.id || (source === action.source ? id : null),
      ),
    )
  }
  if (action.pop) {
    const top = s.chain.pop()
    if (!top || top.k !== action.pop) throw Error('Wrong resolution order ' + action.pop)
  }
  if (action.push) s.chain.push(...action.push)
  if (action.use) {
    if (s.used.includes(action.use)) throw Error('Already used ' + action.use)
    s.used.push(action.use)
  }
  if (action.change) action.change(s, moved)
  if (action.vanish) s.z = s.z.filter((c) => c.k !== action.vanish)
  s.log.push(action.label)
  return s
}
export function play(deck, names, lesson, path) {
  let state = initial(deck, names, lesson.setup)
  for (const choice of path) {
    const step = lesson.steps(state)[state.log.length]
    const a = step?.actions.find((a) => a.label === choice.label)
    if (!a || a.error) throw Error('Expired step')
    state = runStep(state, a, choice.id, choice.selected)
  }
  return state
}
