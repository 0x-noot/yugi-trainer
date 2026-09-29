import type { Puzzle, ChoicePuzzle, InteractivePuzzle } from './types';
import type { PolicyRule } from '../opponents/policies';
import type { GameState } from '../engine/types';
import { getCard } from '../cards';
import { GOTCHA_PUZZLES } from './gotcha';

/**
 * The Gym's puzzle book: four Primite Traps warm-ups (Stage 1 placeholders, written directly on the engine) followed by
 * the Gotcha Gym (src/puzzles/gotcha.ts, built from src/content/gotchaSpecs.ts; its Odion-era specs are gated out until
 * the Stage 2 rewrite).
 */
const CH = (p: Omit<ChoicePuzzle, 'kind'>): ChoicePuzzle => ({ kind: 'choice', ...p });
const IN = (p: Omit<InteractivePuzzle, 'kind'>): InteractivePuzzle => ({ kind: 'interactive', ...p });
const won = (s: GameState) => s.result?.winner === 0;
const banished = (s: GameState, p: 0 | 1, name: string) => s.players[p].banished.some((u) => getCard(s.cards[u].cardId).name === name);
/** Opponent rule: play the first legal move whose label contains `label`. */
const doMove = (id: string, label: string): PolicyRule => ({ id, once: true, pick: (_s, moves) => moves.find((m) => m.label.includes(label)) ?? null });
const FILL = { main: ['gemini-elf', 'gemini-elf', 'gil-garth'] };

const SEEDS: Puzzle[] = [
  CH({ id: 'seed-starter', title: 'Going first: what do you play first?', category: 'card-recognition', book: 'Opening Hands', stars: 1, rating: 600, skills: ['turn1-set', 'card-recognition'], tags: ['Primite', 'starter', 'seed'], seconds: 20,
    showHand: ['primite-lordly-lode', 'gil-garth', 'torrential-tribute', 'bottomless-trap-hole', 'ash-blossom-and-joyous-spring'], prompt: 'You go first with this hand. Which card do you play first?',
    options: [
      { text: 'Primite Lordly Lode', cardId: 'primite-lordly-lode', grade: 'optimal', why: 'It searches a "Primite" card on activation, then Special Summons a Normal Monster from your Deck: your whole turn starts here.' },
      { text: 'Torrential Tribute', cardId: 'torrential-tribute', grade: 'wrong', why: 'A Trap cannot be activated the turn you Set it. Set it at the end of your turn.' },
      { text: 'Gil Garth', cardId: 'gil-garth', grade: 'wrong', why: 'Normal Summon it after Lode, so the two Level 4s make an Xyz Monster.' },
      { text: 'Ash Blossom', cardId: 'ash-blossom-and-joyous-spring', grade: 'wrong', why: 'A hand trap: it waits for the opponent\'s search.' },
    ],
    explanation: 'Primite Lordly Lode is the engine: search, Summon a Normal Monster, then build your Rank 4 and Set your Traps.' }),
  IN({ id: 'seed-bottomless', title: 'They Summon Black Chaos by its own procedure', category: 'summon-negation', book: 'Summon Negation', stars: 2, rating: 850, skills: ['rules'], tags: ['Primite', 'Bottomless Trap Hole', 'seed'], seconds: 30,
    scenario: { turn: 2, turnPlayer: 1, me: { spells: [{ id: 'bottomless-trap-hole', faceUp: false }] }, opp: { hand: ['black-chaos', 'magician-of-dark-chaos-black-chaos'], fillDeck: FILL } },
    policy: [doMove('black-chaos', ': Black Chaos')],
    prompt: 'Your opponent Special Summons Black Chaos (3000 ATK) by its own procedure. No Chain was started. What do you do?', goalText: 'Black Chaos ends banished.',
    goal: (s) => banished(s, 1, 'Black Chaos'), par: 1, solution: [{ label: 'Bottomless Trap Hole (Set)' }],
    explanation: 'The Summon succeeded, so Bottomless Trap Hole can be activated right after it: destroy it, then banish it. (With a Ritual Spell in their GY, Black Chaos would be unaffected.)' }),
  IN({ id: 'seed-cylinder', title: 'Dark Magician attacks directly', category: 'chain', book: 'Chains', stars: 2, rating: 900, skills: ['rules', 'chain-resolution'], tags: ['Primite', 'Magic Cylinder', 'seed'], seconds: 30,
    scenario: { turn: 2, turnPlayer: 1, phase: 'battle', me: { spells: [{ id: 'magic-cylinder', faceUp: false }] }, opp: { field: [{ id: 'dark-magician' }], fillDeck: FILL } },
    policy: [doMove('attack', 'Dark Magician attacks directly')],
    prompt: 'Their Dark Magician (2500 ATK) declares a direct attack.', goalText: 'You take no damage and they take 2500.',
    goal: (s) => s.players[0].lp === 8000 && s.players[1].lp === 5500, par: 1, solution: [{ label: 'Magic Cylinder (Set)', picks: ['Dark Magician'] }],
    explanation: 'Magic Cylinder answers the attack declaration: it negates the attack and inflicts damage equal to the attacker\'s ATK.' }),
  IN({ id: 'seed-lethal', title: 'Lordly Lode lethal: 3300 LP', category: 'lethal', book: 'Lethal', stars: 1, rating: 650, skills: ['lethal'], tags: ['Primite', 'lethal', 'seed'], seconds: 20,
    scenario: { turn: 3, me: { field: [{ id: 'odd-eyes-arc-pendulum-dragon' }], spells: [{ id: 'primite-lordly-lode' }], gy: ['gemini-elf', 'gil-garth'] }, opp: { lp: 3300, fillDeck: FILL } },
    prompt: 'They have no monsters and 3300 LP. Your GY holds Gemini Elf and Gil Garth.', goalText: 'Win the Duel.', goal: won, par: 2,
    solution: [{ label: 'Go to Battle Phase' }, { label: 'Odd-Eyes Arc Pendulum Dragon attacks directly' }],
    explanation: 'Lordly Lode gives your Normal Monsters 300 ATK per Normal Monster with a different name in your GY: 2700 + 600 = 3300.' }),
];
/** Every puzzle of the Gym: warm-ups + Gotcha Gym. */
export const CURATED: Puzzle[] = [...SEEDS, ...GOTCHA_PUZZLES];
const BY_ID = new Map(CURATED.map((p) => [p.id, p]));
export const puzzleById = (id: string) => BY_ID.get(id);
