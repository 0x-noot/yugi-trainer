// Keys stay stable across edits to the shopping list.
const details = {
  Puppy: [
    15253,
    '🐶',
    '2',
    300,
    100,
    'When a rival summons or targets Puppy for an attack, Puppy can return to hand and call another small Beast from the Deck. Try Kalantosa.',
  ],
  Wally: [
    17424,
    '🦭',
    '2',
    0,
    400,
    'On a rival summon or attack targeting Wally, return Wally to hand to call two differently named Melffys other than Wally. Puppy and Catty make a useful pair.',
  ],
  Catty: [
    15252,
    '🐱',
    '2',
    200,
    200,
    'Return Catty on a rival summon or an attack targeting Catty. Add a Beast other than Catty to hand. Pinny is a good choice.',
  ],
  Kalantosa: [
    10922,
    '🐇',
    '2',
    200,
    1400,
    'After a Beast effect Special Summons this, you can target and destroy one card. A Normal Summon will not do it.',
  ],
  Pinny: [
    17425,
    '🐬',
    '2',
    300,
    100,
    'Tuner. After another face-up Beast returns from your field to hand, Pinny can jump out and Synchro Summon with Melffys in hand.',
  ],
  Fenny: [
    15251,
    '🦊',
    '2',
    100,
    300,
    'When Fenny retreats, Special Summon a Beast other than Fenny from your hand. Look for Kalantosa.',
  ],
  Pony: [
    15254,
    '🐴',
    '2',
    400,
    0,
    'When Pony retreats, you can recover a Level 2 or lower Beast other than Pony from your Graveyard.',
  ],
  Beaver: [
    13256,
    '🦫',
    '2',
    400,
    100,
    'When Normal Summoned, it can call a Level 3 or lower Nimble monster from Deck or Graveyard. Two Beavers make Forest.',
  ],
  Rescue: [
    6262,
    '🐈',
    '3',
    300,
    100,
    'Send this face-up Cat to the Graveyard to call two Level 3 or lower Beasts from your Deck. Their effects are negated. Use them before the End Phase.',
  ],
  Alpha: [
    15502,
    '🦁',
    '8',
    3000,
    2500,
    'Compare total ATK. If theirs is higher you can Special Summon Alpha from hand. It can trade your Beasts for returns on their field.',
  ],
  Veiler: [
    8933,
    '🪽',
    '1',
    0,
    0,
    'Tuner. During their Main Phase, send Veiler from hand to the Graveyard to negate a face-up opposing effect monster until the turn ends.',
  ],
  Footsteps: [
    23008,
    '🐾',
    'Normal Spell',
    null,
    null,
    'Add up to four differently named Melffy monsters, then go straight to your End Phase. Only Melffy Special Summons are allowed for that entire turn.',
  ],
  Contest: [
    17465,
    '👀',
    'Continuous Spell',
    null,
    null,
    'Reveal a Beast, exchange it for a differently named Melffy from Deck or Graveyard, and put the revealed card under your Deck.',
  ],
  Hide: [
    15291,
    '🌳',
    'Continuous Spell',
    null,
    null,
    'Protects each of your Beasts once per turn against destruction by an effect. Shuffle back three differently named Beasts from the Graveyard to draw one.',
  ],
  Tag: [
    15290,
    '🎀',
    'Quick-Play Spell',
    null,
    null,
    'Target one Melffy monster in your Graveyard and Special Summon it. Set this first to use it on their turn.',
  ],
  School: [
    10992,
    '🏫',
    'Normal Spell',
    null,
    null,
    'Start with no monsters. Call three differently named small Beast effect monsters. Their effects are negated and they are destroyed in the End Phase. Only Special Summon Beasts after this resolves this turn.',
  ],
  Book: [
    5432,
    '📘',
    'Quick-Play Spell',
    null,
    null,
    'Turn a face-up monster face-down in Defense Position. Link Monsters cannot go into Defense Position.',
  ],
  Raigeki: [
    4343,
    '⚡',
    'Normal Spell',
    null,
    null,
    'Destroy the monsters your opponent controls. Check for protection or responses before planning direct attacks.',
  ],
  Device: [
    5914,
    '🌀',
    'Normal Trap',
    null,
    null,
    'Return a targeted monster to its owner’s hand. An Extra Deck monster returns to its Extra Deck instead.',
  ],
  Forest: [
    15278,
    '🌲',
    'Rank 2',
    500,
    2000,
    'Use two Level 2 monsters. Detach one to find a Melffy card. When another face-up Melffy returns to hand, Forest can stop an opposing face-up monster from attacking and negate its effects.',
  ],
  Joyous: [
    15523,
    '🌈',
    'Rank 2',
    2000,
    500,
    'Use two or more Level 2 Beasts. Detach one so your Melffys can attack directly this turn.',
  ],
  Sandayu: [
    10782,
    '🦝',
    'Rank 2',
    1000,
    1000,
    'Use two Level 2 Beasts. Detach one to summon a Token with ATK equal to the highest current monster ATK on the field.',
  ],
  Merry: [
    17447,
    '🎄',
    '4',
    1500,
    1000,
    'Synchro. Use a Tuner and non-Tuner materials. When Special Summoned, Merry can target a face-up monster and return it to hand.',
  ],
  Mommy: [
    15279,
    '🧺',
    'Rank 2',
    1000,
    1000,
    'Two or more Level 2 Beasts. Attach another Beast from hand or field. Three materials give battle protection. Four also prevent your battle damage involving Mommy.',
  ],
  Godmommy: [
    22987,
    '👑',
    'Rank 2',
    0,
    2000,
    'Stack over Mommy, carrying her materials over. On summon you can find a Melffy Spell or Trap. Detach five to return all opposing cards to hand.',
  ],
}
export const keys = Object.keys(details)
const codes = [
  20003027, 98416533, 93018428, 97317530, 34800281, 57523313, 56401775, 68353324, 14878871, 73304257,
  97268402, 25687946, 76981308, 63644830, 37256135, 72537897, 14087893, 12580477, 94192409, 30439101,
  53054164, 39972129, 81019803, 76833149, 5833929,
]
export function collection(list) {
  const deck = { main: {}, extra: {}, side: {} },
    cards = {},
    names = {}
  for (const item of list) {
    const key = keys[codes.indexOf(item.id)]
    if (!key) throw Error('Unknown card ' + item.name)
    const [cid, icon, kind, atk, def, text] = details[key]
    const type = Number(kind) ? 'Level ' + kind : kind
    const family =
      key === 'Merry'
        ? 'Synchro'
        : kind.startsWith('Rank')
          ? 'Xyz'
          : item.section === 'Monsters'
            ? 'Monster'
            : item.section === 'Traps'
              ? 'Trap'
              : 'Spell'
    const end = ['Puppy', 'Wally', 'Catty', 'Fenny', 'Pony'].includes(key)
      ? ' During your End Phase it can Special Summon itself from hand. Each effect is once per turn.'
      : ''
    cards[key] = {
      ...item,
      job: item.job.replace(' Check your Blue-Eyes box.', ''),
      cid,
      icon,
      type,
      atk,
      def,
      family,
      text: text + end,
      key,
    }
    names[item.name] = key
    deck[item.section === 'Extra' ? 'extra' : 'main'][item.name] = item.n
  }
  cards.Guest = {
    name: 'Practice monster',
    icon: '🦔',
    type: 'Level 2',
    atk: 1000,
    def: 500,
    family: 'Monster',
    text: 'A pretend opponent with no effects. Use any spare card as a stand-in.',
  }
  cards.Ash = {
    name: 'Ash Blossom & Joyous Spring',
    icon: '🌸',
    type: 'Level 3',
    family: 'Monster',
    atk: 0,
    def: 1800,
    text: 'A response from your opponent’s hand. Here it stops a summon from the Deck.',
  }
  return { cards, deck, names }
}
