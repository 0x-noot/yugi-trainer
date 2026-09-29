// Returner Ground School: what changed since ~2006. Deck-agnostic; examples use Primite Traps cards or the meta decks.
// Each module: 2–5 short explainer blocks, 1–3 checks, optional table scenario (plain data).
import type { GroundSchoolModule } from './types';
import { cardText, digest, faq, guide, metaMap, psct, qa, research, rulebook, scope } from './sources';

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
        body: 'If you hold more than 6 cards at the end of your End Phase, discard down to 6. Trap decks rarely hit this, but a Triple Tactics Talent draw on a slow turn can.',
        sources: [rulebook('End Phase', 'If you have more than 6 cards in your hand at the end of this phase, select and discard cards')],
      },
      {
        heading: 'What really changed',
        body:
          'Turns are long. Modern decks search their Deck, Special Summon five to ten times, and build a board of monsters that can stop you on your turn.\n\nThe answer is to act on their turn: hand traps from your hand and Traps you Set. Primite Traps lives there: you Set cards, pass, and punish the steps they take.',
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
    summary: 'Fusion (recap), Synchro, Xyz, Pendulum and Link, and which ones your deck actually uses.',
    keyTerms: ['Extra Deck', 'Fusion', 'Synchro', 'Tuner', 'Xyz', 'Rank', 'detach', 'Pendulum', 'Link', 'Link Rating', 'Link Arrow'],
    blocks: [
      {
        heading: 'The Extra Deck',
        body:
          'Up to 15 cards, kept apart from your 40-card Main Deck: Fusion, Synchro, Xyz and Link Monsters. Ritual Monsters stay in the Main Deck.\n\nYour Primite Traps Extra Deck is a toolbox of Xyz and Link Monsters. The one you will summon most is Number 41: Bagooska the Terribly Tired Tapir.',
        cards: ['Number 41: Bagooska the Terribly Tired Tapir'],
        sources: [rulebook('Things you need to Duel: Extra Deck', 'You can have up to 15 cards in the Extra Deck.')],
      },
      {
        heading: 'Fusion: you know this one',
        body:
          'Fusion Monsters list their materials. Old style: a Spell like Polymerization sends the materials and summons the Fusion. Modern Fusion Spells often use materials from the Deck or even from your opponent\'s field: Super Polymerization can use YOUR monsters as its material, and nobody can respond to it.',
        cards: ['Polymerization', 'Super Polymerization'],
        sources: [cardText('Super Polymerization', 'using monsters from either field as Fusion Material')],
      },
      {
        heading: 'Synchro: add the Levels',
        body:
          'Send 1 face-up Tuner plus any face-up non-Tuners from your field to the GY; if their Levels add up exactly to the Synchro Monster\'s Level, summon it.\n\nYour deck makes no Synchros, but Kewl Tune (M2) and Elfnote (M3) are built on them, so you will see plenty.',
        cards: ['Kewl Tune Cue'],
        sources: [rulebook('Synchro Monsters: How to Synchro Summon')],
      },
      {
        heading: 'Xyz: same Level, stack them',
        body:
          'Stack 2+ face-up monsters with the same Level; the Xyz Monster goes on top. It has a Rank, not a Level. The stacked cards are its materials; "detach" means send one to the GY, usually to pay for an effect. An Xyz Monster can be summoned in face-up Attack or Defense Position.\n\nYour example: Gil Garth + Gemini Elf (both Level 4) make Number 41: Bagooska; two Level 7 Odd-Eyes Arc Pendulum Dragons make Odd-Eyes Absolute Dragon.',
        cards: ['Number 41: Bagooska the Terribly Tired Tapir', 'Gil Garth', 'Gemini Elf', 'Odd-Eyes Absolute Dragon'],
        sources: [rulebook('Xyz Monsters: How to Xyz Summon'), cardText('Odd-Eyes Absolute Dragon', '2 Level 7 monsters')],
      },
      {
        heading: 'Pendulum and Link',
        body:
          'Pendulum Monsters can be placed in your leftmost and rightmost Spell & Trap Zones as "scales"; once per turn you Pendulum Summon monsters whose Levels are between the scales. A Pendulum Monster that would go from the field to the GY goes face-up to the Extra Deck instead: your Odd-Eyes Arc Pendulum Dragon does exactly that.\n\nLink Monsters have a Link Rating (the number of materials) and Link Arrows instead of Level and DEF. They are never in Defense Position. A Link Monster used as material can count as 1 material or as its Link Rating. Your example: I:P Masquerena from 2 non-Link monsters.',
        cards: ['Odd-Eyes Arc Pendulum Dragon', 'I:P Masquerena'],
        sources: [rulebook('Pendulum Monster Cards', 'Whenever one of your Pendulum Monster Cards on the field (regardless of which Zone it is in, or even if it is a monster or not) would be sent to the Graveyard, place it face-up on your Extra Deck instead.'), rulebook('Link Monsters / More about Link Monsters'), cardText('I:P Masquerena', '2 non-Link Monsters')],
      },
    ],
    checks: [
      {
        id: 'gs-extra-q1',
        prompt: 'You control Gil Garth (Level 4) and Gemini Elf (Level 4). Which of these can you Xyz Summon with exactly these two?',
        options: [
          { id: 'a', text: 'A Rank 4: Number 41: Bagooska the Terribly Tired Tapir.', correct: true, why: 'Two monsters of the same Level 4 make a Rank 4.' },
          { id: 'b', text: 'A Rank 8.', correct: false, why: 'Xyz Levels are not added: the Rank equals the materials\' Level.' },
          { id: 'c', text: 'Odd-Eyes Absolute Dragon.', correct: false, why: 'It needs 2 Level 7 monsters.' },
        ],
        sources: [rulebook('Xyz Monsters: How to Xyz Summon'), cardText('Number 41: Bagooska the Terribly Tired Tapir', '2 Level 4 monsters')],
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
        prompt: 'Your Odd-Eyes Arc Pendulum Dragon (a Pendulum Monster) is destroyed by battle. Where does it go?',
        options: [
          { id: 'a', text: 'Face-up to your Extra Deck.', correct: true, why: 'Pendulum Monster Cards on the field that would go to the GY go face-up to the Extra Deck instead.' },
          { id: 'b', text: 'Your GY.', correct: false, why: 'Not from the field.' },
          { id: 'c', text: 'Back to your hand.', correct: false, why: 'Destroyed cards never go to the hand.' },
        ],
        sources: [rulebook('Pendulum Monster Cards')],
      },
    ],
    tableScenario: {
      id: 'gs-extra-table',
      title: 'Your first Xyz Summon',
      board: {
        turnPlayer: 'you',
        phase: 'main1',
        you: {
          lp: 8000,
          monsters: [
            { card: 'Gil Garth', zone: 'M2', position: 'def', summonedBy: 'special', note: 'Special Summoned by Primite Lordly Lode on an earlier turn.' },
            { card: 'Gemini Elf', zone: 'M3', position: 'atk', summonedBy: 'normal' },
          ],
          extra: ['Number 41: Bagooska the Terribly Tired Tapir', 'Odd-Eyes Absolute Dragon'],
        },
        opp: { lp: 8000, handHidden: 5 },
        note: 'Tutorial table: the opponent does nothing.',
      },
      learnerTask: 'Xyz Summon a Rank 4 using both of your monsters, in the position that turns on its lock.',
      guidedSteps: [
        'Declare an Xyz Summon of Number 41: Bagooska the Terribly Tired Tapir.',
        'Use Gil Garth and Gemini Elf: both Level 4.',
        'Choose face-up Defense Position: Bagooska\'s lock only works in Defense.',
      ],
      expected: [
        { card: 'Number 41: Bagooska the Terribly Tired Tapir', action: 'Xyz Summon it in Defense Position', grade: 'optimal', why: 'Two Level 4s make a Rank 4, and in face-up Defense Position its lock is on.' },
        { card: 'Number 41: Bagooska the Terribly Tired Tapir', action: 'Xyz Summon it in Attack Position', grade: 'reasonable', why: 'Legal, and in Attack Position it is hard to target, but the lock is off.' },
        { card: 'Odd-Eyes Absolute Dragon', action: 'Xyz Summon', grade: 'illegal', why: 'It needs two Level 7 monsters.' },
      ],
      debrief: 'Xyz = same Level, stacked; the Rank is that Level. The materials sit under Bagooska and go to the GY when detached.',
      sources: [cardText('Number 41: Bagooska the Terribly Tired Tapir')],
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
          'Fusion, Synchro and Xyz Monsters can be summoned from the Extra Deck to any of your Main Monster Zones, or to your Extra Monster Zone.\n\nLink Monsters (and face-up Pendulum Monsters summoned from the Extra Deck) must go to your Extra Monster Zone or to a Main Monster Zone that a Link Arrow points to.\n\nSo your Bagooska and your Rank 7s never need the Extra Monster Zone. I:P Masquerena does.',
        cards: ['Number 41: Bagooska the Terribly Tired Tapir', 'I:P Masquerena'],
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
        prompt: 'You control no Link Monsters and your Extra Monster Zone is empty. Where can Number 41: Bagooska (an Xyz Monster) go?',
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
          { id: 'b', text: 'Odd-Eyes Absolute Dragon (Xyz Monster).', correct: false, why: 'Xyz Monsters can use any Main Monster Zone.' },
          { id: 'c', text: 'Castel, the Skyblaster Musketeer (Xyz Monster).', correct: false, why: 'Xyz Monsters can use any Main Monster Zone.' },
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
          'A hand trap is a card you activate from your hand during your opponent\'s turn, usually a monster with a Quick Effect ("discard this card; negate…"). Some are Traps that say they can be activated from the hand.\n\nEvery meta deck runs at least 8 of them; Kewl Tune runs 18. You run Ash Blossom, Droll & Lock Bird, Nibiru and Infinite Impermanence (from the hand while you control no cards).',
        cards: ['Ash Blossom & Joyous Spring', 'Droll & Lock Bird', 'Infinite Impermanence'],
        sources: [cardText('Infinite Impermanence', 'If you control no cards, you can activate this card from your hand.')],
      },
      {
        heading: 'Read the category, not the card',
        body:
          'Ash Blossom negates an effect that includes one of three actions: add a card from the Deck to the hand, Special Summon from the Deck, or send a card from the Deck to the GY.\n\nSetting a card from the Deck or placing it face-up is none of those. Your Primite Lordly Lode is hit twice: its search on activation, and its Summon (it can Summon from the Deck).',
        cards: ['Ash Blossom & Joyous Spring', 'Primite Lordly Lode'],
        sources: [
          cardText('Ash Blossom & Joyous Spring', 'Add a card from the Deck to the hand. ● Special Summon from the Deck. ● Send a card from the Deck to the GY.'),
          metaMap('M1_map Line A step 2', 'This is a Set, not an add, so Ash and Droll cannot stop it.'),
          cardText('Primite Lordly Lode', 'Special Summon 1 declared Normal Monster from your hand, Deck, or GY'),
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
          { id: 'a', text: 'Primite Lordly Lode adding Primite Roar from your Deck.', correct: true, why: 'An add from the Deck to the hand.' },
          { id: 'b', text: 'Primite Lordly Lode Special Summoning Gil Garth from your Deck.', correct: true, why: 'A Special Summon from the Deck.' },
          { id: 'c', text: 'Normal Summoning Gemini Elf.', correct: false, why: 'A Summon is not an activation.' },
          { id: 'd', text: 'Primite Drillbeam banishing their monster.', correct: false, why: 'None of Ash\'s three categories.' },
        ],
        sources: [cardText('Ash Blossom & Joyous Spring'), cardText('Primite Lordly Lode'), cardText('Primite Drillbeam')],
      },
      {
        id: 'gs-ht-q2',
        prompt: 'Your Lordly Lode adds Primite Roar. The opponent then uses Droll & Lock Bird. Can you still add a card from your Deck with Pot of Prosperity this turn?',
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
        you: { lp: 8000, hand: ['Ash Blossom & Joyous Spring', 'Infinite Impermanence', 'Droll & Lock Bird', 'Primite Lordly Lode', 'Gil Garth', 'Torrential Tribute'] },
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
        { card: 'Droll & Lock Bird', action: 'Activate', grade: 'illegal', why: 'Droll needs a card to have been added from the Deck to their hand. This is a Special Summon.' },
        { action: 'Let it resolve', grade: 'wrong', why: 'This Deck summon is Elfnote\'s biggest choke point (M3_map choke 1).' },
      ],
      debrief: 'Match the hand trap to the action category. Save Droll for a deck that searches twice.',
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
        body: 'Each copy can use the effect once per turn, and the count resets if the card leaves the field and comes back. Daigusto Emeral has one: "Once per turn: You can detach 1 material".',
        cards: ['Daigusto Emeral'],
        sources: [digest('Effect types that matter for anti-meta play', 'Once per turn (soft): each copy can use it once per turn.'), cardText('Daigusto Emeral', 'Once per turn: You can detach 1 material from this card')],
      },
      {
        heading: 'Hard: "You can only use this effect of X once per turn"',
        body:
          'Once per turn for every copy with that name. Ash Blossom is the classic example: a second Ash cannot be used in the same turn.\n\n"Each effect" versions (Primite Lordly Lode, Primite Drillbeam, Eldlich the Golden Lord) give every effect its own limit: Eldlich can use its hand effect and its GY effect in the same turn.',
        cards: ['Ash Blossom & Joyous Spring', 'Primite Lordly Lode', 'Eldlich the Golden Lord'],
        sources: [digest('Effect types that matter for anti-meta play', 'Hard OPT ("You can only use this effect of X once per turn"): once per turn per name.'), cardText('Eldlich the Golden Lord', 'You can only use each effect of "Eldlich the Golden Lord" once per turn.')],
      },
      {
        heading: 'Card limit: "You can only activate 1 X per turn"',
        body:
          'Limits activations of the card itself. Ring of Destruction, Triple Tactics Talent, Pot of Prosperity and Crossout Designator all have it.\n\nDifferent names are different cards: Ring of Destruction and Magic Cylinder can both be used in the same turn.',
        cards: ['Ring of Destruction', 'Triple Tactics Talent', 'Magic Cylinder'],
        sources: [cardText('Ring of Destruction', 'You can only activate 1 "Ring of Destruction" per turn.'), cardText('Triple Tactics Talent', 'You can only activate 1 "Triple Tactics Talent" per turn.')],
      },
      {
        heading: 'Negated still counts',
        body: 'If an effect activates and is negated (for example by Ash Blossom), its once-per-turn is still used. A second try with the same effect waits until next turn.',
        sources: [
          digest('Chains and speed', 'Negating an **effect** means it activated (counts for "once per turn") but does nothing.'),
          metaMap('M7_map §5 choke 1', 'After Aluber is Ashed its hard OPT is spent'),
        ],
      },
    ],
    checks: [
      {
        id: 'gs-opt-q1',
        prompt: 'You activated Ring of Destruction this turn. Can you activate Magic Cylinder this turn too?',
        options: [
          { id: 'a', text: 'Yes: the limit is per name, and they have different names.', correct: true, why: '"You can only activate 1 Ring of Destruction per turn" says nothing about Magic Cylinder.' },
          { id: 'b', text: 'No: only one Trap per turn.', correct: false, why: 'There is no such general limit.' },
        ],
        sources: [cardText('Ring of Destruction', 'You can only activate 1 "Ring of Destruction" per turn.')],
      },
      {
        id: 'gs-opt-q2',
        prompt: 'The opponent\'s Ash Blossom negated your Primite Lordly Lode search. You activate a second Lode from your hand. Does it search?',
        options: [
          { id: 'a', text: 'No: the search was used this turn (negated still counts) and it is once per turn for every copy.', correct: true, why: '"You can only use each effect of Primite Lordly Lode once per turn."' },
          { id: 'b', text: 'Yes: a negated effect does not count.', correct: false, why: 'A negated effect was still activated and used its once-per-turn.' },
          { id: 'c', text: 'You cannot activate a second Lode at all this turn.', correct: false, why: 'Lode limits its effects, not its activations: the second copy can be activated, it just does not search.' },
        ],
        sources: [digest('Chains and speed'), cardText('Primite Lordly Lode', 'You can only use each effect of "Primite Lordly Lode" once per turn.')],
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
          'Before the colon (:) = the condition or timing to activate.\nBefore the semicolon (;) = what you do when you activate (costs, choosing targets, declaring).\nAfter the semicolon = what happens when it resolves.\n\nPrimite Roar: "Pay 2000 LP, then declare 1 Normal Monster Card name; the declared Normal Monsters … cannot be destroyed by battle…". The 2000 LP and the declaration happen on activation; the protection happens on resolution.',
        cards: ['Primite Roar'],
        sources: [rulebook('Glossary: Colon (:) and Semi-colon (;)', 'Text before a semi-colon is what you do when the effect is activated.'), cardText('Primite Roar', 'Pay 2000 LP, then declare 1 Normal Monster Card name;')],
      },
      {
        heading: '"Target"',
        body:
          'If the text says "target", you choose the card when you activate, and you cannot activate without a legal target. Infinite Impermanence needs a face-up monster your opponent controls.\n\nTargeting matters because some monsters "cannot be targeted", and some are "unaffected unless they target this card". Primite Drillbeam, Magic Cylinder, Ring of Destruction and Eldlich target. Torrential Tribute, Bottomless Trap Hole and Storming Mirror Force do not.',
        cards: ['Infinite Impermanence', 'Primite Drillbeam', 'Magic Cylinder', 'Storming Mirror Force'],
        sources: [digest('Effect types that matter for anti-meta play', '"target" appears explicitly in text.'), cardText('Primite Drillbeam', 'then target 1 face-up card on the field'), cardText('Magic Cylinder', 'Target the attacking monster')],
      },
      {
        heading: '"(Quick Effect)"',
        body: 'A monster effect marked (Quick Effect) is Spell Speed 2: it can be used on either player\'s turn and in response to other effects. Other monster effects are Spell Speed 1.',
        sources: [rulebook('Effect Monsters: Quick Effect', 'These types of effects have a Spell Speed of 2')],
      },
    ],
    checks: [
      {
        id: 'gs-psct1-q1',
        prompt: 'In Primite Roar ("Pay 2000 LP, then declare 1 Normal Monster Card name; the declared Normal Monsters … cannot be destroyed by battle…"), what happens to the 2000 LP if their Ash Blossom negates Roar?',
        options: [
          { id: 'a', text: 'It stays paid: it is before the semicolon, a cost.', correct: true, why: 'Costs are paid on activation and never refunded.' },
          { id: 'b', text: 'You get it back.', correct: false, why: 'Negation does not refund costs.' },
          { id: 'c', text: 'You pay it only if Roar resolves.', correct: false, why: 'It is paid to activate.' },
        ],
        sources: [rulebook('Glossary: Colon and Semi-colon'), cardText('Primite Roar')],
      },
      {
        id: 'gs-psct1-q2',
        prompt: 'Which of your effects target? (Pick all that apply.)',
        multi: true,
        options: [
          { id: 'a', text: 'Primite Drillbeam\'s negate-and-banish.', correct: true, why: '"then target 1 face-up card on the field".' },
          { id: 'b', text: 'Magic Cylinder.', correct: true, why: '"Target the attacking monster".' },
          { id: 'c', text: 'Torrential Tribute.', correct: false, why: '"Destroy all monsters on the field": no target.' },
          { id: 'd', text: 'Storming Mirror Force.', correct: false, why: '"Return all your opponent\'s Attack Position monsters": no target.' },
        ],
        sources: [cardText('Primite Drillbeam'), cardText('Magic Cylinder'), cardText('Torrential Tribute'), cardText('Storming Mirror Force')],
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
          'The second part happens only if the first part actually happened, at the same time.\n\nBottomless Trap Hole: "Destroy that monster(s)…, and if you do, banish it." If the monster cannot be destroyed, it is not banished either.',
        cards: ['Bottomless Trap Hole'],
        sources: [psct('"A, and if you do, B": B only if A was done; A and B are simultaneous.'), cardText('Bottomless Trap Hole', 'Destroy that monster(s) with 1500 or more ATK, and if you do, banish it.')],
      },
      {
        heading: '"then"',
        body:
          'The second part happens after the first, and only if the first happened.\n\nEldlich the Golden Lord: "add this card to your hand, then you can Special Summon 1 Zombie monster from your hand". If Eldlich is no longer in the GY when the effect resolves, nothing is added and nothing is Summoned.',
        cards: ['Eldlich the Golden Lord'],
        sources: [psct('"A, then B": B happens after A, only if A was done.'), cardText('Eldlich the Golden Lord', 'add this card to your hand, then you can Special Summon 1 Zombie monster from your hand')],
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
        body:
          'Some cards forbid responses. Super Polymerization: "Neither player can activate cards or effects in response to this card\'s activation." Not even your Traps.\n\nYour Dark Ruler No More is a milder version: "Neither player can activate monster effects in response to this card\'s activation." Spells and Traps still can.',
        cards: ['Super Polymerization', 'Dark Ruler No More'],
        sources: [cardText('Super Polymerization', "Neither player can activate cards or effects in response to this card's activation."), cardText('Dark Ruler No More', "Neither player can activate monster effects in response to this card's activation.")],
      },
    ],
    checks: [
      {
        id: 'gs-psct2-q1',
        prompt: 'Your Bottomless Trap Hole resolves on their monster that "cannot be destroyed by card effects". What happens?',
        options: [
          { id: 'a', text: 'Nothing: it is not destroyed, so it is not banished either.', correct: true, why: '"and if you do": the banish needs the destruction.' },
          { id: 'b', text: 'It is banished, but not destroyed.', correct: false, why: 'The banish only happens if the destruction did.' },
          { id: 'c', text: 'Bottomless cannot be activated.', correct: false, why: 'Activation only needs the Summon of a 1500+ ATK monster.' },
        ],
        sources: [cardText('Bottomless Trap Hole')],
      },
      {
        id: 'gs-psct2-q2',
        prompt: 'The opponent activates Super Polymerization. You have a Set Torrential Tribute. Can you respond?',
        options: [
          { id: 'a', text: 'No: nobody can activate anything in response to Super Polymerization.', correct: true, why: 'Its text forbids every response. (After the Fusion Summon succeeds, Torrential can answer that Summon.)' },
          { id: 'b', text: 'Yes: Traps are Spell Speed 2.', correct: false, why: 'Speed does not matter when a card says it cannot be responded to.' },
        ],
        sources: [cardText('Super Polymerization'), cardText('Torrential Tribute')],
      },
      {
        id: 'gs-psct2-q3',
        prompt: 'You used Primite Lordly Lode to Special Summon Gil Garth. Later this turn you Xyz Summon Castel, the Skyblaster Musketeer. Can you activate Castel\'s effect?',
        options: [
          { id: 'a', text: 'No: Lode stops you activating effects of any Special Summoned monster on the field this turn.', correct: true, why: 'Castel is Special Summoned (Xyz) and on the field.' },
          { id: 'b', text: 'Yes: the restriction only applies to Gil Garth.', correct: false, why: 'The text covers "Special Summoned monsters", not just the one Lode summoned.' },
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
        heading: 'Their Counter Traps',
        body:
          'Your deck plays no Counter Traps, but your opponents do: Solemn Judgment is in most meta Side Decks. Only another Counter Trap can respond to one, so once they chain Solemn Judgment to your Trap, nothing in your deck can answer it.',
        cards: ['Solemn Judgment'],
        sources: [rulebook('Spell Speed 3', 'Only another Spell Speed 3 card may be used to respond to these cards.'), cardText('Solemn Judgment')],
      },
      {
        heading: 'Things you cannot chain to',
        body:
          'Summoning, Tributing, changing battle position and paying costs are not activations, so nobody can chain to them. Summons have their own window (next module).\n\nTrigger effects (Speed 1) cannot be chained in: if their condition happens in the middle of a chain, they wait and activate after that chain has finished. Odd-Eyes Absolute Dragon\'s "If this Xyz Summoned card is sent to the GY" works this way when a Torrential Tribute destroys it.',
        cards: ['Odd-Eyes Absolute Dragon'],
        sources: [
          rulebook('Actions which cannot be Chained to', 'Summoning a monster, Tributing, changing a monster\'s battle position and paying costs are not effect activations'),
          rulebook('Spell Speed 1', 'These cards cannot be activated in response to any other effects.'),
        ],
      },
    ],
    checks: [
      {
        id: 'gs-chains-q1',
        prompt: 'The opponent uses Mind Shuffle to search (Chain Link 1). You chain Ash Blossom (Chain Link 2). Which resolves first?',
        options: [
          { id: 'a', text: 'Ash Blossom.', correct: true, why: 'Last in, first out. Ash negates the search before Mind Shuffle\'s effect resolves.' },
          { id: 'b', text: 'Mind Shuffle.', correct: false, why: 'Chain Link 1 resolves last.' },
        ],
        sources: [rulebook('How a Chain Works')],
      },
      {
        id: 'gs-chains-q2',
        prompt: 'You activate Torrential Tribute. The opponent chains Solemn Judgment (Counter Trap). Which of your cards can you chain to Solemn Judgment?',
        options: [
          { id: 'a', text: 'None: only a Counter Trap can respond to a Counter Trap, and you play none.', correct: true, why: 'Spell Speed 3.' },
          { id: 'b', text: 'Infinite Impermanence (Normal Trap).', correct: false, why: 'Speed 2 cannot respond to a Counter Trap.' },
          { id: 'c', text: 'Ash Blossom & Joyous Spring.', correct: false, why: 'Speed 2, and Solemn Judgment has no Ash category anyway.' },
        ],
        sources: [rulebook('Spell Speed 3'), cardText('Solemn Judgment')],
      },
      {
        id: 'gs-chains-q3',
        prompt: 'Chain Link 1: their face-up Kewl Tune Cue\'s effect. Chain Link 2: your Infinite Impermanence targeting Cue. Does Cue\'s effect do anything?',
        options: [
          { id: 'a', text: 'No: Impermanence resolves first and negates Cue; Cue is face-up and negated when its effect resolves.', correct: true, why: 'Last in, first out.' },
          { id: 'b', text: 'Yes: it was activated before Impermanence.', correct: false, why: 'Order of activation is the reverse of the order of resolution.' },
        ],
        sources: [rulebook('How a Chain Works'), faq('11105', 'triage_b.md R7', 'An effect is not performed if its monster is face-up and negated at resolution')],
      },
    ],
    tableScenario: {
      id: 'gs-chains-table',
      title: 'Chain to the Ritual\'s follow-up',
      board: {
        turn: 2,
        turnPlayer: 'opp',
        phase: 'main1',
        you: {
          lp: 8000,
          spellTraps: [
            { card: 'Torrential Tribute', zone: 'S1', faceUp: false },
            { card: 'Infinite Impermanence', zone: 'S2', faceUp: false },
            { card: 'Bottomless Trap Hole', zone: 'S3', faceUp: false },
          ],
          hand: ['Ash Blossom & Joyous Spring'],
        },
        opp: {
          lp: 8000,
          handHidden: 2,
          hand: ['Light and Darkness Ritual', 'Black Luster Soldier - Soldier of Light and Darkness'],
        },
        note: 'All your Traps were Set on your previous turn. Black Luster Soldier is unaffected by your activated effects unless they target it.',
      },
      trigger: {
        by: 'opp',
        card: 'Black Luster Soldier - Soldier of Light and Darkness',
        action: 'activates Light and Darkness Ritual to Ritual Summon Black Luster Soldier, then activates its "If this card is Special Summoned" effect: target your Set Torrential Tribute; banish it.',
        tags: ['ritualSummon', 'monsterEffectOnField', 'banish'],
      },
      learnerTask: 'Let the Ritual Spell resolve (you cannot stop it), then answer Black Luster Soldier\'s effect with the right Chain Link.',
      expected: [
        { card: 'Infinite Impermanence', action: 'Chain it to BLS\'s effect, targeting BLS', grade: 'optimal', why: 'Chain Link 2 resolves first: BLS is negated (Impermanence targets, so BLS is affected), and its banish does nothing.' },
        { card: 'Bottomless Trap Hole', action: 'Chain it to BLS\'s effect', grade: 'wrong', why: 'Bottomless does not target: BLS is unaffected, and you lose a card for nothing.' },
        { action: 'Let the banish resolve', grade: 'wrong', why: 'You lose Torrential Tribute for nothing.' },
      ],
      debrief: 'Answer the Chain Link that hurts you, with a card that can reach the monster. Against "unaffected unless targeted", only targeting cards count.',
      sources: [cardText('Infinite Impermanence'), cardText('Black Luster Soldier - Soldier of Light and Darkness', 'If this card is Special Summoned: You can target 1 card your opponent controls; banish it.')],
    },
  },
  // -------------------------------------------------------------------------------------------
  {
    id: 'gs-summons',
    order: 9,
    title: 'Summons: when you can (and cannot) answer them',
    minutes: 3,
    summary: 'Summons are not activations: answer the effect that summons, or the Summon right after it succeeds.',
    keyTerms: ['inherent summon', 'summon negation', 'effect that Special Summons', '"when a monster is Summoned"'],
    blocks: [
      {
        heading: 'Summons are not activations',
        body:
          'A Normal Summon, a Link/Synchro/Xyz Summon, or "you can Special Summon this card (from your hand) by…" uses no chain. Nothing can be chained to it.\n\nOnly summon negation stops it as it happens (their Solemn Judgment, for example). Your deck plays none: you answer the Summon right after it succeeds, with Torrential Tribute or Bottomless Trap Hole.',
        cards: ['Torrential Tribute', 'Bottomless Trap Hole', 'Black Chaos'],
        sources: [
          digest('Summoning windows', 'Normal/Special Summon is not a chain link.'),
          digest('Summoning windows', 'Special Summons by "inherent procedure" (Link, Synchro, Xyz, Fusion by spell, Pendulum, "you can Special Summon this card from your hand" with no ";") do not use the chain.'),
          scope('§2 "When a monster is Summoned"'),
        ],
      },
      {
        heading: 'Effects that summon are activations',
        body:
          'Kewl Tune Cue\'s trigger, a Ritual Spell, Primite Lordly Lode\'s Summon: these are activations that include a Special Summon. Hand traps answer the activation: Ash Blossom if the Summon comes from the Deck, Infinite Impermanence if the monster activating it is face-up.',
        cards: ['Kewl Tune Cue', 'Ash Blossom & Joyous Spring', 'Infinite Impermanence'],
        sources: [cardText('Kewl Tune Cue', 'If this card is Normal Summoned: You can Special Summon 1 Tuner from your hand, Deck, or GY'), cardText('Ash Blossom & Joyous Spring')],
      },
      {
        heading: 'Right after, or never',
        body:
          '"When a monster is Summoned" Traps work only in the moment right after the Summon: in the open game state that follows, or in the Chain that starts there. A negated Summon did not happen. If another Chain resolves, another Summon happens or they attack, the moment is gone.\n\nA Ritual Summon happens while the Ritual Spell resolves: your Torrential can answer it once that Chain is over.',
        sources: [scope('§2 "When a monster is Summoned"', 'a negated Summon never counts: it did not happen'), scope('§4 judge calls', 'only the Summons of the Chain Link that resolved LAST count')],
      },
    ],
    checks: [
      {
        id: 'gs-summons-q1',
        prompt: 'The opponent Special Summons Black Chaos from their hand by shuffling Black Luster Soldier from their hand into the Deck (its own procedure). When can your Bottomless Trap Hole answer it?',
        options: [
          { id: 'a', text: 'Right after the Summon succeeds.', correct: true, why: 'Nothing can be chained to the Summon itself; Bottomless answers the successful Summon.' },
          { id: 'b', text: 'In response to the Summon, before Black Chaos lands.', correct: false, why: 'A Summon is not an activation: there is no Chain to respond in.' },
          { id: 'c', text: 'Any time later that turn.', correct: false, why: 'Only right after the Summon.' },
        ],
        sources: [cardText('Black Chaos', 'Must be Special Summoned (from your hand) by shuffling 1 Spellcaster or Warrior Ritual Monster from your hand or GY into the Deck.'), cardText('Bottomless Trap Hole')],
      },
      {
        id: 'gs-summons-q2',
        prompt: 'Their Kewl Tune Cue\'s trigger will Special Summon a Tuner from the Deck. Which of your cards answers the effect itself?',
        options: [
          { id: 'a', text: 'Ash Blossom & Joyous Spring.', correct: true, why: 'The effect includes a Special Summon from the Deck.' },
          { id: 'b', text: 'Bottomless Trap Hole.', correct: false, why: 'It answers a successful Summon of a 1500+ ATK monster, not an activation.' },
        ],
        sources: [cardText('Ash Blossom & Joyous Spring'), cardText('Bottomless Trap Hole')],
      },
    ],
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
          'Costs are paid before the activation is even declared. If the activation is negated, you do not get them back.\n\nYour Primite Roar\'s 2000 LP is gone even if Roar gets negated. Their Skull Archfiend of Chaos sends Light and Darkness Ritual from the Deck as a cost: if you Ash the search, LaDR is still in their GY.',
        cards: ['Primite Roar', 'Skull Archfiend of Chaos'],
        sources: [
          rulebook('Glossary: Pay a Cost', 'Even if the activation of the card is negated, you cannot get a refund of the cost that you have paid.'),
          metaMap('M1_map §5 choke 3', 'LaDR is still sent, because that is a cost.'),
        ],
      },
      {
        heading: 'A cost can dodge your answer',
        body:
          'Aiwass, Divine Spirit of the Law banishes itself as the cost of its search, and Sky Striker Ace - Raye Tributes itself to summon. By the time you can respond, the monster is gone: Infinite Impermanence has nothing to target. Hit the effect instead (Ash Blossom).',
        cards: ['Aiwass, Divine Spirit of the Law', 'Sky Striker Ace - Raye', 'Infinite Impermanence'],
        sources: [
          metaMap('M8_map §5 CP2', 'On-field monster negation (Imperm/Veiler) does NOT work because the cost removes Aiwass before a response window.'),
          metaMap('M4_map §5 choke 3', 'targeted on-field negates (Impermanence/Veiler) and Ghost Ogre do nothing — Raye is tributed as cost'),
        ],
      },
      {
        heading: 'Tributed or sent is not destroyed',
        body:
          'A card sent to the GY as a cost or Tributed is not "destroyed". "Cannot be destroyed" does not stop Nibiru\'s Tributes, Lava Golem\'s Tributes, or your Eldlich sending a card to the GY.\n\nThe same for your own Eldlich: its 3500 "cannot be destroyed by card effects" does not stop them from Tributing, banishing or bouncing it.',
        cards: ['Nibiru, the Primal Being', 'Lava Golem', 'Eldlich the Golden Lord'],
        sources: [
          rulebook('Glossary: Destroy', 'that is sent to the Graveyard as a cost or Tribute, is NOT considered "destroyed."'),
          digest('Effect types that matter for anti-meta play', '"cannot be destroyed" does not stop banish/bounce/send/tribute.'),
        ],
      },
    ],
    checks: [
      {
        id: 'gs-costs-q1',
        prompt: 'You activate Eldlich\'s hand effect, sending Eldlich and Triple Tactics Talent to the GY as the cost. The opponent then negates the effect. Where are Eldlich and Triple Tactics Talent?',
        options: [
          { id: 'a', text: 'Still in your GY: they were the cost, paid on activation.', correct: true, why: 'Costs are never refunded.' },
          { id: 'b', text: 'Back in your hand, because the effect was negated.', correct: false, why: 'No refunds on costs.' },
        ],
        sources: [rulebook('Glossary: Pay a Cost'), cardText('Eldlich the Golden Lord', 'You can send this card and 1 Spell/Trap from your hand to the GY, then target 1 card on the field')],
      },
      {
        id: 'gs-costs-q2',
        prompt: 'Your Eldlich (Summoned by its own GY effect: "cannot be destroyed by card effects") and Gil Garth are on your field. The opponent Special Summons Lava Golem to your field by Tributing both. Does Eldlich\'s protection stop it?',
        options: [
          { id: 'a', text: 'No: Tributing is not destruction.', correct: true, why: 'Protection covers only what it names.' },
          { id: 'b', text: 'Yes: Eldlich is protected from card effects.', correct: false, why: 'Only from being destroyed by them.' },
        ],
        sources: [cardText('Lava Golem', 'by Tributing 2 monsters they control'), cardText('Eldlich the Golden Lord', 'cannot be destroyed by card effects'), rulebook('Glossary: Tribute')],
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
          'Black Rose Dragon (Elfnote side): "When this card is Synchro Summoned: You can destroy all cards on the field." If it is Synchro Summoned while a chain is resolving and something else resolves after that, it misses the timing and does nothing.',
        cards: ['Black Rose Dragon'],
        sources: [cardText('Black Rose Dragon', 'When this card is Synchro Summoned: You can destroy all cards on the field.'), digest('Chains and speed')],
      },
      {
        heading: 'Your triggers are safe',
        body:
          'Primite Roar in the GY: "If your opponent Normal Summons a monster: You can…". Odd-Eyes Absolute Dragon: "If this Xyz Summoned card is sent to the GY: You can…". Both use "If", so they never miss.\n\nSeveral triggers at once form one chain (turn player\'s mandatory, opponent\'s mandatory, turn player\'s optional, opponent\'s optional).',
        cards: ['Primite Roar', 'Odd-Eyes Absolute Dragon'],
        sources: [rulebook('When multiple cards are activated simultaneously'), cardText('Primite Roar', 'If your opponent Normal Summons a monster: You can banish this card from your GY'), cardText('Odd-Eyes Absolute Dragon', 'If this Xyz Summoned card is sent to the GY: You can')],
      },
      {
        heading: 'Response windows are different',
        body:
          'Your Traps that say "When a monster is Summoned" or "When an opponent\'s monster declares an attack", and hand traps like Ash Blossom ("When a card or effect is activated…"), are not triggers: you use them in that moment or chain them directly to that activation. Once the moment has passed, it is gone.',
        cards: ['Torrential Tribute', 'Magic Cylinder', 'Ash Blossom & Joyous Spring'],
        sources: [scope('§2 "When a monster is Summoned"'), scope('§2 attack window', '"When an opponent\'s monster declares an attack" Traps … are legal only here, at the declaration')],
      },
    ],
    checks: [
      {
        id: 'gs-timing-q1',
        prompt: 'Which effect can miss the timing?',
        options: [
          { id: 'a', text: 'Black Rose Dragon: "When this card is Synchro Summoned: You can…"', correct: true, why: 'Optional "When" trigger.' },
          { id: 'b', text: 'Primite Roar: "If your opponent Normal Summons a monster: You can…"', correct: false, why: '"If" never misses the timing.' },
          { id: 'c', text: 'Odd-Eyes Absolute Dragon: "If this Xyz Summoned card is sent to the GY: You can…"', correct: false, why: '"If" never misses the timing.' },
        ],
        sources: [digest('Chains and speed')],
      },
      {
        id: 'gs-timing-q2',
        prompt: 'The opponent activated a search; you did nothing and it resolved. Can you now activate Ash Blossom to negate that search?',
        options: [
          { id: 'a', text: 'No: Ash must be chained to the activation it negates.', correct: true, why: '"When a card or effect is activated…": the window was that chain.' },
          { id: 'b', text: 'Yes, any time later that turn.', correct: false, why: 'The activation is over; there is nothing left to negate.' },
        ],
        sources: [cardText('Ash Blossom & Joyous Spring', 'When a card or effect is activated that includes any of these effects (Quick Effect)')],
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
          'Solemn Judgment (theirs): the card or effect is treated as never activated. Its cost is still paid.',
        cards: ['Solemn Judgment'],
        sources: [digest('Chains and speed', 'Negating an **activation** means the card/effect never activated')],
      },
      {
        heading: 'Negate the effect',
        body:
          'Ash Blossom: the card or effect was activated (its once-per-turn is used) but does nothing.\n\nThis difference matters against Magical Meltdown (M8): it makes their Fusion activations impossible to negate, but effect negation such as Ash still works where it applies.',
        cards: ['Ash Blossom & Joyous Spring', 'Magical Meltdown'],
        sources: [
          digest('Chains and speed', 'Negating an **effect** means it activated (counts for "once per turn") but does nothing.'),
          qa('23472', 'red-team S2_notes_real.md', 'Meltdown only protects activations'),
        ],
      },
      {
        heading: 'Negate a monster\'s effects',
        body:
          'Infinite Impermanence, Effect Veiler, Primite Drillbeam, Dark Ruler No More: they switch off a face-up card\'s effects. Chained to that monster\'s activated effect, the effect is negated if the monster is still face-up when it resolves.\n\nThey do nothing if the monster left the field as a cost (Raye, Aiwass). And they also switch off continuous effects, which the first two kinds cannot touch.',
        cards: ['Infinite Impermanence', 'Primite Drillbeam', 'Dark Ruler No More'],
        sources: [
          faq('11105', 'triage_b.md R7', 'An effect is not performed if its monster is face-up and negated at resolution'),
          metaMap('M8_map §5 CP2'),
        ],
      },
    ],
    checks: [
      {
        id: 'gs-neg-q1',
        prompt: 'You control Number 41: Bagooska in Defense Position (its lock is a continuous effect). Which of the opponent\'s cards could switch that lock off?',
        options: [
          { id: 'a', text: 'Infinite Impermanence targeting Bagooska.', correct: true, why: 'Negating the monster\'s effects switches off a continuous effect.' },
          { id: 'b', text: 'Ash Blossom & Joyous Spring.', correct: false, why: 'Ash negates an activated effect; Bagooska\'s lock is never activated.' },
          { id: 'c', text: 'Solemn Judgment, once Bagooska is already on the field.', correct: false, why: 'Judgment negates Summons and Spell/Trap activations. Once Bagooska is out, there is nothing to negate.' },
        ],
        sources: [cardText('Infinite Impermanence'), cardText('Number 41: Bagooska the Terribly Tired Tapir'), digest('Effect types that matter for anti-meta play', 'they are not activated, so they cannot be negated by "negate the activation"')],
      },
      {
        id: 'gs-neg-q2',
        prompt: 'Aiwass, Divine Spirit of the Law banishes itself from the field to search. Which of your cards can stop the search?',
        options: [
          { id: 'a', text: 'Ash Blossom & Joyous Spring.', correct: true, why: 'It negates the effect; it does not need Aiwass on the field.' },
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
          'Black Luster Soldier and Magician of Dark Chaos (M1) ignore your activated effects unless they target them. Primite Drillbeam, Magic Cylinder, Infinite Impermanence and Eldlich target, so they work. Torrential Tribute, Bottomless Trap Hole, Storming Mirror Force and Dark Ruler No More do not, so these bosses shrug them off.',
        cards: ['Black Luster Soldier - Soldier of Light and Darkness', 'Magician of Dark Chaos - Black Chaos', 'Primite Drillbeam', 'Storming Mirror Force'],
        sources: [cardText('Magician of Dark Chaos - Black Chaos', "Unaffected by your opponent's activated effects, unless they target this card")],
      },
      {
        heading: 'Unaffected by everything you activate',
        body: 'Black Chaos, while its controller has a Ritual Spell in the GY, is unaffected by all your activated effects, targeting or not. Answer its Summon before the Ritual Spell reaches their GY, or beat it in battle.',
        cards: ['Black Chaos'],
        sources: [cardText('Black Chaos', "While you have a Ritual Spell in your GY, this card is unaffected by your opponent's activated effects."), metaMap('M1_map §5 choke 8')],
      },
      {
        heading: 'Protection covers only what it names',
        body:
          '"Cannot be destroyed" does not stop banish, bounce, Tribute, being sent to the GY or being used as material. Your Eldlich sends to the GY; Drillbeam banishes; Storming Mirror Force returns to the hand. Their protection words decide which of those you pick.',
        cards: ['Eldlich the Golden Lord', 'Primite Drillbeam', 'Storming Mirror Force'],
        sources: [digest('Effect types that matter for anti-meta play', '"cannot be destroyed" does not stop banish/bounce/send/tribute.')],
      },
    ],
    checks: [
      {
        id: 'gs-tgt-q1',
        prompt: 'The opponent controls Black Luster Soldier - Soldier of Light and Darkness (no other effects apply). Which of your effects can remove it? (Pick all that apply.)',
        multi: true,
        options: [
          { id: 'a', text: 'Primite Drillbeam (negate and banish).', correct: true, why: 'It targets, so BLS is affected.' },
          { id: 'b', text: 'Eldlich the Golden Lord\'s hand effect (send to the GY).', correct: true, why: 'It targets, and sending is not destruction.' },
          { id: 'c', text: 'Torrential Tribute.', correct: false, why: 'Non-targeting activated effect: BLS is unaffected.' },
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
        you: { lp: 8000, hand: ['Primite Drillbeam', 'La Jinn the Mystical Genie of the Lamp', 'Primite Lordly Lode', 'Torrential Tribute', 'Infinite Impermanence', 'Call of the Haunted'] },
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
        note: 'Going second, your first turn. Reveal La Jinn (a Normal Monster) to activate Drillbeam.',
      },
      learnerTask: 'Activate Primite Drillbeam (reveal La Jinn) on the best target.',
      expected: [
        { card: 'Primite Drillbeam', action: 'Target Magician of Dark Chaos - Black Chaos', grade: 'optimal', why: 'Targeting gets through its "unaffected unless targeted" clause. Removing it also ends its protection of their Spells/Traps.' },
        { card: 'Primite Drillbeam', action: 'Target Black Chaos', grade: 'wrong', why: 'With LaDR in their GY, Black Chaos is unaffected by your activated effects: nothing happens.' },
        { card: 'Primite Drillbeam', action: 'Target Mind Shuffle', grade: 'suboptimal', why: 'MoDC stops your effects from banishing their Spells/Traps, so it is negated but stays on the field.' },
      ],
      debrief: 'Check each protection word before you choose a target. Black Chaos had to be answered when it was Summoned, before the Ritual Spell was in their GY. (In a real game, if they hold Black Luster Soldier, Mind Shuffle\'s swap can return MoDC to the hand in response to Drillbeam: their hand here holds no Ritual monster.)',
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
          'Bagooska\'s Defense lock, Primite Lordly Lode\'s ATK boost, Mask of Restrict: they apply while the card is face-up. There is no activation to chain to or negate.\n\n"Unaffected by activated effects" does not help against them: Black Luster Soldier still goes to Defense Position under Bagooska. A lock on what players can activate binds the player, so even an immune monster\'s controller is stopped.',
        cards: ['Number 41: Bagooska the Terribly Tired Tapir', 'Primite Lordly Lode', 'Mask of Restrict'],
        sources: [
          digest('Effect types that matter for anti-meta play', 'they are not activated, so they cannot be negated by "negate the activation" — only by effect negation or removal.'),
          faq('8230', 'triage_b.md R6', '"Cannot activate" applies to players, so even immune monsters can\'t activate.'),
          metaMap('M1_map §6 (h)', '"Unaffected by activated effects" does not stop continuous negation.'),
        ],
      },
      {
        heading: 'Card activation vs effect of a face-up card',
        body:
          'Activating a Spell/Trap Card (placing it face-up) is a card activation. Using an effect of a Continuous or Field Spell/Trap that is already face-up (Mind Shuffle\'s search, your Lordly Lode\'s Summon) is only an effect activation.\n\nCards that answer "a Spell/Trap Card is activated" (their Solemn Judgment, your Paleozoic Olenoides\' GY effect) see card activations only. Ash Blossom ("a card or effect is activated") sees both.',
        cards: ['Mind Shuffle', 'Primite Lordly Lode', 'Solemn Judgment', 'Paleozoic Olenoides'],
        sources: [
          faq('10962', 'triage_b.md R11', 'It cannot answer a face-up Continuous Spell/Trap\'s effect (for example Mind Shuffle\'s search).'),
          cardText('Paleozoic Olenoides', 'when a Trap Card is activated while this card is in your Graveyard'),
          cardText('Solemn Judgment', 'a Spell/Trap Card is activated'),
        ],
      },
      {
        heading: 'Placed is not activated',
        body: 'Some cards put a Continuous Spell/Trap face-up without activating it: Black Chaos places Mind Shuffle, Elfnote Tinia places Welcome Home, Blitzclique - Breakaway places Alternator. Nothing that answers an activation can respond to that.',
        cards: ['Black Chaos', 'Elfnote Tinia', 'Blitzclique - Breakaway'],
        sources: [metaMap('M1_map §3', 'place Mind Shuffle face-up from the Deck, which is not an activation'), metaMap('M3_map §5 choke 7', 'placement isn\'t adding/SS')],
      },
    ],
    checks: [
      {
        id: 'gs-cont-q1',
        prompt: 'Paleozoic Olenoides is in your GY. Which of these let it Special Summon itself? (Pick all that apply.)',
        multi: true,
        options: [
          { id: 'a', text: 'You activate a Set Torrential Tribute.', correct: true, why: 'A Trap Card activation.' },
          { id: 'b', text: 'You activate Call of the Haunted.', correct: true, why: 'A Trap Card activation (Continuous Traps count).' },
          { id: 'c', text: 'Their face-up Mind Shuffle uses its search.', correct: false, why: 'An effect of a face-up Trap, not a Trap Card activation.' },
          { id: 'd', text: 'Black Chaos places Mind Shuffle face-up.', correct: false, why: 'Placed, not activated.' },
        ],
        sources: [cardText('Paleozoic Olenoides'), cardText('Mind Shuffle'), metaMap('M1_map §3')],
      },
      {
        id: 'gs-cont-q2',
        prompt: 'Your Bagooska is in face-up Defense Position. They Ritual Summon Black Luster Soldier ("unaffected by your opponent\'s activated effects") in Attack Position. What happens?',
        options: [
          { id: 'a', text: 'BLS is changed to Defense Position, and its activated effects are negated while it is in Defense.', correct: true, why: 'Bagooska\'s lock is a continuous effect, not an activated one: BLS\'s protection does not cover it.' },
          { id: 'b', text: 'Nothing: BLS is unaffected by your effects.', correct: false, why: 'Only by activated ones.' },
        ],
        sources: [cardText('Number 41: Bagooska the Terribly Tired Tapir'), cardText('Black Luster Soldier - Soldier of Light and Darkness'), metaMap('M1_map §6 (h)')],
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
          'After an attack is declared, you get a window in the Battle Step. "When an opponent\'s monster declares an attack" Traps (Storming Mirror Force, Magic Cylinder) belong right here.\n\nIf a new monster appears on your side before the Damage Step (Call of the Haunted, or Paleozoic Olenoides jumping out of your GY), the attack is "replayed": they may attack again with that monster, pick another target, or stop.',
        cards: ['Storming Mirror Force', 'Magic Cylinder', 'Call of the Haunted', 'Paleozoic Olenoides'],
        sources: [rulebook('Replay Rules during the Battle Step'), scope('§3 Replay')],
      },
      {
        heading: 'The Damage Step is narrow',
        body:
          'In the Damage Step you can only activate Counter Traps and cards that directly change ATK/DEF (or cards that say they work there), and only until damage calculation starts. Infinite Impermanence, Book of Moon and Primite Roar cannot be used there.',
        cards: ['Infinite Impermanence', 'Book of Moon', 'Primite Roar'],
        sources: [
          rulebook('Damage Step Rules', 'During the Damage Step, you can only activate Counter Trap Cards, or cards with effects that directly change a monster\'s ATK or DEF.'),
          digest('Effect types that matter for anti-meta play', 'Damage step: only Counter Traps and effects that directly modify ATK/DEF, or explicitly say they can be used in the Damage Step, can be activated then.'),
        ],
      },
      {
        heading: 'Pick the position, when the card lets you',
        body:
          'A Special Summoned monster goes face-up in Attack or Defense Position, your choice, unless the card says otherwise. Your cards often say: Lordly Lode and Primite Roar Summon in Defense Position; Call of the Haunted in Attack Position. Eldlich lets you choose.',
        cards: ['Primite Lordly Lode', 'Call of the Haunted', 'Eldlich the Golden Lord'],
        sources: [rulebook('Special Summon', 'Unless otherwise specified, a Special Summoned monster is played onto the field in your choice of face-up Attack Position or face-up Defense Position.'), cardText('Call of the Haunted', 'Special Summon that target in Attack Position')],
      },
    ],
    checks: [
      {
        id: 'gs-battle-q1',
        prompt: 'The opponent declares an attack. Which of your Set Traps (Set last turn) can you activate right now, in the Battle Step?',
        options: [
          { id: 'a', text: 'Magic Cylinder.', correct: true, why: 'It is made for this moment: "When an opponent\'s monster declares an attack".' },
          { id: 'b', text: 'Bottomless Trap Hole.', correct: false, why: 'It needs a monster that was just Summoned; an attack is not a Summon.' },
        ],
        sources: [cardText('Magic Cylinder'), cardText('Bottomless Trap Hole')],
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
      title: 'A blocker in the Battle Step',
      board: {
        turn: 2,
        turnPlayer: 'opp',
        phase: 'main1',
        you: {
          lp: 8000,
          spellTraps: [
            { card: 'Call of the Haunted', zone: 'S1', faceUp: false },
            { card: 'Infinite Impermanence', zone: 'S2', faceUp: false },
          ],
          gy: ['Dark Magician'],
        },
        opp: {
          lp: 8000,
          handHidden: 2,
          monsters: [{ card: 'Diabellstar the Black Witch', zone: 'M3', position: 'atk', summonedBy: 'special' }],
        },
        note: 'You control no monsters. Dark Magician is in your GY. Your Traps were Set on your previous turn.',
      },
      trigger: { by: 'opp', card: 'Diabellstar the Black Witch', action: 'goes to the Battle Phase and declares a direct attack with Diabellstar (2500).', tags: ['attack'] },
      learnerTask: 'Save your LP.',
      expected: [
        {
          card: 'Call of the Haunted',
          action: 'Revive Dark Magician (Attack Position, 2500)',
          grade: 'optimal',
          why: 'A new monster appears, so the attack is replayed: a direct attack is no longer possible, and attacking into Dark Magician would destroy both.',
        },
        { card: 'Infinite Impermanence', action: 'Negate Diabellstar', grade: 'suboptimal', why: 'Its effects are negated, but its attack goes on: you still take 2500.' },
        { action: 'Take 2500', grade: 'wrong', why: 'You had a free blocker.' },
      ],
      debrief: 'A monster that appears in the Battle Step changes the attack: the replay rule. Call of the Haunted works at any time you could activate a Trap.',
      sources: [rulebook('Replay Rules during the Battle Step'), cardText('Call of the Haunted')],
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
          'Game 1 decks are built to beat everything, so they are full of generic hand traps. After game 1, your opponent knows you are a trap deck. Expect Harpie\'s Feather Duster, Lightning Storm, Evenly Matched and Pot of Sloth from them.\n\nYou bring cards that hit their deck specifically: Mask of Restrict against Rituals, Effect Veiler against monster effects, Galaxy Cyclone and Mystical Space Typhoon against Spells/Traps, D.D. Crow against the GY.',
        cards: ["Harpie's Feather Duster", 'Lightning Storm', 'Evenly Matched', 'Pot of Sloth', 'Mask of Restrict', 'Effect Veiler'],
        sources: [metaMap('M1_map §8, M2_map §8, M3_map §8', 'Against stun, floodgate or control decks … Side in: Harpie\'s Feather Duster … Evenly Matched'), guide('Side deck')],
      },
      {
        heading: 'First or second?',
        body: 'Going first you build the Bagooska lock and Set your Traps before they act: that is this deck\'s natural choice. Going second, your hand traps, Dark Ruler No More, Drillbeam and Eldlich carry the first turn.',
        sources: [guide('How a turn goes')],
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
        prompt: 'You side in 2 Effect Veiler. What else must you do?',
        options: [
          { id: 'a', text: 'Take 2 cards out of your Main Deck and put them in your Side Deck.', correct: true, why: 'Your Side Deck count must stay the same.' },
          { id: 'b', text: 'Nothing: your Main Deck can go up to 42.', correct: false, why: 'The Side Deck must keep its number of cards, so every card in needs a card out.' },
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
