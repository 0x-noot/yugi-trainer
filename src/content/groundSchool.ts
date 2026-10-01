// Returner Ground School: what changed since ~2006, taught with Odion's own cards where possible.
// Each module: 2–5 short explainer blocks, 1–3 checks, optional table scenario (plain data).
import type { GroundSchoolModule } from './types';
import { cardText, digest, faq, guide, metaMap, psct, qa, research, rulebook } from './sources';

export const GROUND_SCHOOL: GroundSchoolModule[] = [
  // -------------------------------------------------------------------------------------------
  {
    id: 'gs-turn',
    order: 1,
    title: 'The modern turn',
    minutes: 2,
    summary: 'Same phases as 2006; the difference is how much happens inside them, and on whose turn.',
    keyTerms: ['Draw Phase', 'Standby Phase', 'Main Phase 1', 'Battle Phase', 'Main Phase 2', 'End Phase', 'priority'],
    blocks: [
      {
        heading: 'The phases did not change',
        body:
          'Draw Phase, Standby Phase, Main Phase 1, Battle Phase, Main Phase 2, End Phase. You still get one Normal Summon or Set per turn (a Tribute Summon counts as that one), and as many Special Summons as your cards allow.\n\nThe player going first does not draw on turn 1 and cannot conduct a Battle Phase on turn 1. Both players start with 5 cards.',
        sources: [
          rulebook('Turn Structure / Draw Phase', 'The player who goes first cannot draw during the Draw Phase of their first turn.'),
          rulebook('Battle Phase', 'The player who goes first cannot conduct their Battle Phase on their first turn.'),
          rulebook('Main Phase 1', 'you can only Normal Summon or Set a monster (including a Tribute Summon) once per turn.'),
        ],
      },
      {
        heading: 'Priority: the turn player acts first',
        body:
          'In every phase the turn player may act first. Ending a phase passes priority, so your opponent can say "before you leave that phase, I activate this".\n\nThat is how you flip a Trap at the end of their Main Phase or in their End Phase.',
        sources: [rulebook("Turn Player's Priority", 'The turn player always starts with Priority')],
      },
      {
        heading: 'Hand size',
        body: 'If you hold more than 6 cards at the end of your End Phase, discard down to 6. Trap decks rarely hit this, but Pot of Extravagance turns can.',
        sources: [rulebook('End Phase', 'If you have more than 6 cards in your hand at the end of this phase, select and discard cards')],
      },
      {
        heading: 'What really changed',
        body:
          'Turns are long. Modern decks search their Deck, Special Summon five to ten times, and build a board of monsters that can stop you on your turn.\n\nThe answer is to act on their turn: hand traps from your hand and Traps you Set. Odion lives there. You Set cards, pass, and punish each step they take.',
      },
    ],
    checks: [
      {
        id: 'gs-turn-q1',
        prompt: 'You win the coin toss and go first. Which is true on your first turn?',
        options: [
          { id: 'a', text: 'You draw a card and may attack.', correct: false, why: 'The player going first skips the draw and the Battle Phase on turn 1.' },
          { id: 'b', text: 'You do not draw and cannot conduct a Battle Phase.', correct: true, why: 'Both limits apply to the first player on turn 1 only.' },
          { id: 'c', text: 'You draw a card but cannot attack.', correct: false, why: 'No draw either: you start with your 5-card hand.' },
          { id: 'd', text: 'You do not draw but may attack if you Special Summoned.', correct: false, why: 'No Battle Phase at all on turn 1 for the first player.' },
        ],
        sources: [rulebook('Turn Structure')],
      },
      {
        id: 'gs-turn-q2',
        prompt: 'Your opponent says "go to Battle Phase". You want to activate a Set Trap during their Main Phase 1. What do you say?',
        options: [
          { id: 'a', text: 'Nothing: once they announced it, Main Phase 1 is over.', correct: false, why: 'Announcing the end of a phase passes priority; you may still respond before it ends.' },
          { id: 'b', text: '"Before you leave Main Phase 1, I activate this Trap."', correct: true, why: 'Ending a phase implies passing priority, so you get a window before the phase ends.' },
          { id: 'c', text: 'You must wait for the End Phase.', correct: false, why: 'Traps can be activated in any phase once you have priority.' },
        ],
        sources: [rulebook("Turn Player's Priority", 'your opponent can just say "Before the end of your phase, I activate this card"')],
      },
    ],
  },

  // -------------------------------------------------------------------------------------------
  {
    id: 'gs-extra-deck',
    order: 2,
    title: 'The Extra Deck: five ways to summon big',
    minutes: 4,
    summary: 'Fusion (recap), Synchro, Xyz, Pendulum and Link, and which ones Odion actually uses.',
    keyTerms: ['Extra Deck', 'Fusion', 'Synchro', 'Tuner', 'Xyz', 'Rank', 'detach', 'Pendulum', 'Link', 'Link Rating', 'Link Arrow'],
    blocks: [
      {
        heading: 'The Extra Deck',
        body:
          'Up to 15 cards, kept apart from your 40-card Main Deck: Fusion, Synchro, Xyz and Link Monsters. Ritual Monsters stay in the Main Deck.\n\nYour Odion Extra Deck is a toolbox. The card you will summon most is Divine Serpent Apophis.',
        cards: ['Divine Serpent Apophis'],
        sources: [rulebook('Things you need to Duel: Extra Deck', 'You can have up to 15 cards in the Extra Deck.')],
      },
      {
        heading: 'Fusion: you know this one',
        body:
          'Fusion Monsters list their materials. Old style: a Spell like Polymerization sends the materials and summons the Fusion. Modern Fusion Spells often use materials from the Deck or even from your opponent\'s field.\n\nSome Fusions also have their own summon procedure. Divine Serpent Apophis can be Special Summoned just by Tributing 2 "Apophis" monsters you control: no Spell needed.',
        cards: ['Polymerization', 'Divine Serpent Apophis', 'Super Polymerization'],
        sources: [
          cardText('Divine Serpent Apophis', 'Must be either Fusion Summoned, or Special Summoned by Tributing 2 "Apophis" monsters.'),
          cardText('Super Polymerization', 'using monsters from either field as Fusion Material'),
        ],
      },
      {
        heading: 'Synchro: add the Levels',
        body:
          'Send 1 face-up Tuner plus any face-up non-Tuners from your field to the GY; if their Levels add up exactly to the Synchro Monster\'s Level, summon it.\n\nOdion example: Angel Trumpeter (Level 4 Tuner) + a Level 4 Apophis the Serpent monster = Level 8 Ancient Fairy Life Dragon.',
        cards: ['Angel Trumpeter', 'Apophis the Serpent', 'Ancient Fairy Life Dragon'],
        sources: [rulebook('Synchro Monsters: How to Synchro Summon')],
      },
      {
        heading: 'Xyz: same Level, stack them',
        body:
          'Stack 2+ face-up monsters with the same Level; the Xyz Monster goes on top. It has a Rank, not a Level. The stacked cards are its materials; "detach" means send one to the GY, usually to pay for an effect.\n\nOdion example: two Level 4 monsters make Number 41: Bagooska the Terribly Tired Tapir; two Level 6 Apophis the Swamp Deity monsters make Evolzar Lars.',
        cards: ['Number 41: Bagooska the Terribly Tired Tapir', 'Evolzar Lars', 'Apophis the Swamp Deity'],
        sources: [rulebook('Xyz Monsters: How to Xyz Summon'), cardText('Evolzar Lars', '2 Level 6 monsters')],
      },
      {
        heading: 'Pendulum and Link',
        body:
          'Pendulum Monsters can be placed in your leftmost and rightmost Spell & Trap Zones as "scales"; once per turn you Pendulum Summon monsters whose Levels are between the scales. A Pendulum Monster that would go from the field to the GY goes face-up to the Extra Deck instead. You will mostly see them as utility cards in the Elfnote deck.\n\nLink Monsters have a Link Rating (the number of materials) and Link Arrows instead of Level and DEF. They are never in Defense Position. A Link Monster used as material can count as 1 material or as its Link Rating. Odion example: Link Spider from 1 Normal Monster (an Apophis monster counts).',
        cards: ['Link Spider', 'Vidolium the Unstable Power Patron of Unity'],
        sources: [rulebook('Pendulum Monster Cards'), rulebook('Link Monsters / More about Link Monsters'), cardText('Link Spider', '1 Normal Monster')],
      },
    ],
    checks: [
      {
        id: 'gs-extra-q1',
        prompt: 'You control Angel Trumpeter (Level 4 Tuner) and an Apophis the Serpent monster (Level 4). Which Synchro Monster can you make with exactly these two?',
        options: [
          { id: 'a', text: 'A Level 8 Synchro: Ancient Fairy Life Dragon.', correct: true, why: '4 + 4 = 8, with exactly one Tuner.' },
          { id: 'b', text: 'A Level 4 Synchro.', correct: false, why: 'Synchro Levels are the sum of all materials: 4 + 4.' },
          { id: 'c', text: 'None: a Trap monster cannot be Synchro Material.', correct: false, why: 'While it is a face-up monster on the field, it can be used as material like any other monster.' },
        ],
        sources: [rulebook('Synchro Monsters'), cardText('Ancient Fairy Life Dragon', '1 Tuner + 1+ non-Tuner monsters')],
      },
      {
        id: 'gs-extra-q2',
        prompt: 'Which of these monster types lives in the Main Deck, not the Extra Deck?',
        options: [
          { id: 'a', text: 'Ritual Monsters (e.g. Black Luster Soldier - Soldier of Light and Darkness).', correct: true, why: 'Ritual Monsters are Main Deck cards summoned with a Ritual Spell.' },
          { id: 'b', text: 'Fusion Monsters.', correct: false, why: 'Extra Deck.' },
          { id: 'c', text: 'Link Monsters.', correct: false, why: 'Extra Deck.' },
          { id: 'd', text: 'Xyz Monsters.', correct: false, why: 'Extra Deck.' },
        ],
        sources: [rulebook('Ritual Monsters')],
      },
      {
        id: 'gs-extra-q3',
        prompt: 'How do you summon Divine Serpent Apophis without a Fusion Spell?',
        options: [
          { id: 'a', text: 'Tribute 2 "Apophis" monsters you control.', correct: true, why: 'Its text allows a Special Summon "by Tributing 2 Apophis monsters". This is a summon procedure, not an activation.' },
          { id: 'b', text: 'Banish 2 Apophis Traps from your GY.', correct: false, why: 'That is not its procedure. It Tributes monsters from the field.' },
          { id: 'c', text: 'You cannot: it must be Fusion Summoned.', correct: false, why: '"Must be either Fusion Summoned, or Special Summoned by Tributing 2 Apophis monsters."' },
        ],
        sources: [cardText('Divine Serpent Apophis', 'Must be either Fusion Summoned, or Special Summoned by Tributing 2 "Apophis" monsters.')],
      },
    ],
    tableScenario: {
      id: 'gs-extra-table',
      title: 'Your first Synchro Summon',
      board: {
        turnPlayer: 'you',
        phase: 'main1',
        you: {
          lp: 8000,
          monsters: [
            { card: 'Angel Trumpeter', zone: 'M2', position: 'def', summonedBy: 'special', note: 'Special Summoned by Primite Lordly Lode on an earlier turn (no restriction this turn).' },
            { card: 'Apophis the Serpent', zone: 'M3', position: 'atk', trapMonster: true, summonedBy: 'special' },
          ],
          extra: ['Ancient Fairy Life Dragon', 'Number 41: Bagooska the Terribly Tired Tapir', 'Evolzar Lars'],
          deck: ['Solemn Warning'],
        },
        opp: { lp: 8000, handHidden: 5 },
        note: 'Tutorial table: the opponent does nothing.',
      },
      learnerTask: 'Synchro Summon a Level 8 monster using both of your monsters, then use its summon effect.',
      guidedSteps: [
        'Declare a Synchro Summon.',
        'Pick Angel Trumpeter (the Tuner) and Apophis the Serpent (Level 4). 4 + 4 = 8.',
        'Summon Ancient Fairy Life Dragon; its "If this card is Synchro Summoned" effect lets you draw 1.',
      ],
      expected: [
        { card: 'Ancient Fairy Life Dragon', action: 'Synchro Summon with Trumpeter + Serpent, draw 1', grade: 'optimal', why: 'Exactly one Tuner, Levels add to 8, and the draw is a free card.' },
        { card: 'Number 41: Bagooska the Terribly Tired Tapir', action: 'Xyz Summon with the two Level 4s', grade: 'reasonable', why: 'Also legal (two Level 4s), but the lesson is the Synchro.' },
        { card: 'Evolzar Lars', action: 'Xyz Summon', grade: 'illegal', why: 'Lars needs two Level 6 monsters.' },
      ],
      debrief:
        'Synchro = one Tuner + non-Tuners, Levels summed exactly. The Apophis monster went to the GY as a Trap card, ready for Divine Serpent Apophis to Set it again later.',
      sources: [cardText('Ancient Fairy Life Dragon', 'If this card is Synchro Summoned: You can draw 1 card')],
    },
  },

  // -------------------------------------------------------------------------------------------
  {
    id: 'gs-zones',
    order: 3,
    title: 'Where monsters go: Master Rule 2020',
    minutes: 2,
    summary: 'Main Monster Zones, the Extra Monster Zone, and which Extra Deck monsters need it.',
    keyTerms: ['Main Monster Zone', 'Extra Monster Zone (EMZ)', 'Master Rule 2020'],
    blocks: [
      {
        heading: 'Two kinds of Monster Zone',
        body:
          'You have 5 Main Monster Zones, and there are 2 Extra Monster Zones in the middle of the table. Normally each player can use only one Extra Monster Zone.\n\nA monster in an Extra Monster Zone is still a monster its controller controls: you cannot attack directly past it.',
        sources: [rulebook('More about Link Monsters', "If your opponent has a monster in the Extra Monster Zone, it's still a monster they control")],
      },
      {
        heading: 'The current rule',
        body:
          'Fusion, Synchro and Xyz Monsters can be summoned from the Extra Deck to any of your Main Monster Zones, or to your Extra Monster Zone.\n\nLink Monsters (and face-up Pendulum Monsters summoned from the Extra Deck) must go to your Extra Monster Zone or to a Main Monster Zone that a Link Arrow points to.\n\nSo Divine Serpent Apophis never needs the Extra Monster Zone. Link Spider does.',
        cards: ['Divine Serpent Apophis', 'Link Spider'],
        sources: [
          digest('Extra Deck (MR5)', 'except Fusion/Synchro/Xyz can go to any Main Monster Zone'),
          research('triage_b.md T3_B audit', 'Fusions, Synchros and Xyz can go to a Main Monster Zone under current rules'),
        ],
        example: 'Your older rulebook (v10) still shows Fusion/Synchro/Xyz going to the Extra Monster Zone. That changed in April 2020.',
      },
      {
        heading: 'Stealing and returning',
        body: 'If you take control of a monster in your opponent\'s Extra Monster Zone, it moves to your Main Monster Zone. When it goes back, it goes to their Main Monster Zone.',
        sources: [rulebook('More about Link Monsters', "If you take control of your opponent's monster in the Extra Monster Zone, it moves to your Main Monster Zone.")],
      },
      {
        heading: 'Why zones matter in this meta',
        body: 'Elfnote (M3) summons its monsters into its center Main Monster Zone and builds everything around that zone. Sky Striker (M4) keeps its Main Monster Zones empty on purpose, because most of its Spells need that.',
        sources: [metaMap('M3_map §1', 'built around the center Main Monster Zone (M3)'), metaMap('M4_map §1', 'Almost all Sky Striker Spells ... require "no monsters in your Main Monster Zone"')],
      },
    ],
    checks: [
      {
        id: 'gs-zones-q1',
        prompt: 'You control no Link Monsters and your Extra Monster Zone is empty. Where can Divine Serpent Apophis (a Fusion) go?',
        options: [
          { id: 'a', text: 'Any of your Main Monster Zones, or your Extra Monster Zone.', correct: true, why: 'Since Master Rule 2020, Fusion/Synchro/Xyz Monsters may use any Main Monster Zone.' },
          { id: 'b', text: 'Only the Extra Monster Zone.', correct: false, why: 'That is the pre-2020 rule for Fusion/Synchro/Xyz.' },
          { id: 'c', text: 'Only a zone a Link Arrow points to.', correct: false, why: 'That restriction applies to Link Monsters and Pendulums from the Extra Deck.' },
        ],
        sources: [digest('Extra Deck (MR5)')],
      },
      {
        id: 'gs-zones-q2',
        prompt: 'Which of these must be summoned to your Extra Monster Zone (or a zone a Link Arrow points to)?',
        options: [
          { id: 'a', text: 'I:P Masquerena (Link Monster).', correct: true, why: 'Link Monsters need the Extra Monster Zone or a linked Main Monster Zone.' },
          { id: 'b', text: 'Evolzar Lars (Xyz Monster).', correct: false, why: 'Xyz Monsters can use any Main Monster Zone.' },
          { id: 'c', text: 'Ancient Fairy Life Dragon (Synchro Monster).', correct: false, why: 'Synchro Monsters can use any Main Monster Zone.' },
        ],
        sources: [digest('Extra Deck (MR5)')],
      },
    ],
  },

  // -------------------------------------------------------------------------------------------
  {
    id: 'gs-hand-traps',
    order: 4,
    title: 'Hand traps',
    minutes: 4,
    summary: 'Cards you use from your hand on your opponent\'s turn, and exactly what each one can hit.',
    keyTerms: ['hand trap', 'Quick Effect', 'Ash Blossom', 'Droll & Lock Bird', 'Mulcharmy', 'Infinite Impermanence', 'Set vs add'],
    blocks: [
      {
        heading: 'Interaction from the hand',
        body:
          'A hand trap is a card you activate from your hand during your opponent\'s turn, usually a monster with a Quick Effect ("discard this card; negate…"). Some are Traps that say they can be activated from the hand.\n\nEvery meta deck runs at least 8 of them; Kewl Tune runs 18. You run Ash Blossom and Infinite Impermanence, and your Dominus Traps can also be used from the hand.',
        cards: ['Ash Blossom & Joyous Spring', 'Infinite Impermanence', 'Dominus Purge'],
        sources: [cardText('Infinite Impermanence', 'If you control no cards, you can activate this card from your hand.')],
      },
      {
        heading: 'Read the category, not the card',
        body:
          'Ash Blossom negates an effect that includes one of three actions: add a card from the Deck to the hand, Special Summon from the Deck, or send a card from the Deck to the GY.\n\nSetting a card from the Deck or placing it face-up is none of those. Your Treasures of the Kings Setting Apophis the Serpent cannot be Ashed; its search of The Man with the Mark can.',
        cards: ['Ash Blossom & Joyous Spring', 'Treasures of the Kings', 'Apophis the Serpent'],
        sources: [
          cardText('Ash Blossom & Joyous Spring', 'Add a card from the Deck to the hand. ● Special Summon from the Deck. ● Send a card from the Deck to the GY.'),
          metaMap('M1_map Line A step 2', 'This is a Set, not an add, so Ash and Droll cannot stop it.'),
          metaMap('M6_map Line 2 step 1', 'Not an add/SS/send — Ash, Droll and Dominus cannot touch it'),
        ],
      },
      {
        heading: 'The others you will meet',
        body:
          'Droll & Lock Bird: after a card is added from the Deck to your hand (outside the Draw Phase), no more adds from the Deck this turn. It never stops the first add, only later ones.\n\nEffect Veiler / Infinite Impermanence: negate a face-up monster\'s effects. Veiler only works in its user\'s opponent\'s Main Phase.\n\nMulcharmy Fuwalos / Purulia: the opponent draws whenever you Special Summon from Deck/Extra Deck (Fuwalos) or summon from the hand (Purulia), but only if they controlled no cards when they used it. Nibiru: after you summon 5+ times in a turn, it Tributes every face-up monster.',
        cards: ['Droll & Lock Bird', 'Effect Veiler', 'Mulcharmy Fuwalos', 'Mulcharmy Purulia', 'Nibiru, the Primal Being'],
        sources: [
          cardText('Droll & Lock Bird', 'If a card(s) is added from the Main Deck to your opponent\'s hand, except during the Draw Phase'),
          metaMap('M1_map verifier corrections', 'Droll cannot be chained to the add that enables it; it only stops later adds.'),
          cardText('Effect Veiler', "During your opponent's Main Phase (Quick Effect)"),
          cardText('Mulcharmy Fuwalos', 'If you control no cards (Quick Effect)'),
        ],
      },
      {
        heading: 'Killing the source is not negating',
        body:
          'Ghost Ogre & Snow Rabbit destroys a card when it activates an effect on the field. If the effect does not need its card to stay on the field (a search, a Deck summon), it still resolves: Ogre only removes the body.',
        cards: ['Ghost Ogre & Snow Rabbit'],
        sources: [metaMap('M3_map verifier corrections', 'destroying the source in response only removes the body; the effect still resolves.')],
      },
    ],
    checks: [
      {
        id: 'gs-ht-q1',
        prompt: 'Which of your plays can the opponent negate with Ash Blossom & Joyous Spring? (Pick all that apply.)',
        multi: true,
        options: [
          { id: 'a', text: 'Treasures of the Kings activating and Setting Apophis the Serpent from your Deck.', correct: false, why: 'Setting from the Deck is not one of Ash\'s three categories.' },
          { id: 'b', text: 'Treasures of the Kings adding The Man with the Mark from your Deck.', correct: true, why: 'An add from the Deck to the hand.' },
          { id: 'c', text: 'Apophis the Serpent Setting Apophis the Swamp Deity from your Deck.', correct: false, why: 'Another Set, not an add.' },
          { id: 'd', text: 'The Man with the Mark taking Verdict of Anubis from your Deck.', correct: true, why: 'Its effect can add from the Deck (or send from the Deck to the GY): both are Ash categories.' },
        ],
        sources: [cardText('Ash Blossom & Joyous Spring'), cardText('Treasures of the Kings'), cardText('The Man with the Mark')],
      },
      {
        id: 'gs-ht-q2',
        prompt: 'Your Treasures of the Kings adds The Man with the Mark. The opponent then uses Droll & Lock Bird. Can The Man with the Mark still add Verdict of Anubis to your hand this turn?',
        options: [
          { id: 'a', text: 'No: after Droll resolves, no cards can be added from either Main Deck to the hand this turn.', correct: true, why: 'Droll let your first add happen and locks every later add.' },
          { id: 'b', text: 'Yes: Droll only stops the card that was just added.', correct: false, why: 'Droll does not stop the add that enabled it; it stops everything after it.' },
        ],
        sources: [cardText('Droll & Lock Bird', 'for the rest of this turn, cards cannot be added from either player\'s Main Deck to the hand.')],
      },
      {
        id: 'gs-ht-q3',
        prompt: 'Elfnote Lucina activates its search on the field. The opponent\'s Ghost Ogre destroys Lucina in response. Does the search happen?',
        options: [
          { id: 'a', text: 'Yes: the search does not need Lucina on the field, so it still resolves.', correct: true, why: 'Destroying the source is not negation.' },
          { id: 'b', text: 'No: the card left the field, so its effect is cancelled.', correct: false, why: 'Only effects that need their card on the field (for example a Synchro using that monster) are stopped this way.' },
        ],
        sources: [metaMap('M3_map §5 choke 2 + verifier corrections', 'Ghost Ogre-type destroy does not stop the search')],
      },
    ],
    tableScenario: {
      id: 'gs-ht-table',
      title: 'Hand traps on their turn',
      board: {
        turn: 1,
        turnPlayer: 'opp',
        phase: 'main1',
        you: { lp: 8000, hand: ['Ash Blossom & Joyous Spring', 'Infinite Impermanence', 'Dominus Purge', 'Treasures of the Kings', 'Solemn Warning', 'Primite Lordly Lode'] },
        opp: {
          lp: 8000,
          handHidden: 4,
          monsters: [{ card: 'Elfnote Regina', zone: 'M3', position: 'atk', summonedBy: 'special', summonedThisTurn: true, note: 'Special Summoned itself from the hand to the center zone (its Quick Effect, sending a second Regina). Regina is Level 6: she cannot be Normal Summoned on an empty field.' }],
          gy: ['Elfnote Regina'],
          deck: ['Elfnote Tinia'],
        },
        note: 'You are going second and control no cards.',
      },
      trigger: {
        by: 'opp',
        card: 'Elfnote Regina',
        action: 'Regina\'s trigger: "If this card is Normal or Special Summoned to the center Main Monster Zone: You can Special Summon 1 Elfnote monster from your Deck".',
        tags: ['monsterEffectOnField', 'ssFromDeck'],
      },
      learnerTask: 'Stop the Deck summon with the right card.',
      expected: [
        { card: 'Ash Blossom & Joyous Spring', action: 'Discard Ash to negate the effect', grade: 'optimal', why: 'The effect Special Summons from the Deck: an Ash category.' },
        { card: 'Infinite Impermanence', action: 'Activate from hand targeting Regina', grade: 'optimal', why: 'You control no cards, so it can come from the hand. Regina is face-up at resolution, so its effect is negated.' },
        { card: 'Dominus Purge', action: 'Activate from hand', grade: 'illegal', why: 'Purge needs an effect that adds from the Deck to the hand. This is a Special Summon.' },
        { action: 'Let it resolve', grade: 'wrong', why: 'This Deck summon is Elfnote\'s biggest choke point (M3_map choke 1).' },
      ],
      debrief: 'Match the hand trap to the action category. Save Dominus Purge for their searches.',
      sources: [metaMap('M3_map §5 choke 1'), cardText('Elfnote Regina')],
    },
  },

  // -------------------------------------------------------------------------------------------
  {
    id: 'gs-opt',
    order: 5,
    title: 'Once per turn: soft, hard, and "activate 1"',
    minutes: 3,
    summary: 'Three different limits that look alike on the card.',
    keyTerms: ['soft once per turn', 'hard once per turn', 'activate 1 per turn'],
    blocks: [
      {
        heading: 'Soft: "Once per turn:"',
        body: 'Each copy can use the effect once per turn. Divine Serpent Apophis has two soft once-per-turn effects: its Set effect and its destroy effect.',
        cards: ['Divine Serpent Apophis'],
        sources: [digest('Effect types', 'Once per turn (soft): each copy can use it once per turn.'), cardText('Divine Serpent Apophis', 'Once per turn: You can target up to 3 "Apophis" Traps')],
      },
      {
        heading: 'Hard: "You can only use this effect of X once per turn"',
        body:
          'Once per turn for every copy with that name. Ash Blossom is the classic example: a second Ash cannot be used in the same turn.\n\n"Each effect" versions (Apophis the Serpent, Primite Lordly Lode, Primite Drillbeam) give every effect its own limit.',
        cards: ['Ash Blossom & Joyous Spring', 'Apophis the Serpent', 'Primite Drillbeam'],
        sources: [digest('Effect types', 'Hard OPT ... once per turn per name.'), cardText('Apophis the Serpent', 'You can only use each effect of "Apophis the Serpent" once per turn.')],
      },
      {
        heading: 'Card limit: "You can only activate 1 X per turn"',
        body:
          'Limits activations of the card itself. Your Dominus Traps, Songs of the Dominators, Verdict of Anubis and Treasures of the Kings all have it.\n\nDifferent names are different cards: Dominus Purge and Dominus Impulse can both be used in the same turn.',
        cards: ['Dominus Purge', 'Dominus Impulse', 'Treasures of the Kings'],
        sources: [cardText('Dominus Purge', 'You can only activate 1 "Dominus Purge" per turn.'), cardText('Treasures of the Kings', 'You can only activate 1 "Treasures of the Kings" per turn.')],
      },
      {
        heading: 'Negated still counts',
        body: 'If an effect activates and is negated (for example by Ash Blossom), its once-per-turn is still used. A second try with the same effect waits until next turn.',
        sources: [
          digest('Chains and speed', 'Negating an effect means it activated (counts for "once per turn") but does nothing.'),
          metaMap('M7_map §5 choke 1', 'After Aluber is Ashed its hard OPT is spent'),
        ],
      },
    ],
    checks: [
      {
        id: 'gs-opt-q1',
        prompt: 'You activated Dominus Purge this turn. Can you activate Dominus Impulse this turn too?',
        options: [
          { id: 'a', text: 'Yes: the limit is per name, and they have different names.', correct: true, why: '"You can only activate 1 Dominus Purge per turn" says nothing about Impulse.' },
          { id: 'b', text: 'No: only one Dominus card per turn.', correct: false, why: 'Each Dominus card limits only its own name.' },
        ],
        sources: [cardText('Dominus Impulse', 'You can only activate 1 "Dominus Impulse" per turn.')],
      },
      {
        id: 'gs-opt-q2',
        prompt: 'The opponent\'s Ash Blossom negated your Treasures of the Kings search. Can you search with Treasures again this turn?',
        options: [
          { id: 'a', text: 'No: that Treasures used its once-per-turn search (negated still counts), and you cannot activate a second Treasures this turn.', correct: true, why: 'Both limits block you.' },
          { id: 'b', text: 'Yes: a negated effect does not count.', correct: false, why: 'A negated effect was still activated and used its once-per-turn.' },
          { id: 'c', text: 'Yes, by activating a second Treasures of the Kings from your hand.', correct: false, why: '"You can only activate 1 Treasures of the Kings per turn."' },
        ],
        sources: [digest('Chains and speed'), cardText('Treasures of the Kings')],
      },
    ],
  },

  // -------------------------------------------------------------------------------------------
  {
    id: 'gs-psct-1',
    order: 6,
    title: 'Reading card text (1): colon, semicolon, target',
    minutes: 3,
    summary: 'Where the condition, the cost and the effect sit in a sentence.',
    keyTerms: ['colon', 'semicolon', 'cost', 'target', 'Quick Effect'],
    blocks: [
      {
        heading: 'The three parts of an effect',
        body:
          'Before the colon (:) = the condition or timing to activate.\nBefore the semicolon (;) = what you do when you activate (costs, choosing targets).\nAfter the semicolon = what happens when it resolves.\n\nSolemn Warning: "When a monster(s) would be Summoned…: Pay 2000 LP; negate the Summon…". The condition, then the 2000 LP cost, then the effect.',
        cards: ['Solemn Warning'],
        sources: [rulebook('Glossary: Colon (:) and Semi-colon (;)', 'Text before a semi-colon is what you do when the effect is activated.')],
      },
      {
        heading: '"Target"',
        body:
          'If the text says "target", you choose the card when you activate, and you cannot activate without a legal target. Infinite Impermanence needs a face-up monster your opponent controls.\n\nTargeting matters because some monsters "cannot be targeted", and some are "unaffected unless they target this card". Primite Drillbeam and Divine Serpent Apophis target. Verdict of Anubis\'s board wipe does not.',
        cards: ['Infinite Impermanence', 'Primite Drillbeam', 'Divine Serpent Apophis', 'Verdict of Anubis'],
        sources: [digest('Effect types', '"target" appears explicitly in text.'), cardText('Primite Drillbeam', 'then target 1 face-up card on the field')],
      },
      {
        heading: '"(Quick Effect)"',
        body: 'A monster effect marked (Quick Effect) is Spell Speed 2: it can be used on either player\'s turn and in response to other effects. Normal monster effects are Spell Speed 1.',
        sources: [rulebook('Effect Monsters: Quick Effect', 'These types of effects have a Spell Speed of 2')],
      },
    ],
    checks: [
      {
        id: 'gs-psct1-q1',
        prompt: 'In Solemn Warning ("…: Pay 2000 LP; negate the Summon or activation, and if you do, destroy it."), which part is the cost?',
        options: [
          { id: 'a', text: 'Pay 2000 LP.', correct: true, why: 'It sits before the semicolon: you pay it when you activate.' },
          { id: 'b', text: 'Destroy it.', correct: false, why: 'That is part of the effect after the semicolon.' },
          { id: 'c', text: 'Warning has no cost.', correct: false, why: 'The LP payment is a cost.' },
        ],
        sources: [rulebook('Glossary: Colon and Semi-colon'), cardText('Solemn Warning')],
      },
      {
        id: 'gs-psct1-q2',
        prompt: 'Which of these Odion effects target? (Pick all that apply.)',
        multi: true,
        options: [
          { id: 'a', text: 'Primite Drillbeam\'s negate-and-banish.', correct: true, why: '"then target 1 face-up card on the field".' },
          { id: 'b', text: 'Divine Serpent Apophis\'s destroy.', correct: true, why: '"You can target 1 card your opponent controls; destroy it."' },
          { id: 'c', text: 'Verdict of Anubis\'s board wipe.', correct: false, why: '"destroy as many monsters your opponent controls as possible": no target.' },
          { id: 'd', text: 'Apophis the Swamp Deity\'s negate.', correct: false, why: '"negate the effects of face-up cards your opponent controls, up to the number…": no target.' },
        ],
        sources: [cardText('Primite Drillbeam'), cardText('Divine Serpent Apophis'), cardText('Verdict of Anubis'), cardText('Apophis the Swamp Deity')],
      },
    ],
  },

  // -------------------------------------------------------------------------------------------
  {
    id: 'gs-psct-2',
    order: 7,
    title: 'Reading card text (2): "and if you do", "then", "also"',
    minutes: 3,
    summary: 'Small words that decide whether the second half of an effect happens.',
    keyTerms: ['and if you do', 'then', 'also', 'cannot be responded to'],
    blocks: [
      {
        heading: '"and if you do"',
        body:
          'The second part happens only if the first part actually happened, at the same time.\n\nSky Striker Mobilize - Linkage!: "send 1 other card you control to the GY, and if you do, Special Summon…". If that card is banished instead of sent (your Retaliating "C" does this), there is no summon.',
        cards: ['Sky Striker Mobilize - Linkage!', 'Retaliating "C"'],
        sources: [
          psct('"A, and if you do, B": B only if A was done; A and B are simultaneous.'),
          metaMap('M4_map verifier corrections', 'Linkage\'s in-resolution "send, and if you do" still fails.'),
        ],
      },
      {
        heading: '"then"',
        body:
          'The second part happens after the first, and only if the first happened.\n\nDominus Purge: "Negate that effect, then if you have a Trap in your GY, destroy that card." The destroy needs the negation first, and a Trap already in your GY. Purge itself is still on the field while it resolves, so it does not count.',
        cards: ['Dominus Purge'],
        sources: [psct('"A, then B": B happens after A, only if A was done.'), cardText('Dominus Purge', 'Negate that effect, then if you have a Trap in your GY, destroy that card.')],
      },
      {
        heading: '"also"',
        body:
          'The two parts are independent: the second applies even if the first could not be done.\n\nPrimite Lordly Lode: "Special Summon 1 declared Normal Monster…, also you cannot activate the effects of Special Summoned monsters on the field this turn." The restriction hits YOU, and every Special Summoned monster you control this turn, not only the one it summoned.',
        cards: ['Primite Lordly Lode'],
        sources: [psct('"A, also B": A and B are independent.'), cardText('Primite Lordly Lode', 'also you cannot activate the effects of Special Summoned monsters on the field this turn')],
      },
      {
        heading: '"Cannot be responded to"',
        body: 'Some cards forbid any response. Super Polymerization: "Neither player can activate cards or effects in response to this card\'s activation." Not even your Counter Traps.',
        cards: ['Super Polymerization'],
        sources: [cardText('Super Polymerization', "Neither player can activate cards or effects in response to this card's activation.")],
      },
    ],
    checks: [
      {
        id: 'gs-psct2-q1',
        prompt: 'Your Dominus Purge negates the search of Ragged Records of Rites. You have no Trap in your GY. What happens?',
        options: [
          { id: 'a', text: 'The search is negated. Nothing is destroyed.', correct: true, why: 'The "then" part needs a Trap already in your GY. Purge is still on the field while it resolves.' },
          { id: 'b', text: 'The search is negated and Ragged Records is destroyed.', correct: false, why: 'Only if a Trap was already in your GY.' },
          { id: 'c', text: 'Purge cannot be activated without a Trap in your GY.', correct: false, why: 'The Trap-in-GY check is only for the extra destroy.' },
        ],
        sources: [cardText('Dominus Purge')],
      },
      {
        id: 'gs-psct2-q2',
        prompt: 'The opponent activates Super Polymerization. You control a Set Verdict of Anubis with all its conditions met. Can you negate it?',
        options: [
          { id: 'a', text: 'No: nobody can activate anything in response to Super Polymerization.', correct: true, why: 'Its text forbids every response, Counter Traps included.' },
          { id: 'b', text: 'Yes: Counter Traps are Spell Speed 3.', correct: false, why: 'Speed does not matter when a card says it cannot be responded to.' },
        ],
        sources: [cardText('Super Polymerization')],
      },
      {
        id: 'gs-psct2-q3',
        prompt: 'You used Primite Lordly Lode to Special Summon Angel Trumpeter. Later this turn you Synchro Summon Ancient Fairy Life Dragon. Can you activate its "draw 1" effect?',
        options: [
          { id: 'a', text: 'No: Lode stops you activating effects of any Special Summoned monster on the field this turn.', correct: true, why: 'Ancient Fairy Life Dragon is Special Summoned (Synchro) and on the field.' },
          { id: 'b', text: 'Yes: the restriction only applies to Angel Trumpeter.', correct: false, why: 'The text covers "Special Summoned monsters", not just the one Lode summoned.' },
        ],
        sources: [cardText('Primite Lordly Lode')],
      },
    ],
  },

  // -------------------------------------------------------------------------------------------
  {
    id: 'gs-chains',
    order: 8,
    title: 'Chains and Spell Speed',
    minutes: 4,
    summary: 'Who can respond to what, and in which order things resolve.',
    keyTerms: ['chain', 'Chain Link', 'Spell Speed 1/2/3', 'Counter Trap', 'last in, first out'],
    blocks: [
      {
        heading: 'Last in, first out',
        body:
          'When a card or effect is activated, the other player may respond, then the first player, and so on. Each activation is a Chain Link. The chain resolves backwards: the last link first.',
        sources: [rulebook('Chains and Spell Speed: What is a Chain?', 'you resolve the outcome in reverse order')],
      },
      {
        heading: 'Spell Speed',
        body:
          'Speed 1: Normal, Continuous, Field, Equip and Ritual Spells; Ignition and Trigger monster effects. They start chains; they cannot respond.\nSpeed 2: Normal and Continuous Traps, Quick-Play Spells, Quick Effects.\nSpeed 3: Counter Traps.\n\nYou can only respond with Speed 2 or higher, and never with a lower speed than the link you respond to.',
        sources: [rulebook('Spell Speed', 'You can only respond with an effect if it is Spell Speed 2 or higher, and has an equal or greater Spell Speed than the effect on the Chain Link before it.')],
      },
      {
        heading: 'Your Counter Traps',
        body:
          'Solemn Warning and Verdict of Anubis are Counter Traps. Only another Counter Trap can respond to them: no Ash Blossom, no Quick Effect negate, no Infinite Impermanence.',
        cards: ['Solemn Warning', 'Verdict of Anubis'],
        sources: [rulebook('Spell Speed 3', 'Only another Spell Speed 3 card may be used to respond to these cards.')],
      },
      {
        heading: 'Things you cannot chain to',
        body:
          'Summoning, Tributing, changing battle position and paying costs are not activations, so nobody can chain to them. Summons have their own window (next module).\n\nTrigger effects (Speed 1) cannot be chained in: if their condition happens in the middle of a chain, they wait and activate after that chain has finished. Divine Serpent Apophis\'s "if a Trap Card is activated" works this way.',
        cards: ['Divine Serpent Apophis'],
        sources: [
          rulebook('Actions which cannot be Chained to', 'Summoning a monster, Tributing, changing a monster\'s battle position and paying costs are not effect activations'),
          rulebook('Spell Speed 1', 'These cards cannot be activated in response to any other effects.'),
        ],
      },
    ],
    checks: [
      {
        id: 'gs-chains-q1',
        prompt: 'The opponent activates Ragged Records of Rites (Chain Link 1). You chain Dominus Purge (Chain Link 2). Which resolves first?',
        options: [
          { id: 'a', text: 'Dominus Purge.', correct: true, why: 'Last in, first out. Purge negates the search before Ragged resolves.' },
          { id: 'b', text: 'Ragged Records.', correct: false, why: 'Chain Link 1 resolves last.' },
        ],
        sources: [rulebook('How a Chain Works')],
      },
      {
        id: 'gs-chains-q2',
        prompt: 'You activate Apophis the Serpent. The opponent chains Solemn Judgment (Counter Trap). Which of your cards can you chain to Solemn Judgment?',
        options: [
          { id: 'a', text: 'Verdict of Anubis (Counter Trap), if its conditions are met.', correct: true, why: 'Speed 3 can answer Speed 3, and Solemn Judgment is a Trap Card your opponent activated.' },
          { id: 'b', text: 'Dominus Impulse (Normal Trap).', correct: false, why: 'Speed 2 cannot respond to a Counter Trap.' },
          { id: 'c', text: 'Ash Blossom & Joyous Spring.', correct: false, why: 'Speed 2, and Solemn Judgment has no Ash category anyway.' },
        ],
        sources: [rulebook('Spell Speed 3'), cardText('Verdict of Anubis', 'When your opponent activates a Spell/Trap Card')],
      },
      {
        id: 'gs-chains-q3',
        prompt: 'The opponent wants to use Ash Blossom on your Solemn Warning. Can they?',
        options: [
          { id: 'a', text: 'No: Solemn Warning is a Counter Trap; only Counter Traps can respond to it.', correct: true, why: 'Spell Speed 3.' },
          { id: 'b', text: 'Yes, because Ash is a Quick Effect.', correct: false, why: 'Quick Effects are Speed 2.' },
        ],
        sources: [rulebook('Spell Speed 3')],
      },
    ],
    tableScenario: {
      id: 'gs-chains-table',
      title: 'Answer the Ritual Spell',
      board: {
        turn: 2,
        turnPlayer: 'opp',
        phase: 'main1',
        you: {
          lp: 8000,
          fieldSpell: { card: 'Treasures of the Kings', faceUp: true, note: 'Named "Temple of the Kings" in the Field Zone.' },
          spellTraps: [
            { card: 'Apophis the Serpent', zone: 'S1', faceUp: false },
            { card: 'Solemn Warning', zone: 'S2', faceUp: false },
            { card: 'Dominus Impulse', zone: 'S3', faceUp: false },
            { card: 'Verdict of Anubis', zone: 'S4', faceUp: false },
          ],
          monsters: [{ card: 'The Man with the Mark', zone: 'M3', position: 'def', summonedBy: 'normal' }],
        },
        opp: {
          lp: 8000,
          handHidden: 3,
          monsters: [
            { card: 'Diabellstar the Black Witch', zone: 'M2', position: 'atk', summonedBy: 'special' },
            { card: 'Azamina Ilia Silvia', zone: 'M4', position: 'atk', summonedBy: 'fusion' },
          ],
          hand: ['Light and Darkness Ritual', 'Black Luster Soldier - Soldier of Light and Darkness'],
        },
        note: 'All your Traps were Set on your previous turn.',
      },
      trigger: {
        by: 'opp',
        card: 'Light and Darkness Ritual',
        action: 'activates Light and Darkness Ritual to Ritual Summon Black Luster Soldier - Soldier of Light and Darkness.',
        tags: ['spellActivation', 'ritualSpell', 'ritualSummon'],
      },
      learnerTask: 'Pick the best response and resolve the chain.',
      expected: [
        {
          card: 'Verdict of Anubis',
          action: 'Chain Verdict: negate LaDR, destroy it, then destroy both their monsters and burn half their original ATK',
          grade: 'optimal',
          why: 'They activated a Spell Card, you control 4 other Spells/Traps and Temple. Ilia Silvia cannot respond to a Counter Trap. Burn = (2500 + 1900) / 2 = 2200.',
        },
        { card: 'Solemn Warning', action: 'Pay 2000 LP to negate the Ritual Spell', grade: 'reasonable', why: 'It works (the Spell includes a Special Summon) but costs 2000 LP and wipes nothing.' },
        { card: 'Dominus Impulse', action: 'Negate the Ritual Spell\'s effect', grade: 'reasonable', why: 'It works, but Verdict does far more.' },
        { action: 'Let it resolve', grade: 'wrong', why: 'BLS arrives and banishes one of your cards on summon.' },
      ],
      debrief:
        'Counter Traps cannot be answered by Quick Effects like Ilia Silvia\'s negate. Verdict turned their Ritual Spell into a 2200-damage board wipe.',
      sources: [cardText('Verdict of Anubis'), cardText('Azamina Ilia Silvia', 'When your opponent activates a card or effect (Quick Effect)')],
    },
  },

  // -------------------------------------------------------------------------------------------
  {
    id: 'gs-summons',
    order: 9,
    title: 'Summons: when you can (and cannot) stop them',
    minutes: 3,
    summary: 'Inherent summons vs effects that summon, and why Solemn Warning and Dominus Impulse are different tools.',
    keyTerms: ['inherent summon', 'summon negation', 'effect that Special Summons'],
    blocks: [
      {
        heading: 'Summons are not activations',
        body:
          'A Normal Summon, a Link/Synchro/Xyz Summon by procedure, or "you can Special Summon this card (from your hand) by…" uses no chain. Nothing can be chained to it.\n\nOnly summon negation stops it, at the moment the monster "would be Summoned": Solemn Warning, Solemn Judgment.',
        cards: ['Solemn Warning', 'Solemn Judgment', 'Black Chaos'],
        sources: [
          digest('Summoning windows', 'Normal/Special Summon is not a chain link.'),
          digest('Summoning windows', 'Special Summons by "inherent procedure" ... do not use the chain.'),
        ],
      },
      {
        heading: 'Effects that summon are activations',
        body:
          'Kewl Tune Cue\'s trigger, a Ritual Spell, Sky Striker Ace - Raye\'s Quick Effect: these are activations that include a Special Summon. Dominus Impulse negates the effect; Solemn Warning negates the activation.\n\nDominus Impulse cannot touch an inherent summon (there is nothing to negate). Solemn Warning covers both, for 2000 LP.',
        cards: ['Dominus Impulse', 'Solemn Warning', 'Kewl Tune Cue'],
        sources: [cardText('Dominus Impulse', 'When a card or effect is activated that includes an effect that Special Summons a monster(s)'), cardText('Solemn Warning')],
      },
      {
        heading: 'Summons inside a resolution',
        body:
          'A Ritual Summon happens while the Ritual Spell resolves. You cannot negate that summon: negate the Spell when it is activated instead.\n\nThe same idea: a Tribute Summon performed by an effect resolving at Chain Link 2 or later cannot be summon-negated.',
        sources: [
          metaMap('M5_map §5 choke 4', 'Ritual Summons happen inside the Spell\'s resolution — summon-negation does NOT work, you must negate the Spell'),
          qa('16986', 'triage_b.md', 'Summon negation can\'t be used on a Tribute Summon caused by an effect resolving at Chain Link 2 or later'),
        ],
      },
    ],
    checks: [
      {
        id: 'gs-summons-q1',
        prompt: 'The opponent Special Summons Black Chaos from their hand by shuffling Black Luster Soldier from their hand into the Deck (its own procedure). Which of your cards can stop it?',
        options: [
          { id: 'a', text: 'Solemn Warning.', correct: true, why: 'Summon negation works on inherent summons "when a monster would be Summoned".' },
          { id: 'b', text: 'Dominus Impulse.', correct: false, why: 'There is no activation to negate.' },
          { id: 'c', text: 'Ash Blossom & Joyous Spring.', correct: false, why: 'Not an activation, and not from the Deck.' },
        ],
        sources: [cardText('Black Chaos', 'Must be Special Summoned (from your hand) by shuffling 1 Spellcaster or Warrior Ritual Monster from your hand or GY into the Deck.'), metaMap('M1_map §5 choke 7', 'Summon negation only')],
      },
      {
        id: 'gs-summons-q2',
        prompt: 'Light and Darkness Ritual has resolved and Black Luster Soldier is on the field. Can Solemn Warning negate that Ritual Summon now?',
        options: [
          { id: 'a', text: 'No: the summon happened during the Spell\'s resolution. You had to negate the Spell.', correct: true, why: 'Summon negation only works as a monster "would be Summoned" outside a resolving effect.' },
          { id: 'b', text: 'Yes, as long as BLS has not attacked yet.', correct: false, why: 'The summon is already complete.' },
        ],
        sources: [metaMap('M5_map §5 choke 4')],
      },
    ],
    tableScenario: {
      id: 'gs-summons-table',
      title: 'Stop the inherent summon',
      board: {
        turn: 2,
        turnPlayer: 'opp',
        phase: 'main1',
        you: {
          lp: 8000,
          fieldSpell: { card: 'Treasures of the Kings', faceUp: true },
          spellTraps: [
            { card: 'Solemn Warning', zone: 'S1', faceUp: false },
            { card: 'Dominus Impulse', zone: 'S2', faceUp: false },
          ],
          hand: ['Ash Blossom & Joyous Spring'],
        },
        opp: {
          lp: 8000,
          handHidden: 3,
          hand: ['Black Chaos', 'Black Luster Soldier - Soldier of Light and Darkness'],
          monsters: [{ card: 'Magician of Dark Chaos - Black Chaos', zone: 'M3', position: 'atk', summonedBy: 'ritual' }],
          gy: ['Light and Darkness Ritual'],
        },
      },
      trigger: {
        by: 'opp',
        card: 'Black Chaos',
        action: 'Special Summons Black Chaos from the hand by shuffling Black Luster Soldier from the hand into the Deck (M1_map Line C step 5).',
        tags: ['inherentSummon', 'ssFromHand'],
      },
      learnerTask: 'Stop Black Chaos before it lands.',
      expected: [
        { card: 'Solemn Warning', action: 'Pay 2000 LP; negate the Summon and destroy Black Chaos', grade: 'optimal', why: 'Black Chaos would be unaffected by your activated effects once it lands (LaDR is in their GY), so this is the moment.' },
        { card: 'Dominus Impulse', action: 'Activate', grade: 'illegal', why: 'Nothing was activated.' },
        { action: 'Let it resolve', grade: 'wrong', why: 'Black Chaos then banishes 2 of your cards on their Main Phase, and your effects cannot touch it.' },
      ],
      debrief: 'Warning is your only answer to inherent summons. Save it for those; use Impulse on effects that summon.',
      sources: [metaMap('M1_map Line C step 5', 'Only summon negation can stop this step.'), cardText('Black Chaos', 'While you have a Ritual Spell in your GY, this card is unaffected by your opponent\'s activated effects.')],
    },
  },

  // -------------------------------------------------------------------------------------------
  {
    id: 'gs-costs',
    order: 10,
    title: 'Costs vs effects',
    minutes: 3,
    summary: 'What is paid up front, never refunded, and why that matters for protection.',
    keyTerms: ['cost', 'Tribute', 'destroyed', 'refund'],
    blocks: [
      {
        heading: 'Costs are paid up front and never refunded',
        body:
          'Costs are paid before the activation is even declared. If the activation is negated, you do not get them back.\n\nYour Solemn Warning\'s 2000 LP is gone even if Warning gets negated. Their Skull Archfiend of Chaos sends Light and Darkness Ritual from the Deck as a cost: if you Ash the search, LaDR is still in their GY.',
        cards: ['Solemn Warning', 'Skull Archfiend of Chaos'],
        sources: [
          rulebook('Glossary: Pay a Cost', 'Even if the activation of the card is negated, you cannot get a refund of the cost that you have paid.'),
          metaMap('M1_map §5 choke 3', 'LaDR is still sent, because that is a cost.'),
        ],
      },
      {
        heading: 'A cost can dodge your answer',
        body:
          'Aiwass, Divine Spirit of the Law banishes itself as the cost of its search, and Sky Striker Ace - Raye Tributes itself to summon. By the time you can respond, the monster is gone: Infinite Impermanence has nothing to target. Hit the effect instead (Ash, Dominus).',
        cards: ['Aiwass, Divine Spirit of the Law', 'Sky Striker Ace - Raye', 'Infinite Impermanence'],
        sources: [
          metaMap('M8_map §5 CP2', 'On-field monster negation (Imperm/Veiler) does NOT work because the cost removes Aiwass before a response window.'),
          metaMap('M4_map §5 choke 3', 'targeted on-field negates (Impermanence/Veiler) and Ghost Ogre do nothing — Raye is tributed as cost'),
        ],
      },
      {
        heading: 'Tributed is not destroyed',
        body:
          'A card sent to the GY as a cost or Tributed is not "destroyed". The Man with the Mark protects your Apophis monsters from destruction only; a Tribute (Lava Golem, Nibiru) still takes them.\n\nThe same for your own summon procedure: Divine Serpent Apophis\'s 2 Tributes are part of summoning it.',
        cards: ['The Man with the Mark', 'Lava Golem', 'Divine Serpent Apophis'],
        sources: [
          rulebook('Glossary: Destroy', 'that is sent to the Graveyard as a cost or Tribute, is NOT considered "destroyed."'),
          digest('Effect types', '"cannot be destroyed" does not stop banish/bounce/send/tribute.'),
        ],
      },
    ],
    checks: [
      {
        id: 'gs-costs-q1',
        prompt: 'You activate Solemn Warning and the opponent negates it with Solemn Judgment. What happens to your 2000 LP?',
        options: [
          { id: 'a', text: 'It stays paid: costs are never refunded.', correct: true, why: 'Paid on activation.' },
          { id: 'b', text: 'You get it back because Warning was negated.', correct: false, why: 'No refunds on costs.' },
        ],
        sources: [rulebook('Glossary: Pay a Cost')],
      },
      {
        id: 'gs-costs-q2',
        prompt: 'You control The Man with the Mark, an Apophis the Serpent monster and Temple (Treasures of the Kings). The opponent Special Summons Lava Golem to your field by Tributing your Man and your Serpent. Does the Man\'s protection stop it?',
        options: [
          { id: 'a', text: 'No: Tributing is not destruction.', correct: true, why: 'The Man says "cannot be destroyed by battle or card effects". Tributes ignore that.' },
          { id: 'b', text: 'Yes: the Man protects your Apophis monsters from all card effects.', correct: false, why: 'Only from destruction.' },
        ],
        sources: [cardText('Lava Golem', 'by Tributing 2 monsters they control'), cardText('The Man with the Mark', 'cannot be destroyed by battle or card effects'), rulebook('Glossary: Tribute')],
      },
    ],
  },

  // -------------------------------------------------------------------------------------------
  {
    id: 'gs-timing',
    order: 11,
    title: '"When … you can" vs "If … you can": missing the timing',
    minutes: 3,
    summary: 'Why some optional triggers fail, and why yours do not.',
    keyTerms: ['trigger effect', 'missing the timing', 'SEGOC'],
    blocks: [
      {
        heading: 'The rule',
        body:
          'An optional trigger written "When … : You can …" must activate right after its event, with nothing else happening in between. If its event happened in the middle of a chain, or other things resolved after it, it "misses the timing" and cannot be used.\n\n"If … : You can …" never misses the timing. Mandatory triggers never miss either.',
        sources: [digest('Chains and speed', '"When…you can" optional triggers can miss the timing if they were not the last thing to happen; "If…you can" does not miss timing.')],
      },
      {
        heading: 'Example from the meta',
        body:
          'Chaos Hunter: "When your opponent Special Summons a monster…: You can discard 1 card; Special Summon this card". It only works right after a summon with nothing else following. A summon at Chain Link 2 or later, or with more resolution after it, misses.',
        cards: ['Chaos Hunter'],
        sources: [faq('9454', 'triage_b.md R17', 'Only right after an opponent\'s successful Special Summon with nothing else following.')],
      },
      {
        heading: 'Your cards are safe',
        body:
          'The Man with the Mark: "If this card is Normal or Special Summoned: You can…". Divine Serpent Apophis: "if a Trap Card is activated…: You can…". Both use "If", so they never miss.\n\nSeveral triggers at once form one chain (turn player\'s mandatory, opponent\'s mandatory, turn player\'s optional, opponent\'s optional).',
        cards: ['The Man with the Mark', 'Divine Serpent Apophis'],
        sources: [rulebook('When multiple cards are activated simultaneously'), cardText('The Man with the Mark', 'If this card is Normal or Special Summoned: You can')],
      },
      {
        heading: 'Response windows are different',
        body:
          'Your Traps that say "When your opponent activates…" (Verdict of Anubis, the Dominus cards) are not triggers: you chain them directly to that activation. Once that chain has resolved, the moment is gone.',
        cards: ['Verdict of Anubis', 'Dominus Impulse'],
      },
    ],
    checks: [
      {
        id: 'gs-timing-q1',
        prompt: 'Which effect can miss the timing?',
        options: [
          { id: 'a', text: 'Chaos Hunter: "When your opponent Special Summons a monster…: You can…"', correct: true, why: 'Optional "When" trigger.' },
          { id: 'b', text: 'The Man with the Mark: "If this card is Normal or Special Summoned: You can…"', correct: false, why: '"If" never misses the timing.' },
          { id: 'c', text: 'Divine Serpent Apophis: "if a Trap Card is activated…: You can…"', correct: false, why: '"If" never misses the timing.' },
        ],
        sources: [digest('Chains and speed')],
      },
      {
        id: 'gs-timing-q2',
        prompt: 'The opponent activated a search; you did nothing and it resolved. Can you now activate Dominus Purge to negate that search?',
        options: [
          { id: 'a', text: 'No: Purge must be chained to the activation it negates.', correct: true, why: '"When a card or effect is activated…": the window was that chain.' },
          { id: 'b', text: 'Yes, any time later that turn.', correct: false, why: 'The activation is over; there is nothing left to negate.' },
        ],
        sources: [cardText('Dominus Purge', 'When a card or effect is activated that includes an effect that adds a card(s) from the Deck to the hand')],
      },
    ],
  },

  // -------------------------------------------------------------------------------------------
  {
    id: 'gs-negation',
    order: 12,
    title: 'Three kinds of negation',
    minutes: 4,
    summary: 'Negate the activation, negate the effect, negate a monster: which card does which, and what each can reach.',
    keyTerms: ['negate the activation', 'negate the effect', 'negate a monster\'s effects', 'continuous effect'],
    blocks: [
      {
        heading: 'Negate the activation',
        body:
          'Solemn Warning, Verdict of Anubis, Solemn Judgment: the card or effect is treated as never activated. Its cost is still paid.',
        cards: ['Solemn Warning', 'Verdict of Anubis', 'Solemn Judgment'],
        sources: [digest('Chains and speed', 'Negating an activation means the card/effect never activated')],
      },
      {
        heading: 'Negate the effect',
        body:
          'Dominus Purge, Dominus Impulse, Songs of the Dominators, Ash Blossom: the card or effect was activated (its once-per-turn is used) but does nothing.\n\nThis difference matters against Magical Meltdown (M8): it makes their Fusion activations impossible to negate, but Dominus still negates the effect.',
        cards: ['Dominus Purge', 'Dominus Impulse', 'Songs of the Dominators', 'Magical Meltdown'],
        sources: [
          digest('Chains and speed', 'Negating an effect means it activated (counts for "once per turn") but does nothing.'),
          qa('23472', 'red-team S2_notes_real.md', 'Our Dominus negates Sword\'s effect; Meltdown only protects activations'),
        ],
      },
      {
        heading: 'Negate a monster\'s effects',
        body:
          'Infinite Impermanence, Effect Veiler, Apophis the Swamp Deity, Primite Drillbeam: they switch off a face-up card\'s effects. Chained to that monster\'s activated effect, the effect is negated if the monster is still face-up when it resolves.\n\nThey do nothing if the monster left the field as a cost (Raye, Aiwass). And they also switch off continuous effects, which the first two kinds cannot touch.',
        cards: ['Infinite Impermanence', 'Apophis the Swamp Deity', 'Primite Drillbeam'],
        sources: [
          faq('11105', 'triage_b.md R7', 'An effect is not performed if its monster is face-up and negated at resolution'),
          metaMap('M8_map §5 CP2'),
        ],
      },
    ],
    checks: [
      {
        id: 'gs-neg-q1',
        prompt: 'You control Inspector Boarder (its restriction is a continuous effect). Which of these opponent\'s cards could switch that restriction off?',
        options: [
          { id: 'a', text: 'Infinite Impermanence targeting Inspector Boarder.', correct: true, why: 'Negating the monster\'s effects switches off a continuous effect.' },
          { id: 'b', text: 'Ash Blossom & Joyous Spring.', correct: false, why: 'Ash negates an activated effect; Boarder\'s restriction is never activated.' },
          { id: 'c', text: 'Solemn Judgment, once Boarder is already on the field.', correct: false, why: 'Judgment negates summons and Spell/Trap activations. Once Boarder is out, there is nothing to negate.' },
        ],
        sources: [cardText('Infinite Impermanence'), cardText('Inspector Boarder'), digest('Effect types', 'they are not activated, so they cannot be negated by "negate the activation"')],
      },
      {
        id: 'gs-neg-q2',
        prompt: 'Aiwass, Divine Spirit of the Law banishes itself from the field to search. Which of your cards can stop the search?',
        options: [
          { id: 'a', text: 'Dominus Purge (or Ash Blossom).', correct: true, why: 'They negate the effect; they do not need Aiwass on the field.' },
          { id: 'b', text: 'Infinite Impermanence.', correct: false, why: 'Aiwass is already banished (cost): no face-up monster to target.' },
        ],
        sources: [metaMap('M8_map §5 CP2'), cardText('Aiwass, Divine Spirit of the Law', 'You can banish this card from your hand or field; add 1 "Aleister" monster')],
      },
      {
        id: 'gs-neg-q3',
        prompt: 'Black Luster Soldier - Soldier of Light and Darkness is "unaffected by your opponent\'s activated effects, unless they target this card". Can your Infinite Impermanence negate it?',
        options: [
          { id: 'a', text: 'Yes: Impermanence targets it.', correct: true, why: 'Targeting effects get through BLS\'s clause.' },
          { id: 'b', text: 'No: BLS is unaffected by activated effects.', correct: false, why: 'Only by those that do not target it.' },
        ],
        sources: [cardText('Black Luster Soldier - Soldier of Light and Darkness'), metaMap('M1_map §5 choke 9', 'BLS is targetable, so a targeted "negate this monster\'s effects" applies.')],
      },
    ],
  },

  // -------------------------------------------------------------------------------------------
  {
    id: 'gs-targeting',
    order: 13,
    title: 'Targeting, "unaffected", and protection words',
    minutes: 3,
    summary: 'Read protection exactly: it only covers what it names.',
    keyTerms: ['cannot be targeted', 'unaffected', 'cannot be destroyed'],
    blocks: [
      {
        heading: 'Unaffected unless targeted',
        body:
          'Black Luster Soldier and Magician of Dark Chaos (M1) ignore your activated effects unless they target them. Primite Drillbeam and Divine Serpent Apophis target, so they work. Verdict of Anubis\'s wipe and Apophis the Swamp Deity\'s negate do not target, so these bosses shrug them off.',
        cards: ['Black Luster Soldier - Soldier of Light and Darkness', 'Magician of Dark Chaos - Black Chaos', 'Primite Drillbeam', 'Divine Serpent Apophis'],
        sources: [cardText('Magician of Dark Chaos - Black Chaos', "Unaffected by your opponent's activated effects, unless they target this card")],
      },
      {
        heading: 'Unaffected by everything you activate',
        body: 'Black Chaos, while its controller has a Ritual Spell in the GY, is unaffected by all your activated effects, targeting or not. Stop its summon (Solemn Warning) or get rid of the Ritual Spell in their GY.',
        cards: ['Black Chaos'],
        sources: [cardText('Black Chaos', "While you have a Ritual Spell in your GY, this card is unaffected by your opponent's activated effects."), metaMap('M1_map §5 choke 8')],
      },
      {
        heading: 'Protection covers only what it names',
        body:
          '"Cannot be destroyed" does not stop banish, bounce, Tribute or being used as material. The Man with the Mark makes your Apophis monsters indestructible, but Black Chaos can still banish them and Super Polymerization can still fuse them away.',
        cards: ['The Man with the Mark', 'Black Chaos', 'Super Polymerization'],
        sources: [digest('Effect types', '"cannot be destroyed" does not stop banish/bounce/send/tribute.')],
      },
    ],
    checks: [
      {
        id: 'gs-tgt-q1',
        prompt: 'The opponent controls Black Luster Soldier - Soldier of Light and Darkness (no other effects apply). Which of your effects can remove it? (Pick all that apply.)',
        multi: true,
        options: [
          { id: 'a', text: 'Primite Drillbeam (negate and banish).', correct: true, why: 'It targets, so BLS is affected.' },
          { id: 'b', text: 'Divine Serpent Apophis\'s destroy.', correct: true, why: 'It targets, and BLS is only protected from destruction by battle.' },
          { id: 'c', text: 'Verdict of Anubis\'s "destroy as many monsters as possible".', correct: false, why: 'Non-targeting activated effect: BLS is unaffected.' },
          { id: 'd', text: 'Attacking it with a stronger monster.', correct: false, why: 'BLS "cannot be destroyed by battle".' },
        ],
        sources: [cardText('Black Luster Soldier - Soldier of Light and Darkness', 'Unaffected by your opponent\'s activated effects, unless they target this card, also cannot be destroyed by battle.')],
      },
      {
        id: 'gs-tgt-q2',
        prompt: 'Black Chaos is on their field and Light and Darkness Ritual is in their GY. Can Primite Drillbeam banish Black Chaos?',
        options: [
          { id: 'a', text: 'No: Black Chaos is unaffected by all of your activated effects while they have a Ritual Spell in the GY.', correct: true, why: 'Its clause has no "unless they target" exception.' },
          { id: 'b', text: 'Yes: Drillbeam targets.', correct: false, why: 'That exception belongs to BLS and MoDC, not Black Chaos.' },
        ],
        sources: [cardText('Black Chaos')],
      },
    ],
    tableScenario: {
      id: 'gs-tgt-table',
      title: 'Pick the Drillbeam target',
      board: {
        turn: 2,
        turnPlayer: 'you',
        phase: 'main1',
        you: { lp: 8000, hand: ['Primite Drillbeam', 'Primite Dragon Ether Beryl', 'Treasures of the Kings', 'Solemn Warning', 'Dominus Purge', 'Apophis the Serpent'] },
        opp: {
          lp: 8000,
          hand: ['Mulcharmy Fuwalos', 'Called by the Grave', 'Droll & Lock Bird'],
          monsters: [
            { card: 'Magician of Dark Chaos - Black Chaos', zone: 'M3', position: 'atk', summonedBy: 'ritual' },
            { card: 'Black Chaos', zone: 'M2', position: 'atk', summonedBy: 'special' },
          ],
          spellTraps: [{ card: 'Mind Shuffle', zone: 'S3', faceUp: true }],
          gy: ['Light and Darkness Ritual'],
        },
        note: 'Going second, your first turn. Reveal Primite Dragon Ether Beryl to activate Drillbeam.',
      },
      learnerTask: 'Activate Primite Drillbeam (reveal Ether Beryl) on the best target.',
      expected: [
        { card: 'Primite Drillbeam', action: 'Target Magician of Dark Chaos - Black Chaos', grade: 'optimal', why: 'Targeting gets through its "unaffected unless targeted" clause. Removing it also ends its protection of their Spells/Traps.' },
        { card: 'Primite Drillbeam', action: 'Target Black Chaos', grade: 'wrong', why: 'With LaDR in their GY, Black Chaos is unaffected by your activated effects: nothing happens.' },
        { card: 'Primite Drillbeam', action: 'Target Mind Shuffle', grade: 'suboptimal', why: 'MoDC stops your effects from banishing their Spells/Traps, so it is negated but stays on the field.' },
      ],
      debrief: 'Check each protection word before you choose a target. Black Chaos needed a Solemn Warning on its summon. (In a real game, if they hold Black Luster Soldier, Mind Shuffle\'s swap can return MoDC to the hand in response to Drillbeam: their hand here holds no Ritual monster.)',
      sources: [cardText('Magician of Dark Chaos - Black Chaos', 'Spells/Traps you control cannot be destroyed, or banished, by your opponent\'s card effects'), cardText('Primite Drillbeam')],
    },
  },

  // -------------------------------------------------------------------------------------------
  {
    id: 'gs-continuous',
    order: 14,
    title: 'Continuous vs activated effects',
    minutes: 3,
    summary: 'Locks that never activate, and Spell/Trap effects that are not "card activations".',
    keyTerms: ['continuous effect', 'card activation', 'effect of a face-up Spell/Trap'],
    blocks: [
      {
        heading: 'Continuous effects just apply',
        body:
          'Inspector Boarder\'s restriction, The Man with the Mark\'s protection, Primite Lordly Lode\'s ATK boost: they apply while the card is face-up. There is no activation to chain to or negate.\n\n"Unaffected by activated effects" does not help against them. A lock on what players can activate binds the player, so even an immune monster\'s controller is stopped.',
        cards: ['Inspector Boarder', 'The Man with the Mark', 'Primite Lordly Lode'],
        sources: [
          digest('Effect types', 'they are not activated, so they cannot be negated by "negate the activation" — only by effect negation or removal.'),
          faq('8230', 'triage_b.md R6', '"Cannot activate" applies to players, so even immune monsters can\'t activate.'),
          metaMap('M1_map §6 (h)', '"Unaffected by activated effects" does not stop continuous negation.'),
        ],
      },
      {
        heading: 'Card activation vs effect of a face-up card',
        body:
          'Activating a Spell/Trap Card (placing it face-up) is a card activation. Using an effect of a Continuous or Field Spell/Trap that is already face-up (Mind Shuffle\'s search, Hideout in the Sky, Coulomb\'s token effect, Elfnotes: Welcome Home\'s summon) is only an effect activation.\n\nVerdict of Anubis ("activates a Spell/Trap Card") and Solemn Warning ("a Spell/Trap Card, or monster effect, is activated") answer card activations only. Dominus cards ("a card or effect is activated") answer both.',
        cards: ['Mind Shuffle', 'Hideout in the Sky, Coulomb', 'Elfnotes: Welcome Home', 'Verdict of Anubis', 'Dominus Purge'],
        sources: [
          faq('10962', 'triage_b.md R11 (same wording on Imperial Tombs)', 'It cannot answer a face-up Continuous Spell/Trap\'s effect (for example Mind Shuffle\'s search).'),
          metaMap('M1_map §5 chokes 1–2'),
        ],
      },
      {
        heading: 'Placed is not activated',
        body: 'Some cards put a Continuous Spell/Trap face-up without activating it: Black Chaos places Mind Shuffle, Elfnote Tinia places Welcome Home, Blitzclique - Breakaway places Alternator. Verdict has nothing to negate there.',
        cards: ['Black Chaos', 'Elfnote Tinia', 'Blitzclique - Breakaway'],
        sources: [metaMap('M1_map §3', 'place Mind Shuffle face-up from the Deck, which is not an activation'), metaMap('M3_map §5 choke 7', 'placement isn\'t adding/SS')],
      },
    ],
    checks: [
      {
        id: 'gs-cont-q1',
        prompt: 'The opponent uses Mind Shuffle\'s search effect (Mind Shuffle is already face-up). Which of your cards can negate it? (Pick all that apply.)',
        multi: true,
        options: [
          { id: 'a', text: 'Dominus Purge.', correct: true, why: '"a card or effect is activated that includes an effect that adds a card from the Deck to the hand".' },
          { id: 'b', text: 'Ash Blossom & Joyous Spring.', correct: true, why: 'It adds from the Deck.' },
          { id: 'c', text: 'Verdict of Anubis.', correct: false, why: 'Not a Spell/Trap Card activation: an effect of a face-up Trap.' },
          { id: 'd', text: 'Solemn Judgment.', correct: false, why: 'Also needs a Spell/Trap Card activation.' },
        ],
        sources: [cardText('Mind Shuffle'), cardText('Dominus Purge'), cardText('Verdict of Anubis'), metaMap('M1_map §5 choke 2')],
      },
      {
        id: 'gs-cont-q2',
        prompt: 'Your Inspector Boarder is face-up. The only other monster on the field is the opponent\'s Black Luster Soldier - Soldier of Light and Darkness (a Ritual Monster, "unaffected by your activated effects"). They have not activated any monster effects this turn. How many monster effects can they activate?',
        options: [
          { id: 'a', text: 'One: BLS is a Ritual Monster, so there is 1 monster card type on the field.', correct: true, why: 'Boarder counts card types on the field, including their own Ritual. With 1 type they get 1 monster-effect activation this turn.' },
          { id: 'b', text: 'As many as they like: BLS is unaffected by Boarder.', correct: false, why: 'Boarder\'s lock is continuous and binds the player, not the monster.' },
          { id: 'c', text: 'Zero: Boarder allows no activations at all.', correct: false, why: 'BLS itself is a Ritual Monster, one of the six types Boarder counts.' },
        ],
        sources: [cardText('Inspector Boarder', 'the number of monster card types currently on the field (Ritual, Fusion, Synchro, Xyz, Pendulum, and Link)'), faq('8230', 'triage_b.md R6')],
      },
    ],
  },

  // -------------------------------------------------------------------------------------------
  {
    id: 'gs-battle',
    order: 15,
    title: 'Battle and the Damage Step',
    minutes: 3,
    summary: 'Where you can respond to an attack, and the narrow rules of the Damage Step.',
    keyTerms: ['Battle Step', 'Damage Step', 'replay', 'damage calculation'],
    blocks: [
      {
        heading: 'Respond in the Battle Step',
        body:
          'After an attack is declared, you get a window in the Battle Step. If a new monster appears on your side before the Damage Step (flip Apophis the Serpent), the attack is "replayed": they may attack again with that monster, pick another, or stop.',
        cards: ['Apophis the Serpent'],
        sources: [rulebook('Replay Rules during the Battle Step')],
      },
      {
        heading: 'The Damage Step is narrow',
        body:
          'In the Damage Step you can only activate Counter Traps and cards that directly change ATK/DEF (or cards that say they work there), and only until damage calculation starts. Apophis the Serpent, Dominus and Infinite Impermanence cannot be used there.\n\nDivine Serpent Apophis\'s destroy says "(except during the Damage Step)".',
        cards: ['Divine Serpent Apophis'],
        sources: [
          rulebook('Damage Step Rules', 'During the Damage Step, you can only activate Counter Trap Cards, or cards with effects that directly change a monster\'s ATK or DEF.'),
          digest('Effect types', 'Damage step: only Counter Traps and effects that directly modify ATK/DEF, or explicitly say they can be used in the Damage Step'),
        ],
      },
      {
        heading: 'Apophis the Swamp Deity is Main Phase only',
        body: '"During the Main Phase:" means it cannot be activated in any Battle Phase step. Flip it in their Main Phase 1 before they attack, or in Main Phase 2.',
        cards: ['Apophis the Swamp Deity'],
        sources: [cardText('Apophis the Swamp Deity', 'During the Main Phase: Special Summon this card as a Normal Monster')],
      },
      {
        heading: 'Pick the position',
        body:
          'A Special Summoned monster goes face-up in Attack or Defense Position, your choice, unless the card says otherwise. Your Apophis monsters say nothing, so choose: Apophis the Serpent has 1800 DEF, the Swamp Deity 2200 DEF.',
        sources: [rulebook('Special Summon', 'Unless otherwise specified, a Special Summoned monster is played onto the field in your choice of face-up Attack Position or face-up Defense Position.')],
      },
    ],
    checks: [
      {
        id: 'gs-battle-q1',
        prompt: 'The opponent declares an attack. Which of your Set Traps (Set last turn) can you activate right now, in the Battle Step?',
        options: [
          { id: 'a', text: 'Apophis the Serpent.', correct: true, why: 'No timing limit on its text; a new monster causes a replay.' },
          { id: 'b', text: 'Apophis the Swamp Deity.', correct: false, why: 'Main Phase only.' },
        ],
        sources: [cardText('Apophis the Serpent'), cardText('Apophis the Swamp Deity')],
      },
      {
        id: 'gs-battle-q2',
        prompt: 'During the Damage Step, can you activate Infinite Impermanence?',
        options: [
          { id: 'a', text: 'No: it is not a Counter Trap and does not change ATK/DEF.', correct: true, why: 'Damage Step rules.' },
          { id: 'b', text: 'Yes: it is a Normal Trap.', correct: false, why: 'Normal Traps are not allowed in the Damage Step unless they change ATK/DEF.' },
        ],
        sources: [rulebook('Damage Step Rules')],
      },
    ],
    tableScenario: {
      id: 'gs-battle-table',
      title: 'Serpent in the Battle Step',
      board: {
        turn: 2,
        turnPlayer: 'opp',
        phase: 'battle-step',
        you: {
          lp: 8000,
          fieldSpell: { card: 'Treasures of the Kings', faceUp: true },
          spellTraps: [
            { card: 'Apophis the Serpent', zone: 'S1', faceUp: false },
            { card: 'Apophis the Swamp Deity', zone: 'S2', faceUp: false },
          ],
          deck: ['Apophis the Swamp Deity'],
        },
        opp: {
          lp: 8000,
          handHidden: 2,
          monsters: [{ card: 'Diabellstar the Black Witch', zone: 'M3', position: 'atk', summonedBy: 'special' }],
        },
        note: 'Diabellstar (2500) has just declared a direct attack. You control no monsters.',
      },
      trigger: { by: 'opp', card: 'Diabellstar the Black Witch', action: 'declares a direct attack.', tags: ['attack'] },
      learnerTask: 'Save your LP.',
      expected: [
        {
          card: 'Apophis the Serpent',
          action: 'Activate, Special Summon it in Defense Position (1800 DEF), then Set Apophis the Swamp Deity from the Deck',
          grade: 'optimal',
          why: 'A new monster appears, so the attack replays. The new Swamp Deity can be activated this turn, in their Main Phase 2.',
        },
        { card: 'Apophis the Swamp Deity', action: 'Activate now', grade: 'illegal', why: 'Main Phase only.' },
        { action: 'Take 2500', grade: 'wrong', why: 'You had a free answer.' },
      ],
      debrief: 'Serpent works in any phase; the Swamp Deity only in a Main Phase. Pick Defense Position when you flip to block.',
      sources: [cardText('Apophis the Serpent', 'then you can Set 1 "Apophis" Trap from your Deck, except "Apophis the Serpent". It can be activated this turn.')],
    },
  },

  // -------------------------------------------------------------------------------------------
  {
    id: 'gs-bo3',
    order: 16,
    title: 'Game 1 vs games 2–3: side decking',
    minutes: 3,
    summary: 'How a best-of-3 match works and why games 2–3 feel different.',
    keyTerms: ['match', 'Side Deck', 'siding', 'going first/second'],
    blocks: [
      {
        heading: 'The match',
        body:
          'A match is best of 3. Before game 1 you flip a coin or play rock-paper-scissors; the winner chooses to go first or second. For games 2 and 3, the loser of the previous game chooses.',
        sources: [rulebook('Preparing to Duel', 'For your next Duels, the loser of the previous Duel decides who goes first.')],
      },
      {
        heading: 'The Side Deck',
        body:
          'Up to 15 cards, counted face-down and shown to your opponent before the match. Between games you may swap cards between your Side Deck and your Main/Extra Deck, but your Side Deck must have the same number of cards afterwards: every card in is one card out.',
        sources: [rulebook('Preparing to Duel', 'count the cards of your Side Deck for your opponent again to show that the number of your cards remain the same.')],
      },
      {
        heading: 'Why games 2–3 are different',
        body:
          'Game 1 decks are built to beat everything, so they are full of generic hand traps. After game 1, your opponent knows you are a trap deck. Expect Harpie\'s Feather Duster, Lightning Storm, Evenly Matched and Pot of Sloth from them, and fewer hand traps that need your searches.\n\nYou bring cards that hit their deck specifically (Artifact Lancea against banishing, Retaliating "C" against their summoning Spells, PSY-Framegear against Spell-heavy decks).',
        cards: ["Harpie's Feather Duster", 'Lightning Storm', 'Evenly Matched', 'Pot of Sloth', 'Artifact Lancea', 'Retaliating "C"'],
        sources: [metaMap('M1_map §8, M2_map §8, M3_map §8', 'Against stun, floodgate or control decks … Side in: Harpie\'s Feather Duster … Evenly Matched')],
      },
      {
        heading: 'First or second?',
        body: 'Odion\'s plan is to Set traps and let the opponent walk into them, so going first is its natural choice when you get to pick. Going second, your hand traps and Drillbeam carry the first turn.',
        sources: [guide('§2 core turns')],
      },
    ],
    checks: [
      {
        id: 'gs-bo3-q1',
        prompt: 'You lost game 1. Who decides who goes first in game 2?',
        options: [
          { id: 'a', text: 'You do.', correct: true, why: 'The loser of the previous Duel decides.' },
          { id: 'b', text: 'The winner of game 1.', correct: false, why: 'The loser decides.' },
          { id: 'c', text: 'A new coin toss.', correct: false, why: 'Only after a draw.' },
        ],
        sources: [rulebook('Preparing to Duel')],
      },
      {
        id: 'gs-bo3-q2',
        prompt: 'You side in 3 Artifact Lancea. What else must you do?',
        options: [
          { id: 'a', text: 'Take 3 cards out of your Main Deck and put them in your Side Deck.', correct: true, why: 'Your Side Deck count must stay the same.' },
          { id: 'b', text: 'Nothing: your Main Deck can go up to 43.', correct: false, why: 'The Side Deck must keep its number of cards, so every card in needs a card out.' },
        ],
        sources: [rulebook('Preparing to Duel')],
      },
      {
        id: 'gs-bo3-q3',
        prompt: 'Which card is the opponent most likely to side in against your trap deck?',
        options: [
          { id: 'a', text: "Harpie's Feather Duster.", correct: true, why: 'It destroys all your Spells/Traps. It appears in the M1, M2 and M3 side plans against control decks.' },
          { id: 'b', text: 'An extra Mulcharmy Fuwalos.', correct: false, why: 'You Special Summon little; they side Mulcharmys out against you.' },
        ],
        sources: [metaMap('M2_map §8', "Harpie's Feather Duster (68%)")],
      },
    ],
  },
];
