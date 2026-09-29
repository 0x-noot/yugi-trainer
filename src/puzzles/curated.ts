import type { Puzzle, ChoicePuzzle, InteractivePuzzle } from './types';
import type { PolicyRule } from '../opponents/policies';
import type { GameState } from '../engine/types';
import { getCard } from '../cards';
import { currentAtk } from '../engine/state';
import { GOTCHA_PUZZLES } from './gotcha';

/**
 * The Gym's puzzle book: the Primite Traps warm-ups below (written directly on the engine: interactive tables replayed by
 * curated.test.ts, and card-knowledge choices) followed by the Gotcha Gym (src/puzzles/gotcha.ts, built from
 * src/content/gotchaSpecs.ts).
 */
const CH = (p: Omit<ChoicePuzzle, 'kind'>): ChoicePuzzle => ({ kind: 'choice', ...p });
const IN = (p: Omit<InteractivePuzzle, 'kind'>): InteractivePuzzle => ({ kind: 'interactive', ...p });
const won = (s: GameState) => s.result?.winner === 0;
const zoneNames = (s: GameState, p: 0 | 1, zone: 'banished' | 'gy' | 'hand') => s.players[p][zone].map((u) => getCard(s.cards[u].cardId).name);
const banished = (s: GameState, p: 0 | 1, name: string) => zoneNames(s, p, 'banished').includes(name);
const onField = (s: GameState, p: 0 | 1, name: string) => [...s.players[p].mmz, ...s.emz].some((u) => !!u && s.cards[u].controller === p && getCard(s.cards[u].cardId).name === name);
const fieldCard = (s: GameState, p: 0 | 1, name: string) => { const u = [...s.players[p].mmz, ...s.emz].find((x) => !!x && s.cards[x].controller === p && getCard(s.cards[x].cardId).name === name); return u ? s.cards[u] : undefined; };
const monsterCount = (s: GameState, p: 0 | 1) => [...s.players[p].mmz, ...s.emz].filter((u) => !!u && s.cards[u].controller === p).length;
/** Opponent rule: play the first legal move whose label contains `label`. */
const doMove = (id: string, label: string): PolicyRule => ({ id, once: true, pick: (_s, moves) => moves.find((m) => m.label.includes(label)) ?? null });
const FILL = { main: ['gemini-elf', 'gemini-elf', 'gil-garth'] };

const SEEDS: Puzzle[] = [
  // ------------------------------------------------------------------------------------------ Primite basics
  CH({ id: 'seed-starter', title: 'Going first: what do you play first?', category: 'card-recognition', book: 'Primite Basics', stars: 1, rating: 600, skills: ['turn1-set', 'card-recognition'], tags: ['Primite', 'starter', 'seed'], seconds: 20,
    showHand: ['primite-lordly-lode', 'gil-garth', 'torrential-tribute', 'bottomless-trap-hole', 'ash-blossom-and-joyous-spring'], prompt: 'You go first with this hand. Which card do you play first?',
    options: [
      { text: 'Primite Lordly Lode', cardId: 'primite-lordly-lode', grade: 'optimal', why: 'It searches a "Primite" card on activation, then Special Summons a Normal Monster from your Deck: your whole turn starts here.' },
      { text: 'Torrential Tribute', cardId: 'torrential-tribute', grade: 'wrong', why: 'A Trap cannot be activated the turn you Set it. Set it at the end of your turn.' },
      { text: 'Gil Garth', cardId: 'gil-garth', grade: 'wrong', why: 'Normal Summon it after Lode, so the two Level 4s make an Xyz Monster.' },
      { text: 'Ash Blossom', cardId: 'ash-blossom-and-joyous-spring', grade: 'wrong', why: 'A hand trap: it waits for the opponent\'s search.' },
    ],
    explanation: 'Primite Lordly Lode is the engine: search, Summon a Normal Monster, then build your Rank 4 and Set your Traps.' }),
  CH({ id: 'seed-pendulum', title: 'Where does Arc Pendulum go?', category: 'pendulum', book: 'Primite Basics', stars: 1, rating: 650, skills: ['rules', 'card-recognition'], tags: ['Primite', 'Pendulum', 'seed'], seconds: 20,
    showHand: ['odd-eyes-arc-pendulum-dragon'], prompt: 'Your Odd-Eyes Arc Pendulum Dragon on the field is destroyed by Dark Hole. Where does it go?',
    options: [
      { text: 'Face-up to your Extra Deck', grade: 'optimal', why: 'A Pendulum Monster Card that would go from the field to the GY is placed face-up on your Extra Deck instead.' },
      { text: 'Your GY', grade: 'wrong', why: 'Not from the field: the Pendulum rule replaces the trip to the GY. (Discarded from the hand, or detached as Xyz Material, it does go to the GY.)' },
      { text: 'Banished', grade: 'wrong', why: 'Nothing banishes it.' },
      { text: 'Back to your hand', grade: 'wrong', why: 'Nothing returns it.' },
    ],
    explanation: 'The Pendulum rule: from the field, destroyed, Tributed or used as Link Material, Arc Pendulum goes face-up to the Extra Deck. It is not in your GY, so Lordly Lode cannot Summon it back from there and it does not count for Lode\'s ATK bonus.' }),
  CH({ id: 'seed-lode-lock', title: 'After Lordly Lode\'s Summon', category: 'cost-vs-effect', book: 'Primite Basics', stars: 2, rating: 800, skills: ['rules', 'deck-engine'], tags: ['Primite', 'Lordly Lode', 'seed'], seconds: 30,
    showHand: ['primite-lordly-lode', 'number-41-bagooska-the-terribly-tired-tapir', 'castel-the-skyblaster-musketeer'], prompt: 'Lordly Lode Summoned Gil Garth; you then Xyz Summon with Gemini Elf. Which of these still works this turn?',
    options: [
      { text: 'Bagooska in Defense Position turning every monster to Defense Position', cardId: 'number-41-bagooska-the-terribly-tired-tapir', grade: 'optimal', why: 'A continuous effect: Lode only stops you from ACTIVATING the effects of Special Summoned monsters.' },
      { text: 'Castel\'s detach 1 (flip a monster face-down)', cardId: 'castel-the-skyblaster-musketeer', grade: 'illegal', why: 'Castel is a Special Summoned monster on the field: you cannot activate its effects this turn.' },
      { text: 'Your opponent cannot activate their Special Summoned monsters\' effects either', grade: 'wrong', why: 'Lode\'s restriction binds only you.' },
    ],
    explanation: 'Primite Lordly Lode: "you cannot activate the effects of Special Summoned monsters on the field this turn". Continuous effects (Bagooska\'s lock) still apply, and your opponent is not restricted.' }),
  IN({ id: 'seed-roar', title: 'Primite Roar on an empty field', category: 'starter-extender', book: 'Primite Basics', stars: 1, rating: 650, skills: ['deck-engine'], tags: ['Primite', 'Primite Roar', 'seed'], seconds: 30,
    scenario: { turn: 3, me: { hand: ['primite-roar'] }, opp: { fillDeck: FILL } },
    prompt: 'You control no monsters. Use Primite Roar to get Gil Garth onto the field.', goalText: 'Gil Garth is on your field.',
    goal: (s) => onField(s, 0, 'Gil Garth'), par: 1, solution: [{ label: 'Primite Roar:', picks: ['Gil Garth', 'Gil Garth', /Main Monster Zone 1/] }],
    explanation: 'Primite Roar: pay 2000 LP and declare a Normal Monster name. Your monsters with that name cannot be destroyed by battle until the end of your opponent\'s turn, then, if you control no monsters, you can Special Summon it from your Deck in Defense Position.' }),
  IN({ id: 'seed-bagooska', title: 'Rank 4 in Defense Position', category: 'xyz', book: 'Bagooska Lock', stars: 1, rating: 700, skills: ['bagooska', 'deck-engine'], tags: ['Primite', 'Bagooska', 'seed'], seconds: 30,
    scenario: { turn: 3, me: { field: [{ id: 'gil-garth' }, { id: 'gemini-elf' }] }, opp: { field: [{ id: 'kewl-tune-reco' }], fillDeck: FILL } },
    prompt: 'Gil Garth and Gemini Elf are on your field. Lock the board.', goalText: 'Bagooska is face-up in Defense Position and their Reco is in Defense Position.',
    goal: (s) => fieldCard(s, 0, 'Number 41: Bagooska the Terribly Tired Tapir')?.position === 'defense' && fieldCard(s, 1, 'Kewl Tune Reco')?.position === 'defense', par: 1,
    solution: [{ label: /Xyz Summon Number 41: Bagooska the Terribly Tired Tapir .*in Defense Position/, picks: [/Main Monster Zone/] }],
    explanation: 'Xyz Summon Bagooska in Defense Position: while it is face-up in Defense Position every monster is changed to Defense Position, and the effects that Defense Position monsters activate are negated.' }),
  CH({ id: 'seed-imperm-hand', title: 'Impermanence from the hand?', category: 'hand-trap-timing', book: 'Hand Traps', stars: 1, rating: 700, skills: ['hand-trap', 'rules'], tags: ['Primite', 'Infinite Impermanence', 'seed'], seconds: 20,
    showHand: ['infinite-impermanence'], prompt: 'Their turn. You control a Set Torrential Tribute and hold Infinite Impermanence. Their Kewl Tune Cue activates its trigger. Can you activate Impermanence from your hand?',
    options: [
      { text: 'No: you control a card', grade: 'optimal', why: '"If you control no cards, you can activate this card from your hand." The Set Torrential counts.' },
      { text: 'Yes: it is a hand trap', grade: 'illegal', why: 'Only while you control no cards. Otherwise it must be Set first (and not the turn it was Set).' },
    ],
    explanation: 'Going second on their first turn you control nothing, so Impermanence works from the hand. Once you have cards on the field, Set it.' }),
  // ------------------------------------------------------------------------------------------ Summon traps
  IN({ id: 'seed-bottomless', title: 'They Summon Black Chaos by its own procedure', category: 'chain', book: 'Summon Traps', stars: 2, rating: 850, skills: ['summon-trap', 'rules'], tags: ['Primite', 'Bottomless Trap Hole', 'seed'], seconds: 30,
    scenario: { turn: 2, turnPlayer: 1, me: { spells: [{ id: 'bottomless-trap-hole', faceUp: false }] }, opp: { hand: ['black-chaos', 'magician-of-dark-chaos-black-chaos'], fillDeck: FILL } },
    policy: [doMove('black-chaos', ': Black Chaos')],
    prompt: 'Your opponent Special Summons Black Chaos (3000 ATK) by its own procedure. No Chain was started. What do you do?', goalText: 'Black Chaos ends banished.',
    goal: (s) => banished(s, 1, 'Black Chaos'), par: 1, solution: [{ label: 'Bottomless Trap Hole (Set)' }],
    explanation: 'The Summon succeeded, so Bottomless Trap Hole can be activated right after it: destroy it, then banish it. (With a Ritual Spell in their GY, Black Chaos would be unaffected.)' }),
  IN({ id: 'seed-torrential', title: 'Torrential after a Normal Summon', category: 'chain', book: 'Summon Traps', stars: 1, rating: 700, skills: ['summon-trap'], tags: ['Primite', 'Torrential Tribute', 'seed'], seconds: 30,
    scenario: { turn: 2, turnPlayer: 1, me: { spells: [{ id: 'torrential-tribute', faceUp: false }] }, opp: { hand: ['opticlops'], field: [{ id: 'dark-magician' }], fillDeck: FILL } },
    policy: [doMove('ns', 'Normal Summon Opticlops')],
    prompt: 'They control Dark Magician and Normal Summon Opticlops.', goalText: 'They control no monsters.',
    goal: (s) => monsterCount(s, 1) === 0, par: 1, solution: [{ label: 'Torrential Tribute (Set)' }],
    explanation: 'Torrential Tribute answers any successful Summon, by either player, and destroys every monster on the field: Dark Magician too.' }),
  // ------------------------------------------------------------------------------------------ Attack traps
  IN({ id: 'seed-cylinder', title: 'Dark Magician attacks directly', category: 'chain', book: 'Attack Traps', stars: 2, rating: 900, skills: ['attack-trap', 'chain-resolution'], tags: ['Primite', 'Magic Cylinder', 'seed'], seconds: 30,
    scenario: { turn: 2, turnPlayer: 1, phase: 'battle', me: { spells: [{ id: 'magic-cylinder', faceUp: false }] }, opp: { field: [{ id: 'dark-magician' }], fillDeck: FILL } },
    policy: [doMove('attack', 'Dark Magician attacks directly')],
    prompt: 'Their Dark Magician (2500 ATK) declares a direct attack.', goalText: 'You take no damage and they take 2500.',
    goal: (s) => s.players[0].lp === 8000 && s.players[1].lp === 5500, par: 1, solution: [{ label: 'Magic Cylinder (Set)', picks: ['Dark Magician'] }],
    explanation: 'Magic Cylinder answers the attack declaration: it negates the attack and inflicts damage equal to the attacker\'s ATK.' }),
  IN({ id: 'seed-smf', title: 'Storming Mirror Force vs a Link Monster', category: 'chain', book: 'Attack Traps', stars: 2, rating: 850, skills: ['attack-trap'], tags: ['Primite', 'Storming Mirror Force', 'seed'], seconds: 30,
    scenario: { turn: 2, turnPlayer: 1, phase: 'battle', me: { spells: [{ id: 'storming-mirror-force', faceUp: false }] }, opp: { field: [{ id: 'accesscode-talker', emz: 0 }, { id: 'opticlops' }], fillDeck: FILL } },
    policy: [doMove('attack', 'Accesscode Talker attacks')],
    prompt: 'Accesscode Talker and Opticlops are in Attack Position. Accesscode Talker attacks.', goalText: 'Their field is empty and Opticlops is in their hand.',
    goal: (s) => monsterCount(s, 1) === 0 && zoneNames(s, 1, 'hand').includes('Opticlops'), par: 1, solution: [{ label: 'Storming Mirror Force (Set)' }],
    explanation: 'Storming Mirror Force returns every Attack Position monster they control to the hand; Extra Deck monsters go back to the Extra Deck.' }),
  IN({ id: 'seed-ring', title: 'Ring of Destruction on their turn', category: 'lethal', book: 'Lethal', stars: 2, rating: 900, skills: ['lethal', 'attack-trap'], tags: ['Primite', 'Ring of Destruction', 'seed'], seconds: 30,
    scenario: { turn: 2, turnPlayer: 1, me: { spells: [{ id: 'ring-of-destruction', faceUp: false }] }, opp: { lp: 1800, field: [{ id: 'gil-garth' }], fillDeck: FILL } },
    policy: [doMove('bp', 'Go to Battle Phase')],
    prompt: 'They have 1800 LP and Gil Garth (1800 ATK). You have 8000 LP. Their Battle Phase starts.', goalText: 'Win the Duel.',
    goal: won, par: 1, solution: [{ label: 'Ring of Destruction (Set)', picks: ['Gil Garth'] }],
    explanation: 'Ring of Destruction: during your opponent\'s turn, destroy a monster whose ATK is at most their LP; you take damage equal to its original ATK, then they take damage equal to the damage you took. With more LP, you win.' }),
  // ------------------------------------------------------------------------------------------ Targeted removal
  IN({ id: 'seed-drillbeam', title: 'Drillbeam targets', category: 'board-breaking', book: 'Targeted Removal', stars: 1, rating: 750, skills: ['drillbeam'], tags: ['Primite', 'Primite Drillbeam', 'seed'], seconds: 30,
    scenario: { turn: 3, me: { hand: ['primite-drillbeam'], field: [{ id: 'gil-garth' }] }, opp: { field: [{ id: 'black-luster-soldier-soldier-of-light-and-darkness', summonKind: 'ritual', special: true }], fillDeck: FILL } },
    prompt: 'Black Luster Soldier is unaffected by your activated effects unless they target it. Remove it.', goalText: 'Black Luster Soldier ends banished.',
    goal: (s) => banished(s, 1, 'Black Luster Soldier - Soldier of Light and Darkness'), par: 1, solution: [{ label: 'Primite Drillbeam:', picks: ['Black Luster Soldier - Soldier of Light and Darkness'] }],
    explanation: 'You control a Normal Monster, so Drillbeam needs no reveal. It targets: negate, then banish.' }),
  IN({ id: 'seed-eldlich', title: 'Eldlich comes back', category: 'resource-recursion', book: 'Targeted Removal', stars: 2, rating: 850, skills: ['deck-engine'], tags: ['Primite', 'Eldlich', 'seed'], seconds: 40,
    scenario: { turn: 3, me: { gy: ['eldlich-the-golden-lord'], spells: [{ id: 'mystical-space-typhoon', faceUp: false }] }, opp: { fillDeck: FILL } },
    prompt: 'Eldlich is in your GY and you control a Set Mystical Space Typhoon. Bring Eldlich back.', goalText: 'Eldlich is on your field with 3500 ATK.',
    goal: (s) => { const c = fieldCard(s, 0, 'Eldlich the Golden Lord'); return !!c && currentAtk(s, c.uid) === 3500; }, par: 1,
    solution: [{ label: 'Eldlich the Golden Lord: Send 1 Spell/Trap you control', picks: ['Mystical Space Typhoon', 'Eldlich the Golden Lord', /Main Monster Zone 1/, 'Attack Position'] }],
    explanation: 'Send a Spell/Trap you control to the GY: Eldlich returns to your hand, then you can Special Summon it. Until the end of your opponent\'s turn it gains 1000 ATK/DEF and cannot be destroyed by card effects. (Never send a Call of the Haunted that holds a monster.)' }),
  IN({ id: 'seed-castel', title: 'Castel sends it back', category: 'board-breaking', book: 'Targeted Removal', stars: 2, rating: 850, skills: ['drillbeam'], tags: ['Primite', 'Castel', 'seed'], seconds: 30,
    scenario: { turn: 3, me: { field: [{ id: 'castel-the-skyblaster-musketeer', materials: ['gil-garth', 'opticlops'] }] }, opp: { field: [{ id: 'accesscode-talker', emz: 0 }], fillDeck: FILL } },
    prompt: 'Accesscode Talker is their only monster. Get rid of it for good.', goalText: 'Accesscode Talker is back in their Extra Deck.',
    goal: (s) => monsterCount(s, 1) === 0 && s.players[1].extra.some((u) => s.cards[u].cardId === 'accesscode-talker'), par: 1,
    solution: [{ label: 'Castel, the Skyblaster Musketeer: Detach 2', picks: ['Accesscode Talker'] }],
    explanation: 'Castel\'s detach-2 effect shuffles a face-up card into the Deck; an Extra Deck monster goes back to the Extra Deck. It targets, and it is not destruction.' }),
  // ------------------------------------------------------------------------------------------ Lethal
  IN({ id: 'seed-lethal', title: 'Lordly Lode lethal: 3300 LP', category: 'lethal', book: 'Lethal', stars: 1, rating: 650, skills: ['lethal'], tags: ['Primite', 'lethal', 'seed'], seconds: 20,
    scenario: { turn: 3, me: { field: [{ id: 'odd-eyes-arc-pendulum-dragon' }], spells: [{ id: 'primite-lordly-lode' }], gy: ['gemini-elf', 'gil-garth'] }, opp: { lp: 3300, fillDeck: FILL } },
    prompt: 'They have no monsters and 3300 LP. Your GY holds Gemini Elf and Gil Garth.', goalText: 'Win the Duel.', goal: won, par: 2,
    solution: [{ label: 'Go to Battle Phase' }, { label: 'Odd-Eyes Arc Pendulum Dragon attacks directly' }],
    explanation: 'Lordly Lode gives your Normal Monsters 300 ATK per Normal Monster with a different name in your GY: 2700 + 600 = 3300.' }),
  IN({ id: 'seed-coth', title: 'Call of the Haunted for the last hit', category: 'lethal', book: 'Lethal', stars: 2, rating: 800, skills: ['lethal', 'deck-engine'], tags: ['Primite', 'Call of the Haunted', 'seed'], seconds: 30,
    scenario: { turn: 3, me: { field: [{ id: 'gil-garth' }], spells: [{ id: 'call-of-the-haunted', faceUp: false }], gy: ['dark-magician'] }, opp: { lp: 4300, fillDeck: FILL } },
    prompt: 'They have no monsters and 4300 LP. You control Gil Garth (1800) and a Call of the Haunted Set last turn; Dark Magician is in your GY.', goalText: 'Win the Duel.', goal: won, par: 3,
    solution: [{ label: 'Call of the Haunted (Set)', picks: ['Dark Magician', /Main Monster Zone/] }, { label: 'Go to Battle Phase' }, { label: 'Gil Garth attacks directly' }, { label: 'Dark Magician attacks directly' }],
    explanation: 'Call of the Haunted Special Summons in Attack Position, so the revived monster can attack this turn: 1800 + 2500 = 4300.' }),
];
/** Every puzzle of the Gym: warm-ups + Gotcha Gym. */
export const CURATED: Puzzle[] = [...SEEDS, ...GOTCHA_PUZZLES];
const BY_ID = new Map(CURATED.map((p) => [p.id, p]));
export const puzzleById = (id: string) => BY_ID.get(id);
