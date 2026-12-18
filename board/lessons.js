export const lessons = {}
export function add(id, title, goal, face, setup, steps, summary, group = 'First moves') {
  lessons[id] = {
    id,
    title,
    goal,
    face,
    setup,
    steps: typeof steps === 'function' ? steps : () => steps,
    summary,
    group,
  }
}
export const act = (label, moves = '', props = {}) => ({ label, moves, ...props })
export const step = (prompt, why, ...actions) => ({ prompt, why, actions })
export const one = (prompt, why, label, moves, props) => step(prompt, why, act(label, moves, props))
export const wrong = (label, error) => ({ label, error })
export const chain = (k, text) => [{ k, text }]
const opening = { h: 'Gold Hound Slayer Ash Imperm' }
const normal = one(
  'Normal Summon Gold Leo.',
  'Gold can search when summoned. Keep Silver Hound in hand so you can discard it when that search resolves.',
  'Summon Gold',
  'hGold>m',
  { source: 'hGold', use: 'Normal Summon' },
)
const search = one(
  'Activate Gold’s search.',
  'Ask for a response before taking a card from the Deck.',
  'Activate Gold',
  '',
  { source: 'mGold', push: chain('Gold', 'Search, then discard'), use: 'Gold • search' },
)
const pickSheep = step(
  'Find a way to get Polymerization.',
  'Black Sheep can discard itself for regular Polymerization. Assume the opponent passes.',
  act('Add Black Sheep', 'dSheep>h', { search: 'Sheep' }),
  wrong('Add Wolf', 'Legal, but you need a Fusion Spell before you can use your graveyard.'),
  wrong('Add Gold', 'Gold cannot search another copy of itself.'),
)
const discard = step(
  'Finish resolving Gold. Discard a card.',
  'This discard is part of the effect, so Hound can trigger. Nobody can interrupt between the search and discard.',
  act('Discard Hound', 'hHound>g', { source: 'hHound', pop: 'Gold' }),
  wrong(
    'Discard Sheep',
    'You can, but Hound would stay in hand. Send Hound to get a monster on the field.',
  ),
)
const hound = act('Hound • summon', '', {
  source: 'gHound',
  use: 'Hound • summon',
  push: chain('Hound', 'Summon from Deck'),
  change: (s) => (s.first ??= 'Hound'),
})
const gold = act('Gold • recover Hound', '', {
  source: 'mGold',
  use: 'Gold • recover',
  push: chain('Gold', 'Target Hound in GY'),
  change: (s) => (s.first ??= 'Gold'),
})
const recover = one(
  'Return Hound to your hand.',
  'Gold targets the discarded Hound. An effect already activated in the GY can still resolve after the card moves.',
  'Resolve Gold',
  'gHound>h',
  { pop: 'Gold' },
)
const call = one(
  'Bring out Kaleido Chick.',
  'Hound limits your Extra Deck summons to Lunalights while you control this face-up Chick. That still lets you fuse Perfume Dancer and Liger Dancer.',
  'Summon Chick',
  'dChick>m',
  { pop: 'Hound', search: 'Chick', change: (s, m) => (s.lock = m[0].id) },
)
function triggers(s) {
  return [
    step(
      'Both triggers are ready. Choose link 1.',
      'Declare both before resolving either. Hound first puts Gold’s recovery last, preventing Ash from responding directly to Hound.',
      hound,
      gold,
    ),
    {
      ...step(
        'Add the other trigger before resolving.',
        'Both triggers are optional. Here we want both. Assume no opponent response.',
        s.first === 'Gold' ? hound : gold,
        wrong('Pass', 'You would give up the other trigger. Declare it now.'),
      ),
    },
    ...(s.first === 'Gold' ? [call, recover] : [recover, call]),
  ]
}
// Coaching is attached to each action in the route, so either Chain order and
// both orders of the Fusion setup get the right explanation on undo and replay.
const teach = (move, stage, tip) => ({ ...move, stage, tip })
export const comboMap = [
  [
    'Chick',
    'Set up Chick',
    'Gold discards Hound. Their effects bring out Chick and put Hound back in your hand.',
  ],
  [
    'Dancer',
    'Fuse Perfume Dancer',
    'Sheep finds Polymerization. Fuse Gold and Hound, saving Chick to stand in for Leo Dancer.',
  ],
  [
    'Liger',
    'Summon Liger Dancer',
    'Perfume brings Gold back and finds Wolf. Wolf fuses Liger while Hound and Leo stay ready to negate a Spell or Trap.',
  ],
]
function start(s) {
  const reverse = s.first === 'Gold'
  const [first, second, top, bottom] = triggers(s)
  return [
    teach(
      normal,
      0,
      'This starts the Liger Dancer combo. Summoning Gold lets us discard Hound to bring out Kaleido Chick.',
    ),
    teach(
      search,
      0,
      'Gold adds a Lunalight to your hand, then makes you discard. We’ll find Black Sheep and discard Hound.',
    ),
    teach(
      pickSheep,
      0,
      'Black Sheep can trade itself for Polymerization later. That’s the Spell we’ll use to fuse Gold and Hound.',
    ),
    teach(
      discard,
      0,
      'Discard Silver Hound. Because Gold’s effect sends it to the Graveyard, Hound can summon Chick from your Deck.',
    ),
    teach(
      first,
      0,
      'A Chain is a stack of effects. Start with Hound so Gold can go on top and return Hound to your hand first.',
    ),
    teach(
      second,
      0,
      reverse
        ? 'Gold is link 1. Add Hound as link 2 to summon Chick before Gold gets Hound back.'
        : 'Hound is link 1. Add Gold as link 2 and target Hound in the Graveyard. The last link resolves first.',
    ),
    teach(
      top,
      0,
      reverse
        ? 'Link 2 goes first. Hound summons Chick, who can copy Leo Dancer’s name for the final Fusion.'
        : 'Link 2 goes first. Gold gets Hound back for our Fusion. Hound’s effect is still waiting on the Chain.',
    ),
    teach(
      bottom,
      0,
      reverse
        ? 'Chick is on the field. Finish link 1 to get Hound back so it can fuse with Gold.'
        : 'Link 1 still resolves even with Hound in hand. Choose Chick so it can copy Leo Dancer’s name for our final Fusion.',
    ),
  ]
}
function fullTurn(s) {
  const [choice, other] = prepare(s)
  const [find, revival, fetchWolf, scale, fuse, set, check] = end()
  return [
    ...start(s),
    teach(
      choice,
      1,
      'Sheep finds Polymerization. Chick copies Leo Dancer’s name for the final Fusion. Either can go first.',
    ),
    teach(
      other,
      1,
      s.order === 'chick'
        ? 'Chick can now stand in for Leo Dancer. Discard Sheep to get Polymerization for the first Fusion.'
        : 'Polymerization is ready. Send Leo Dancer from the Extra Deck so Chick can use its name as Fusion Material.',
    ),
    teach(
      perfume(),
      1,
      'Fuse Gold on the field with Hound in hand. Save Chick for Liger. Perfume Dancer will find our next Spell.',
    ),
    teach(
      find,
      2,
      'Luna Light Perfume does two jobs. It revives a monster, then helps find Wolf from the Graveyard.',
    ),
    teach(
      revival,
      2,
      'Gold has used both effects, but we still need it as Fusion Material. Leave Hound in the Graveyard for defense.',
    ),
    teach(
      fetchWolf,
      2,
      'Banish Perfume and discard Ultimate Slayer to find Wolf. Wolf can fuse using monsters in your Graveyard.',
    ),
    teach(
      scale,
      2,
      'Wolf works as a Spell in either outer back-row slot. One scale is enough to use its Fusion effect.',
    ),
    teach(
      fuse,
      2,
      'Chick counts as Leo Dancer. Use it with Perfume Dancer, Gold and Sheep so the real Leo and Hound stay in the Graveyard.',
    ),
    teach(
      set,
      2,
      'Set Infinite Impermanence to stop a monster effect next turn. You also have a response in the Graveyard.',
    ),
    teach(
      check,
      2,
      'Liger is on the field. Check which two cards you saved in the Graveyard and what they can stop.',
    ),
  ]
}
add(
  'chain',
  'Gold Leo + Silver Hound',
  'Start the Liger Dancer combo. Summon Chick and get Hound back in hand.',
  'Gold',
  opening,
  start,
  'You have Chick on the field and Hound back in hand. Both Gold effects are spent.',
)

const getPoly = one(
  'Turn Sheep into a Fusion Spell.',
  'Discarding Sheep pays its activation cost. Choose the search for regular Polymerization.',
  'Discard Sheep',
  'hSheep>g dPoly>h',
  { source: 'hSheep', search: 'Poly' },
)
const copyLeo = one(
  'Give Chick the name Liger needs.',
  'Send Leo Dancer as cost. Chick may stand in for Leo as Fusion Material this turn. A cost will not trigger Hound.',
  'Send Leo Dancer',
  'eLeo>g',
  { source: 'mChick', pick: 'eLeo', change: (s) => (s.copy = s.m.find((c) => c.k === 'Chick').id) },
)
function prepare(s) {
  const a = act('Sheep first', getPoly.actions[0].moves, {
    ...getPoly.actions[0],
    label: 'Sheep first',
    change: (s) => (s.order = 'sheep'),
  })
  const b = {
    ...copyLeo.actions[0],
    label: 'Chick first',
    change: (s) => {
      s.order = 'chick'
      copyLeo.actions[0].change(s)
    },
  }
  return [
    step(
      'Which card should act first?',
      'These two jobs are independent in this position. Do both before fusing.',
      a,
      b,
    ),
    s.order === 'chick' ? getPoly : copyLeo,
  ]
}
const perfume = (pair = 'mGold hHound') =>
  one(
    'Make Perfume Dancer. Keep Chick.',
    'Keep the name you copied. Hound’s Deck summon is already spent. Select both materials, then fuse.',
    'Use Polymerization',
    pair
      .split(' ')
      .map((c) => c + '>g')
      .join(' ') + ' hPoly>g eDancer>m',
    { pick: pair, source: 'hPoly' },
  )
const findPerfume = one(
  'Find the revival Spell.',
  'Perfume Dancer searches Luna Light Perfume after the Fusion.',
  'Search Perfume',
  'dPerfume>h',
  { source: 'mDancer', search: 'Perfume', use: 'Dancer • search' },
)
const revive = one(
  'Bring back a third monster.',
  'Revive Gold. Both effects have already been used, but it is still Fusion Material.',
  'Revive Gold',
  'hPerfume>g gGold>m',
  { source: 'hPerfume', pick: 'gGold' },
)
const getWolf = (cost = 'Slayer') =>
  one(
    'Use Perfume from your Graveyard.',
    'Banish the Spell and discard as cost. Save your other defensive cards.',
    'Find Wolf',
    'gPerfume>b h' + cost + '>g dWolf>h',
    { pick: 'h' + cost, source: 'gPerfume' },
  )
const wolf = one(
  'Put Wolf in a Pendulum Zone.',
  'Activate Wolf as a Spell in an outer back-row space. Its Fusion effect only needs this one scale.',
  'Activate Wolf',
  'hWolf>s',
  { source: 'hWolf' },
)
const finishWolf = one(
  'Fuse Liger. Keep Hound and Leo in the GY.',
  'Chick counts as Leo. Banish it, Dancer, Gold and Sheep. The restriction ends when Chick leaves.',
  'Use Wolf',
  'mChick>b mDancer>b mGold>b gSheep>b eLiger>m',
  { source: 'sWolf', pick: 'mChick mDancer mGold gSheep', use: 'Wolf • fusion' },
)
const setTrap = one(
  'Prepare a response for their turn.',
  'Set Imperm now. Check your remaining hand. Hound can banish itself and Leo to negate an on-field Spell/Trap activation.',
  'Set Imperm',
  'hImperm>s',
  {
    source: 'hImperm',
    change: (s) => {
      s.set = ['Imperm']
      s.turn = 'End'
    },
  },
)
const review = step(
  'They activate a Spell on the field. What can negate its activation?',
  'Hound can pay with itself and a Lunalight Fusion in your GY. Liger destroys Special Summoned monsters but does not negate.',
  act('Hound + Leo', '', { source: 'gHound' }),
  wrong('Liger’s wipe', 'Destroying monsters does not negate a Spell.'),
  wrong(
    'Set Imperm',
    'Imperm targets a face-up monster. Its column effect is a separate consideration.',
  ),
)
const end = (cost = 'Slayer') => [
  findPerfume,
  revive,
  getWolf(cost),
  wolf,
  finishWolf,
  setTrap,
  review,
]
const result = 'Liger, a set Imperm and a live Hound negate. Check what you kept in hand.'
add(
  'liger',
  'From Gold to Liger',
  'Make Liger and preserve Hound + Leo.',
  'Liger',
  opening,
  fullTurn,
  result,
  'Full turns',
)
const tenki = one(
  'Turn Tenki into your starter.',
  'Find a Level 4 or lower Beast-Warrior. Tenki stays face-up. Only one activation per turn.',
  'Find Gold Leo',
  'hTenki>s dGold>h',
  { search: 'Gold', source: 'hTenki', use: 'Tenki • activation' },
)
add(
  'tenki',
  'Start with Tenki',
  'Reach the same board through a search.',
  'Tenki',
  { h: 'Tenki Hound Slayer Ash Imperm' },
  (s) => [
    teach(
      tenki,
      0,
      'Tenki finds Gold Leo. From there, Gold and Hound can bring out Chick to start the Liger Dancer combo.',
    ),
    ...fullTurn(s),
  ],
  result,
  'Full turns',
)

const mask = one(
  'Activate Masquerade and send Hound.',
  'Use the Continuous Spell’s send effect during the Main Phase it was activated. This is an effect, not a cost.',
  'Send Silver Hound',
  'hMask>s dHound>g',
  { search: 'Hound', source: 'hMask', use: 'Masquerade • send' },
)
const bringChick = one(
  'Use Hound to call Chick.',
  'Hound was sent by an effect. Follow this copy of Chick to track the restriction.',
  'Summon Chick',
  'dChick>m',
  {
    source: 'gHound',
    search: 'Chick',
    use: 'Hound • summon',
    change: (s, m) => (s.lock = m[0].id),
  },
)
const scale = one(
  'Activate Tiger in an outer slot.',
  'Tiger is now a Spell. Its upper text works without a second scale.',
  'Place Tiger',
  'hTiger>s',
  { source: 'hTiger' },
)
function tigerRevive(k) {
  return one(
    'Revive ' + (k === 'Sheep' ? 'Black Sheep' : 'Gold Leo') + ' with Tiger.',
    'The revived monster’s effects are negated and it cannot attack. You can still use it as material.',
    'Tiger • revive',
    'g' + k + '>m',
    {
      pick: 'g' + k,
      source: 'sTiger',
      use: 'Tiger • scale',
      change: (s, m) => {
        s.muted = [...(s.muted || []), m[0].id]
      },
    },
  )
}
const resetTiger = (s) => {
  s.used = s.used.filter((t) => t !== 'Tiger • scale')
}
const fullSetup = { h: 'Gold Ash Imperm Slayer Nib' }
const goldAlone = [
  normal,
  search,
  one(
    'Take Yellow Marten and discard it.',
    'Choose a Spell search instead of immediately recovering the monster.',
    'Discard Marten',
    'dMarten>g',
    { pop: 'Gold' },
  ),
  step(
    'Save Gold’s recovery for Tiger.',
    'Marten was sent by effect. We need Masquerade to send Hound.',
    act('Find Masquerade', 'dMask>h', { source: 'gMarten', use: 'Marten • search' }),
    wrong('Recover Marten', 'Legal, but Gold would be unable to retrieve Tiger.'),
  ),
  mask,
  bringChick,
  one(
    'Send Tiger with Chick.',
    'A send cost still satisfies Gold. Gold does not say “by card effect”. Decline earlier recoveries to keep this one.',
    'Send Tiger',
    'dTiger>g',
    { source: 'mChick' },
  ),
  one(
    'Use the recovery you saved.',
    'Gold targets the Tiger just sent by Chick.',
    'Recover Tiger',
    'gTiger>h',
    { source: 'mGold', use: 'Gold • recover' },
  ),
  step(
    'Remove Hound’s restriction.',
    'Marten bounces Chick to summon itself. Once Chick leaves, Tiger King becomes legal.',
    act('Return Chick', 'mChick>h gMarten>m', { source: 'gMarten', use: 'Marten • summon' }),
    wrong(
      'Make Tiger King now',
      'Hound still restricts the Extra Deck, and Marten is not on the field.',
    ),
  ),
  one(
    'Stack two Level 4 Beast-Warriors.',
    'Marten becomes an Xyz material. It does not go to the banished pile when attached.',
    'Xyz Tiger King',
    'mGold>x mMarten>x eKing>m',
    { pick: 'mGold mMarten' },
  ),
  one(
    'Use Tiger King’s summon effect.',
    'Set a Fire Formation directly from the Deck. Tenki is Continuous so you can activate it this turn.',
    'Set Tenki',
    'dTenki>s',
    { source: 'mKing', change: (s) => (s.set = ['Tenki']) },
  ),
  one(
    'Activate Tenki to find Sheep.',
    'One activation per turn. This route assumes you did not already activate Tenki.',
    'Find Black Sheep',
    'dSheep>h',
    { source: 'sTenki', use: 'Tenki • activation', change: (s) => (s.set = []) },
  ),
  getPoly,
  scale,
  tigerRevive('Sheep'),
  one(
    'Fuse Sheep and hand Chick.',
    'Sheep is negated on the field, but its Graveyard effect will be available once it becomes material.',
    'Make Perfume Dancer',
    'mSheep>g hChick>g hPoly>g eDancer>m',
    { pick: 'mSheep hChick', source: 'hPoly' },
  ),
  one(
    'Declare three triggers.',
    'Choose Dancer first, Chick targeting Poly second, Sheep third. Skip Masquerade’s optional retrieval here.',
    'Build Chain',
    '',
    {
      push: [
        ...chain('Dancer', 'Find Perfume'),
        ...chain('Chick', 'Recover Poly'),
        ...chain('Sheep', 'Recover Chick'),
      ],
    },
  ),
  one(
    'Recover Chick.',
    'Sheep was sent to the Graveyard as Fusion Material.',
    'Resolve Sheep',
    'gChick>h',
    { pop: 'Sheep' },
  ),
  one(
    'Take Polymerization back.',
    'Chick’s effect already activated. It can still resolve after moving to hand.',
    'Resolve Chick',
    'gPoly>h',
    { pop: 'Chick', use: 'Chick • recover' },
  ),
  one(
    'Finish with the revival Spell.',
    'Dancer gets Luna Light Perfume. No actions between resolving links.',
    'Resolve Dancer',
    'dPerfume>h',
    { pop: 'Dancer', use: 'Dancer • search' },
  ),
  one(
    'Return Tiger, then summon Chick.',
    'Dancer resets the scale. Chick has returned to the field as a new instance, so its send effect is available again.',
    'Bounce Tiger',
    'sTiger>h hChick>m',
    { source: 'mDancer', use: 'Dancer • bounce', change: resetTiger },
  ),
  copyLeo,
  scale,
  tigerRevive('Sheep'),
  one(
    'Revive Hound with the Spell.',
    'Now all four materials are on the field. Hound will go back to the Graveyard.',
    'Revive Hound',
    'hPerfume>g gHound>m',
    { pick: 'gHound', source: 'hPerfume' },
  ),
  one(
    'Fuse four into Liger.',
    'Chick copies Leo. Hound has already used its Deck summon. Stop before optional recovery triggers.',
    'Finish with Poly',
    'mChick>g mDancer>g mSheep>g mHound>g hPoly>g eLiger>m',
    { pick: 'mChick mDancer mSheep mHound', source: 'hPoly' },
  ),
]
add(
  'gold',
  'Gold Leo alone',
  'Keep all four other cards. No Cross-Sheep.',
  'King',
  fullSetup,
  goldAlone,
  'Tiger King and Liger. Check Hound, Sheep and Masquerade before continuing.',
  'Full turns',
)
const frak = one(
  'Start without a Normal Summon.',
  'Fraktall sends itself for cost. It sends Level 3 Hound from Deck by effect.',
  'Use Fraktall',
  'hFraktall>g dHound>g',
  { search: 'Hound', source: 'hFraktall', use: 'Fraktall • send' },
)
add(
  'fraktall',
  'Fraktall to Chick',
  'Put Chick on the field without your Normal Summon.',
  'Fraktall',
  { h: 'Fraktall Ash Gold Imperm Wolf' },
  [frak, bringChick, copyLeo],
  'Chick can count as Leo. Your Normal Summon is still available.',
)
add(
  'double',
  'Two Gold Leos',
  'Use both copies to protect Chick.',
  'Fraktall',
  { h: 'Gold Gold Fraktall Foolish Imperm' },
  (s) => [
    normal,
    search,
    pickSheep,
    one(
      'Discard the Sheep you just found.',
      'Resolve the search first, then trigger Gold in a new Chain.',
      'Discard Sheep',
      'hSheep>g',
      { pop: 'Gold', source: 'hSheep' },
    ),
    one('Get Sheep back.', 'Use Gold’s other effect.', 'Recover Sheep', 'gSheep>h', {
      source: 'mGold',
      use: 'Gold • recover',
    }),
    getPoly,
    frak,
    bringChick,
    copyLeo,
    perfume('mGold hGold'),
    ...end(s.h.some((c) => c.k === 'Ash') ? 'Ash' : 'Foolish'),
  ],
  result,
  'Full turns',
)
add(
  'tiger',
  'Reset Tiger',
  'Bounce a scale and use it twice.',
  'Tiger',
  { h: 'Tiger Marten Poly', g: 'Gold Sheep' },
  [
    scale,
    tigerRevive('Gold'),
    one(
      'Return Tiger to summon Marten.',
      'You can return a Lunalight Spell in the scale. The next Tiger activation is a fresh instance.',
      'Bounce Tiger',
      'sTiger>h hMarten>m',
      { source: 'hMarten', use: 'Marten • summon', change: resetTiger },
    ),
    scale,
    tigerRevive('Sheep'),
    one(
      'Fuse both revived monsters.',
      'Leave Marten on the field. The revived monsters’ restrictions no longer apply in the GY.',
      'Summon Dancer',
      'hPoly>g mGold>g mSheep>g eDancer>m',
      { source: 'hPoly', pick: 'mGold mSheep' },
    ),
  ],
  'Two revivals from one Tiger. Check Dancer and Sheep’s triggers.',
)
add(
  'link',
  'Follow the arrows',
  'Use two non-Links, then react with I:P.',
  'IP',
  { m: 'Gold Bird Sheep' },
  (s) => [
    one(
      'Use two non-Links for I:P.',
      'No Hound restriction in this setup. Use Gold and Bird to leave Sheep for later.',
      'Make I:P',
      'mGold>g mBird>g eIP>u',
      {
        pick: 'mGold mBird',
        change: (s) => {
          s.count++
          s.flags = []
        },
      },
    ),
    step(
      'Which zones do I:P’s arrows open?',
      'From the occupied Extra Monster Zone, follow the lower left and lower right arrows.',
      act(s.rightLink ? 'M3 and M5' : 'M1 and M3', '', {
        change: (s) => {
          s.turn = 'Rival • Main 1'
          s.count = 0
          s.flags = [s.rightLink ? '↙ M3 · M5 ↘' : '↙ M1 · M3 ↘']
        },
      }),
      wrong('M2 and M4', 'Start above M2. Follow each diagonal down one row.'),
    ),
    one(
      'On their Main Phase, use I:P.',
      'Count I:P as one material alongside Sheep. Both are Effect Monsters. Use the vacated Extra Monster Zone.',
      'Link into S:P',
      'uIP>g mSheep>g eSP>u',
      {
        source: 'uIP',
        pick: 'uIP mSheep',
        change: (s) => {
          s.count++
          s.flags = ['Protected from opposing effect destruction']
        },
      },
    ),
  ],
  'S:P used a Link. Its optional banish costs direct attacks this turn.',
)
const foolish = one(
  'Send Hound by Spell effect.',
  'Foolish Burial sends by effect. Chick sending Hound as cost would not work.',
  'Foolish Burial',
  'hFoolish>g dHound>g',
  { source: 'hFoolish' },
)
for (const [id, k, startStep] of [
  ['burial', 'Foolish', foolish],
  ['mask', 'Mask', mask],
]) {
  add(
    id,
    k === 'Mask' ? 'Masquerade access' : 'Foolish Burial access',
    'Get Chick without spending your Normal Summon.',
    k,
    { h: k + ' Ash Imperm Gold Nib' },
    [startStep, bringChick, copyLeo],
    'Choose your Normal Summon with the Leo material ready.',
  )
}
add(
  'bird',
  'Bird and Hound',
  'Send by effect and draw a card.',
  'Bird',
  { h: 'Bird Hound Ash Imperm Slayer' },
  [
    one(
      'Normal Summon Emerald Bird.',
      'Bird can send a Lunalight card from hand to draw one.',
      'Summon Bird',
      'hBird>m',
      { source: 'hBird', use: 'Normal Summon' },
    ),
    one(
      'Send Hound and draw.',
      'The draw is fixed for this exercise. Hound starts a new Chain after the draw.',
      'Send Hound',
      'hHound>g dWolf>h',
      { source: 'hHound', use: 'Bird • draw' },
    ),
    bringChick,
    copyLeo,
  ],
  'You drew Wolf. Count your materials before committing.',
)

function challenge(id, title, goal, face, setup, steps, summary) {
  add(id, title, goal, face, setup, steps, summary, 'Challenges')
}
const disrupted = { h: 'Gold Mask Poly Ash Imperm' }
const respond = (k, text) =>
  one(
    'Your rival responds.',
    k === 'Veiler'
      ? 'Veiler targets Chick after the cost was paid. Resolve Veiler before Chick.'
      : 'They respond before Gold resolves. No more responses in this example.',
    k + ' • link 2',
    'r' + k + '>' + (k === 'Imperm' ? 'o' : 'z'),
    { push: chain(k, text) },
  )
const stopSearch = (k, reason) =>
  one('Resolve the response first.', reason, 'Resolve ' + k, '', {
    pop: k,
    change: (s) => (s.flags = [reason]),
  })
const noDiscard = (k) =>
  step(
    'What happens at link 1?',
    'No search means no discard. You can still activate Masquerade.',
    act('Skip both', k === 'Imperm' ? 'oImperm>z' : '', { pop: 'Gold' }),
    wrong('Discard a card', 'The discard happens on resolution, not as a cost.'),
  )
challenge(
  'ash',
  'Ash on Gold',
  'Restart after your search is negated.',
  'Ash',
  { ...disrupted, r: 'Ash' },
  (s) => [
    normal,
    search,
    respond('Ash', 'Stop the search'),
    stopSearch('Ash', 'Gold’s recovery still works'),
    noDiscard('Ash'),
    mask,
    ...triggers(s),
    copyLeo,
    perfume(),
    findPerfume,
  ],
  'Perfume is ready. Gold could still recover Hound because Ash only negated the search.',
)
challenge(
  'imperm',
  'Imperm on Gold',
  'Keep playing with a negated starter.',
  'Imperm',
  { ...disrupted, r: 'Imperm' },
  [
    normal,
    search,
    respond('Imperm', 'Target Gold'),
    stopSearch('Imperm', 'Gold negated this turn'),
    noDiscard('Imperm'),
    mask,
    step(
      'Can Gold recover this Hound?',
      'Gold is still negated on the field. Use Hound alone.',
      act('Use only Hound', '', { push: chain('Hound', 'Bring out Chick'), use: 'Hound • summon' }),
      wrong('Resolve Gold normally', 'Its field effects are negated for this turn.'),
    ),
    call,
    one(
      'Make the smaller Fusion.',
      'Both monsters are legal materials despite negation. Using Chick releases Hound’s restriction.',
      'Make Dancer',
      'mGold>g mChick>g hPoly>g eDancer>m',
      { pick: 'mGold mChick', source: 'hPoly' },
    ),
  ],
  'Dancer and Chick can now trigger. Check Masquerade before recovering Poly.',
)
challenge(
  'droll',
  'Droll after Tenki',
  'Summon from Deck while searches are shut off.',
  'Droll',
  { h: 'Tenki Fraktall Imperm Ash Slayer', r: 'Droll' },
  [
    tenki,
    one(
      'Droll resolves after Tenki.',
      'Neither player can add cards from their Main Deck to hand for the rest of this turn.',
      'Resolve Droll',
      'rDroll>z',
      { change: (s) => (s.flags = ['No Deck → hand']) },
    ),
    step(
      'What still works?',
      'Fraktall sends from Deck to GY. Hound summons from Deck. Neither adds to hand.',
      frak.actions[0],
      wrong('Search with Gold', 'You cannot activate the search with Droll already applying.'),
    ),
    bringChick,
  ],
  'Chick is available. You still have your Normal Summon.',
)
challenge(
  'crow',
  'Crow on Hound',
  'See what survives a banish.',
  'Crow',
  { ...opening, r: 'Crow' },
  [
    normal,
    search,
    pickSheep,
    discard,
    one(
      'Put Hound first and Gold second.',
      'Gold targets Hound in the GY.',
      'Build the Chain',
      '',
      {
        push: [...hound.push, ...gold.push],
        change: (s) => s.used.push(hound.use, gold.use),
      },
    ),
    respond('Crow', 'Target Hound'),
    one('Banish the target.', 'Their Crow resolves first.', 'Resolve Crow', 'gHound>b', {
      pop: 'Crow',
    }),
    one(
      'Gold loses its target.',
      'The recovery cannot move a banished monster.',
      'Resolve Gold',
      '',
      {
        pop: 'Gold',
      },
    ),
    step(
      'Does Hound still resolve?',
      'Hound already activated. Its effect does not require it to stay there.',
      call.actions[0],
      wrong('Skip Hound', 'Crow moved the card but did not negate its activated effect.'),
    ),
  ],
  'Chick still arrives. You lost Hound as a material in hand.',
)
challenge(
  'nib',
  'The fifth monster',
  'Check the count before committing.',
  'Nib',
  { m: 'Chick Dancer Gold', g: 'Sheep Hound Leo', s: 'Wolf', count: 4, asLeo: true, r: 'Nib' },
  [
    step(
      'Four summoned so far. Chick already copied Leo. Can Nibiru respond to Wolf yet?',
      'It counts monsters actually summoned, not effects activated. This Chick is the named material.',
      act('No, still four'),
      wrong('Yes, Wolf counts', 'Activating a Pendulum Scale is not summoning a monster.'),
    ),
    finishWolf,
    step(
      'Liger is the fifth. Can Nibiru tribute this Liger by effect?',
      'Liger is unaffected by non-Lunalight effects. Here there is nothing else face-up to Tribute.',
      act('Liger is protected'),
      wrong('Tribute Liger', 'The threshold does not override protection.'),
    ),
  ],
  'Track the count after every summon. A different fifth monster can change the answer.',
)
const wipe = (targets) =>
  one(
    'Clear Special Summoned monsters.',
    'Send Sabre Dancer as cost. Liger destroys opposing Special Summoned monsters, without negating effects.',
    'Use Liger',
    'eSabre>g ' + targets,
    { source: 'mLiger', use: 'Liger • wipe' },
  )
const hit = (k, n, moves = '') =>
  one(
    'Attack for ' + n.toLocaleString('en-US') + ' damage.',
    'Calculate damage before using another resource.',
    'Attack with ' + k,
    moves,
    {
      source: 'm' + k,
      change: (s) => {
        s.turn = 'Battle'
        s.opp = Math.max(0, s.opp - n)
      },
    },
  )
const finishSetup = { h: 'Fusion Gold Bird Hound', o: 'Extra' }
const quickFusion = one(
  'Fuse using one material from Extra.',
  'Their monster was Special Summoned from the Extra Deck. Send Leo plus three Lunalights in hand.',
  'Lunalight Fusion',
  'eLeo>g hGold>g hBird>g hHound>g hFusion>g eLiger>m',
  { source: 'hFusion', pick: 'eLeo hGold hBird hHound' },
)
challenge(
  'damage',
  'Find 8,000 damage',
  'One destroyable Extra Deck summon, no responses.',
  'Fusion',
  finishSetup,
  (s) => [
    quickFusion,
    step(
      'Decline Bird. Will you trigger Hound?',
      'Gold in Attack Position adds 600. Decline Gold’s search. Compare both outcomes by rewinding.',
      act('Summon Gold', 'dGold>m', {
        source: 'gHound',
        use: 'Hound • summon',
        change: (s, m) => {
          s.extraHit = true
          s.lock = m[0].id
        },
      }),
      act('Pass on Hound', '', { change: (s) => (s.extraHit = false) }),
    ),
    wipe('oExtra>z'),
    hit('Liger', 3800),
    hit('Liger', 3800),
    ...(s.extraHit ? [hit('Gold', 600)] : []),
  ],
  'Two attacks total 7,600. Add Gold’s 600 to reach 8,200.',
)
challenge(
  'heavy',
  'Heavy Polymerization',
  'A Normal Summoned monster changes the plan.',
  'Heavy',
  { h: 'Fusion Heavy Gold Bird Hound', o: 'Normal' },
  [
    step(
      'Which Spell can use Leo from Extra here?',
      'Heavy checks the number of opposing monsters. Lunalight Fusion needs an Extra Deck summon.',
      act('Heavy Polymerization', 'eLeo>b hGold>g hBird>g hHound>g hHeavy>g eLiger>m', {
        source: 'hHeavy',
        pick: 'eLeo hGold hBird hHound',
        change: (s) => (s.lp -= 3500),
      }),
      wrong(
        'Lunalight Fusion',
        'That monster was Normal Summoned. No extra source for Lunalight Fusion.',
      ),
    ),
    step(
      'Decline the optional triggers. Will Liger’s wipe remove it?',
      'The opponent’s Normal Summoned monster survives. You lost 3,500 LP for banishing Leo.',
      act('It survives'),
      wrong('Destroy it', 'Liger only destroys Special Summoned monsters.'),
    ),
  ],
  '4,500 LP remain. The banished Leo cannot pay for Hound.',
)
challenge(
  'trickstar',
  'Trickstar rematch',
  'Reconstruction • 4,000 DEF Token and Normal Summoned Candina.',
  'Nib',
  { m: 'Nib Dancer', o: 'Token Candina', g: 'Gold', h: 'Heavy Hound Sheep Bird', lp: 6100 },
  [
    step(
      'Can Nibiru’s 3,000 ATK beat the Token?',
      'Attack into 4,000 DEF and you lose 1,000 LP. Make a plan before battle.',
      act('Stay in Main 1'),
      wrong('Attack it', 'The Token survives. You take the difference.'),
    ),
    one(
      'Use Heavy to bring out Liger.',
      'Spend 3,500 LP. Use three hand materials and Leo from Extra. Decline the other optional effects.',
      'Make Liger',
      'hHeavy>g hBird>g hSheep>g hHound>g eLeo>b eLiger>m',
      { source: 'hHeavy', pick: 'eLeo hBird hSheep hHound', change: (s) => (s.lp -= 3500) },
    ),
    { ...wipe('oToken>z'), actions: [{ ...wipe('oToken>z').actions[0], vanish: 'Token' }] },
    step(
      'Which monster is left?',
      'The Token vanishes. Candina was Normal Summoned in this exercise.',
      act('Candina survives'),
      wrong('Neither', 'The Normal Summoned monster stays.'),
    ),
  ],
  'You removed the Token and still have to battle Candina. Watch your remaining LP against burn.',
)
challenge(
  'defend',
  'Protect your next turn',
  'Use Hound and set up Sabre for next turn.',
  'Sabre',
  { turn: 'Rival • Main 1', m: 'Liger', g: 'Hound Leo', o: 'Normal Special Special Spell' },
  [
    step(
      'They activate a Spell on the field. Stop its activation.',
      'Hound banishes itself and Leo. Liger can destroy monsters, but cannot negate the Spell.',
      act('Use Hound', 'gHound>b gLeo>b oSpell>z', { source: 'gHound', use: 'Hound • negate' }),
      wrong('Use Liger', 'The Spell would still resolve.'),
    ),
    wipe('oSpecial>z oSpecial>z'),
    one(
      'Pass through End and draw for turn.',
      'Sabre can only boost on a later turn. Assume no further responses.',
      'Next Main Phase',
      'dAsh>h',
      {
        change: (s) => {
          s.turn = 'Main 1'
          s.used = []
          s.count = 0
        },
      },
    ),
    one(
      'Give Liger 3,000 more ATK.',
      'Banish Sabre and target your Fusion. Liger is now at 6,800.',
      'Use Sabre',
      'gSabre>b',
      { source: 'gSabre', change: (s) => (s.flags = ['Liger • 6,800 ATK']) },
    ),
    hit('Liger', 4800, 'oNormal>z'),
    hit('Liger', 6800),
  ],
  'You beat 2,000 ATK, then attacked directly.',
)
challenge(
  'restart',
  'Turn three',
  'Reuse a surviving Masquerade.',
  'Mask',
  { turn: 'Turn 3 • Main 1', m: 'Dancer', s: 'Mask', h: 'Poly Sheep Ash', g: 'Gold' },
  [
    one(
      'Refresh Masquerade and summon Sheep.',
      'Dancer can return another Lunalight card, including your Continuous Spell.',
      'Return Masquerade',
      'sMask>h hSheep>m',
      { source: 'mDancer', use: 'Dancer • bounce' },
    ),
    mask,
    bringChick,
    copyLeo,
    one(
      'Fuse the old Dancer and Sheep.',
      'Keep Chick on the field with the copied name.',
      'Make second Dancer',
      'mDancer>g mSheep>g hPoly>g eDancer>m',
      { source: 'hPoly', pick: 'mDancer mSheep' },
    ),
    one(
      'Chain Sheep, Dancer and Masquerade.',
      'Resolve Masquerade first, return Poly and discard Ash. Dancer gets Perfume. Sheep recovers Gold.',
      'Resolve triggers',
      'gPoly>h hAsh>g dPerfume>h gGold>h',
      { change: (s) => s.used.push('Masquerade • extend', 'Dancer • search') },
    ),
    one(
      'Use Masquerade’s one GY allowance.',
      'Banish Sheep and send the other three materials to the Graveyard.',
      'Fuse Liger',
      'gSheep>b mChick>g mDancer>g hGold>g hPoly>g eLiger>m',
      { source: 'hPoly', pick: 'gSheep mChick mDancer hGold' },
    ),
  ],
  'Your surviving cards became a new Liger. Check Hound and Leo.',
)
challenge(
  'side',
  'Between games',
  'Game two • Going second into heavy back row.',
  'Cosmic',
  { turn: 'Side Deck' },
  [
    step(
      'Swap two Ultimate Slayers for back-row removal.',
      'Cosmic Cyclone banishes a Spell or Trap for 1,000 LP. Keep the same deck sizes.',
      act('Bring in two Cosmic', 'dSlayer>a dSlayer>a aCosmic>d aCosmic>d'),
      wrong('Bring in two Veilers', 'Veiler interacts with a monster, not a Set Trap.'),
    ),
    step(
      'What do you do after the match?',
      'Restore your original list before the next opponent.',
      act('Undo the swaps', 'dCosmic>a dCosmic>a aSlayer>d aSlayer>d'),
      wrong('Leave it changed', 'Return to your registered starting list.'),
    ),
  ],
  'Main and Side are restored. Choose swaps from what you actually saw.',
)

add(
  'puppy',
  'Puppy calls a friend',
  'Return Puppy, then start a fresh Chain.',
  'Puppy',
  { turn: 'End Phase', h: 'Puppy', r: 'Visitor' },
  [
    one(
      'It’s your End Phase. Bring out Puppy.',
      'Puppy can jump out of your hand during your End Phase.',
      'Summon Puppy',
      'hPuppy>m',
      { source: 'hPuppy', use: 'Puppy • summon' },
    ),
    one(
      'Your friend starts their turn.',
      'Their monster has no effect. Its Normal Summon gives Puppy a chance to react.',
      'They summon',
      'rVisitor>o',
      {
        change: (s) => {
          s.turn = 'Rival • Main 1'
          s.count = 0
          s.used = []
        },
      },
    ),
    one(
      'Let Puppy run home.',
      'Activate in response to their summon. Your friend lets it resolve.',
      'Activate Puppy',
      '',
      { source: 'mPuppy', push: chain('Puppy', 'Return and summon') },
    ),
    one(
      'Return Puppy and call Kalantosa.',
      'Finish the whole effect before starting another Chain.',
      'Call Kalantosa',
      'mPuppy>h dKalantosa>m',
      { pop: 'Puppy' },
    ),
    step(
      'Kalantosa arrived by a Beast’s effect. What next?',
      'Start a new Chain. Target the other monster. Assume no response.',
      act('Start a new Chain', '', { push: chain('Kalantosa', 'Target Visitor') }),
      wrong('Go back to link 1', 'Puppy has finished. Kalantosa gets its own Chain now.'),
    ),
    one(
      'Destroy their monster.',
      'Puppy is safely back in hand for your next End Phase.',
      'Resolve',
      'oVisitor>z',
      { pop: 'Kalantosa' },
    ),
  ],
  'Puppy is home. Kalantosa is still on your field.',
  'Family',
)
add(
  'blue',
  'A first Blue-Eyes turn',
  'Use Roar, then battle on the next turn.',
  'Dragon',
  { h: 'Roar Sage' },
  [
    one(
      'Use the green Spell, Roar.',
      'Play it from hand during your Main Phase. Your friend can respond.',
      'Play Roar',
      'hRoar>s',
      { source: 'hRoar', push: chain('Roar', 'Summon a Dragon') },
    ),
    one(
      'Bring out Blue-Eyes in Defense Position.',
      'A Special Summon leaves your Normal Summon available. Only Dragons from Extra for the rest of the turn.',
      'Resolve Roar',
      'sRoar>g dDragon>m',
      { pop: 'Roar', change: (s) => (s.defense = true) },
    ),
    step(
      'First turn of the duel. Can you attack?',
      'No battle on turn one. Your Dragon is also defending.',
      act('Pass the turn', '', { change: (s) => (s.turn = 'Rival • End') }),
      wrong('Attack', 'Wait until your next turn.'),
    ),
    one(
      'Your friend leaves an empty field. Draw one.',
      'Your Dragon is still there. In your Main Phase, change its position.',
      'Draw',
      'dVeiler>h',
      {
        change: (s) => {
          s.turn = 'Main 1'
          s.count = 0
        },
      },
    ),
    one(
      'Turn Blue-Eyes upright.',
      'You summoned it on an earlier turn. Now it can attack.',
      'Attack Position',
      '',
      { source: 'mDragon', change: (s) => (s.defense = false) },
    ),
    hit('Dragon', 3000),
  ],
  'Their Life Points drop from 8,000 to 5,000.',
  'Family',
)

challenge(
  'veiler',
  'Veiler on Chick',
  'Track what happens to the cost.',
  'Veiler',
  { m: 'Chick Gold', h: 'Poly Hound', r: 'Veiler' },
  [
    one(
      'Try to copy Leo Dancer.',
      'Pay Chick’s cost as soon as you activate. Gold can respond to the send in a later trigger window, not during this Chain.',
      'Send Leo',
      'eLeo>g',
      { source: 'mChick', pick: 'eLeo', push: chain('Chick', 'Copy Leo for Fusion') },
    ),
    respond('Veiler', 'Target Chick'),
    one(
      'Resolve Veiler.',
      'Chick’s field effects are negated for the rest of the turn.',
      'Negate Chick',
      '',
      { pop: 'Veiler', change: (s) => (s.muted = [s.m[0].id]) },
    ),
    step(
      'Where is Leo Dancer now?',
      'Chick paid its cost before Veiler activated. Decline Gold’s recovery. Chick does not count as Leo.',
      act('Still in the GY', '', { pop: 'Chick' }),
      wrong('Back in Extra', 'A negated effect does not refund its cost.'),
    ),
    step(
      'Can this Chick count as Leo right now?',
      'Chick is still a Lunalight monster. You can use it to make a smaller Fusion.',
      act('No • make Dancer', 'mChick>g mGold>g hPoly>g eDancer>m', { pick: 'mChick mGold' }),
      wrong(
        'Yes • make Liger',
        'The name copy did not resolve. You also need three other materials.',
      ),
    ),
  ],
  'Your Leo stayed in the Graveyard. Dancer can now trigger.',
)

// Build the route from the opening, not from a later hand that changes during replay.
// Search the missing half of the pair, or send Hound separately after Gold resolves.
const getHound = one(
  'Find Silver Hound.',
  'Discard the Hound you just searched to trigger both effects.',
  'Add Silver Hound',
  'dHound>h',
  { search: 'Hound' },
)
export function partial(l, hand) {
  const setup = { ...l.setup, h: hand.join(' ') }
  if (l.id === 'chain' && !hand.includes('Hound'))
    return {
      ...l,
      setup,
      alt: true,
      title: 'Gold finds Hound',
      goal: 'Reach Chick and recover Hound. This short line does not assume Polymerization.',
      steps: (s) => [normal, search, getHound, discard, ...triggers(s)],
    }
  if (l.id === 'fraktall' && !hand.includes('Fraktall') && hand.includes('Tenki'))
    return {
      ...l,
      setup,
      alt: true,
      title: 'Tenki finds Fraktall',
      steps: () => [
        one(
          'Search Fraktall with Tenki.',
          'Fraktall is a Level 4 Beast-Warrior. Keep your Normal Summon.',
          'Find Fraktall',
          'hTenki>s dFraktall>h',
          { search: 'Fraktall', source: 'hTenki', use: 'Tenki • activation' },
        ),
        frak,
        bringChick,
        copyLeo,
      ],
    }
  return { ...l, setup }
}
function alternate(hand, viaTenki) {
  if (hand.includes('Hound')) return null
  if (hand.includes('Sheep')) return { pair: true }
  const senders = { Mask: mask, Foolish: foolish, Fraktall: frak }
  const sender = hand.find((k) => senders[k])
  if (!sender) return null
  const rest = hand.slice()
  for (const k of [viaTenki ? 'Tenki' : 'Gold', sender]) {
    const i = rest.indexOf(k)
    if (i >= 0) rest.splice(i, 1)
  }
  const spare = [
    'Slayer',
    'Storm',
    'Heavy',
    'Fuwalos',
    'Purulia',
    'Nib',
    'Ash',
    'Imperm',
    'Fusion',
    'Foolish',
    'Fraktall',
    'Tenki',
  ].find((k) => rest.includes(k))
  return spare ? { spare, send: senders[sender] } : null
}
export function flexible(l, hand) {
  const alt = alternate(hand, l.id === 'tenki')
  const viaTenki = l.id === 'tenki'
  const poly = hand.includes('Poly'),
    hasWolf = hand.includes('Wolf')
  const setup = { ...l.setup, h: hand.join(' ') }
  const track = {
    ...l,
    setup,
    flex: true,
    alt: !!alt,
    goal: 'Make Liger and save Hound with Leo for their turn.',
    summary: 'Liger is ready. Hound and Leo can stop an on-field Spell or Trap activation.',
  }
  track.steps = (s) => {
    const first = viaTenki
      ? [
          teach(
            tenki,
            0,
            'Use Tenki to find Gold. Check what is already in hand before choosing your Fusion materials.',
          ),
        ]
      : []
    const open = start(s)
    if (poly)
      open[2] = teach(
        {
          ...pickSheep,
          prompt: 'You have Polymerization. Who can be material instead?',
          why: 'Find Sheep and use it alongside Hound. Keep Gold on the field.',
        },
        0,
        'With Polymerization already in hand, use Black Sheep itself as Fusion Material. Save Gold for Liger.',
      )
    if (alt) {
      open[0] = normal
      open[1] = search
      if (alt.pair) open[2] = getHound
      else
        open.splice(
          3,
          1,
          one(
            'Discard ' + alt.spare + ' to finish Gold’s effect.',
            'Save the effect that can send Hound from Deck. Keep Sheep available for the Fusion.',
            'Discard ' + alt.spare,
            'h' + alt.spare + '>g',
            { source: 'h' + alt.spare, pop: 'Gold' },
          ),
          alt.send,
        )
    }
    const lines = [...first, ...open]
    if (poly) {
      lines.push(
        teach(
          step(
            'Polymerization is already in hand. What can you skip?',
            'Use Sheep as material. Chick still needs to copy Leo.',
            act('Skip Sheep’s search'),
            wrong('Skip copying Leo', 'Liger still needs the name Leo Dancer.'),
          ),
          1,
          'The Spell is ready. Keep Sheep as material and copy Leo with Chick.',
        ),
        teach(copyLeo, 1, 'Send Leo Dancer as cost so Chick can stand in for it.'),
        teach(
          perfume('hSheep hHound'),
          1,
          'Fuse Sheep and Hound from hand. Keep Gold and Chick on the field. Decline Sheep’s optional recovery.',
        ),
      )
    } else lines.push(...fullTurn(s).slice(8, 11))
    if (hand.filter((k) => k === 'Perfume').length < 2)
      lines.push(
        teach(
          findPerfume,
          2,
          'After the Fusion, get Luna Light Perfume. It can revive one of the materials.',
        ),
      )
    lines.push(
      poly
        ? teach(
            one(
              'Bring back Black Sheep.',
              'Keep Hound in the Graveyard for its negate.',
              'Revive Sheep',
              'hPerfume>g gSheep>m',
              { source: 'hPerfume', pick: 'gSheep' },
            ),
            2,
            'Revive Sheep to complete your four materials. Gold never left the field.',
          )
        : teach(revive, 2, 'Revive Gold for the final Fusion. Keep Hound in the Graveyard.'),
    )
    if (hasWolf)
      lines.push(
        teach(
          step(
            'Wolf is in hand. Spend Perfume’s second effect?',
            'The piece you wanted is already here.',
            act('Save the discard'),
            wrong('Search for Wolf', 'Your only Wolf is already in hand.'),
          ),
          2,
          'Your scale is ready. Keep Perfume in the Graveyard and save your other cards.',
        ),
      )
    else {
      const spare =
        s.h.find((c) => ['Slayer', 'Storm', 'Heavy'].includes(c.k)) ||
        s.h.find((c) => !['Imperm', 'Ash'].includes(c.k)) ||
        s.h[0]
      const fetch = getWolf(spare?.k || 'Slayer')
      fetch.actions[0].anyDiscard = true
      lines.push(
        teach(
          fetch,
          2,
          'Banish Perfume and choose a discard for Wolf. Consider keeping a card you can use on their turn.',
        ),
      )
    }
    lines.push(
      teach(
        wolf,
        2,
        'Choose an outer slot for Wolf. Its scale effect lets you fuse from the field and Graveyard.',
      ),
    )
    const fuse = poly
      ? one(
          'Use your four field monsters.',
          'Chick stands in for Leo. Keep the real Leo and Hound in the Graveyard.',
          'Use Wolf',
          'mChick>b mDancer>b mGold>b mSheep>b eLiger>m',
          { source: 'sWolf', pick: 'mChick mDancer mGold mSheep', use: 'Wolf • fusion' },
        )
      : finishWolf
    lines.push(teach(fuse, 2, fuse.why))
    if (s.h.some((c) => c.k === 'Imperm') || s.set?.includes('Imperm'))
      lines.push(teach(setTrap, 2, 'Set Infinite Impermanence to keep a second response ready.'))
    lines.push(
      teach(
        { ...review, actions: review.actions.slice(0, 2) },
        2,
        'Look at your Graveyard. Which pair did you save for this activation?',
      ),
    )
    return lines
  }
  return track
}

add(
  'trap',
  'Set your first Trap',
  'Prepare True Light, wait, then bring out Blue-Eyes.',
  'Light',
  { h: 'Light Dragon' },
  [
    one(
      'Set True Light face-down.',
      'The pink card is a Trap. Set it behind your monsters and keep Blue-Eyes in your hand.',
      'Set True Light',
      'hLight>s',
      { source: 'hLight', change: (s) => (s.set = ['Light']) },
    ),
    step(
      'Can you flip it up this turn?',
      'A Trap normally has to wait until a later turn. Let your friend start their turn.',
      act('Pass the turn', '', { change: (s) => (s.turn = 'Rival • Main 1') }),
      wrong('Flip it now', 'You just Set it. Give your friend a turn first.'),
    ),
    one(
      'Your friend passes priority. Flip your Trap.',
      'Activate True Light and choose its summon effect. Your friend has no response.',
      'Activate True Light',
      '',
      {
        source: 'sLight',
        push: chain('Light', 'Bring out Blue-Eyes'),
        change: (s) => (s.set = []),
      },
    ),
    one(
      'Bring Blue-Eyes out of your hand.',
      'True Light can summon this Dragon from your hand or Graveyard. A Continuous Trap stays face-up.',
      'Summon Blue-Eyes',
      'hDragon>m',
      { source: 'hDragon', pop: 'Light' },
    ),
    step(
      'Where does True Light stay?',
      'The infinity symbol means Continuous. Remember that losing this face-up Trap to the Graveyard destroys your monsters.',
      act('Face-up behind my Dragon'),
      wrong('In the Graveyard', 'A Continuous Trap stays face-up after this effect.'),
    ),
  ],
  'You waited a turn, flipped True Light and summoned Blue-Eyes.',
  'Family',
)
add(
  'sage',
  'Your first response',
  'Play Sage, ask for a response and resolve a Chain backwards.',
  'Sage',
  { h: 'Sage', r: 'Ash' },
  [
    one(
      'Normal Summon Sage.',
      'Place the small orange monster in the front row. Its effect can find a card in your Deck.',
      'Summon Sage',
      'hSage>m',
      { source: 'hSage', use: 'Normal Summon' },
    ),
    one(
      'Say “Sage effect. Any response?”',
      'You are asking to find Effect Veiler. Wait before taking it. This is Chain Link 1.',
      'Activate Sage',
      '',
      { source: 'mSage', push: chain('Sage', 'Find Veiler') },
    ),
    one(
      'Your friend discards Ash Blossom.',
      'Ash can stop an effect that would add a card from Deck to hand. This is Chain Link 2.',
      'Friend uses Ash',
      'rAsh>z',
      { push: chain('Ash', 'Stop the search') },
    ),
    step(
      'You both pass. Which effect goes first?',
      'The last effect added is the first one you carry out. Ash stops Sage’s search.',
      act('Resolve Ash', '', { pop: 'Ash' }),
      wrong('Resolve Sage', 'Start at link 2, the most recent response.'),
    ),
    one(
      'Finish Sage’s effect.',
      'Ash stopped the search. Veiler stays in the Deck and Sage stays on the field.',
      'Finish without searching',
      '',
      { pop: 'Sage' },
    ),
    step(
      'What if your friend had passed instead?',
      'Without a response, Sage could find Effect Veiler, a Level 1 LIGHT Tuner.',
      act('Add Effect Veiler'),
      wrong('Discard Sage', 'Sage stays on the field when it uses its search.'),
    ),
  ],
  'Rehearse both endings aloud. With Ash you get no search. Without Ash you get Veiler.',
  'Family',
)
