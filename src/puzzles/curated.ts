import type { Puzzle, ChoicePuzzle, InteractivePuzzle } from './types';
import type { PolicyRule } from '../opponents/policies';
import type { GameState } from '../engine/types';
import { getCard } from '../cards';
import { GOTCHA_PUZZLES } from './gotcha';

/**
 * The Gym's puzzle book: four Odion Fundamentals warm-ups (Stage 1 seeds, written directly on the engine) followed by
 * the Gotcha Gym (src/puzzles/gotcha.ts, built from src/content/gotchaSpecs.ts).
 */
const CH = (p: Omit<ChoicePuzzle, 'kind'>): ChoicePuzzle => ({ kind: 'choice', ...p });
const IN = (p: Omit<InteractivePuzzle, 'kind'>): InteractivePuzzle => ({ kind: 'interactive', ...p });
const won = (s: GameState) => s.result?.winner === 0;
const inGY = (s: GameState, p: 0 | 1, name: string) => s.players[p].gy.some((u) => getCard(s.cards[u].cardId).name === name);
/** Opponent rule: play the first legal move whose label contains `label`. */
const doMove = (id: string, label: string): PolicyRule => ({ id, once: true, pick: (_s, moves) => moves.find((m) => m.label.includes(label)) ?? null });

const SEEDS: Puzzle[] = [
  CH({ id: 'seed-starter', title: 'Going first: what do you play first?', category: 'card-recognition', book: 'Odion Fundamentals', stars: 1, rating: 600, skills: ['turn1-set', 'card-recognition'], tags: ['Odion', 'starter', 'seed'], seconds: 20,
    showHand: ['treasures-of-the-kings', 'apophis-the-serpent', 'solemn-warning', 'dominus-impulse', 'ash-blossom-and-joyous-spring'], prompt: 'You go first with this hand. Which card do you play first?',
    options: [
      { text: 'Treasures of the Kings', cardId: 'treasures-of-the-kings', grade: 'optimal', why: 'It Sets an Apophis Trap from your Deck on activation, and once you have 2 Set cards it searches The Man with the Mark.' },
      { text: 'Apophis the Serpent', cardId: 'apophis-the-serpent', grade: 'wrong', why: 'A Trap cannot be activated the turn you Set it. Set it, but play Treasures first.' },
      { text: 'Solemn Warning', cardId: 'solemn-warning', grade: 'wrong', why: 'Interaction: Set it and keep 2000 LP for their key Summon.' },
      { text: 'Ash Blossom', cardId: 'ash-blossom-and-joyous-spring', grade: 'wrong', why: 'A hand trap: it waits for the opponent\'s search.' },
    ],
    explanation: 'Treasures of the Kings is the engine: it becomes "Temple of the Kings", Sets an Apophis Trap and fetches The Man with the Mark.' }),
  IN({ id: 'seed-warning', title: 'They Tribute 2 serpents for a boss', category: 'summon-negation', book: 'Summon Negation', stars: 2, rating: 850, skills: ['impulse-vs-warning', 'rules'], tags: ['Odion', 'Solemn Warning', 'seed'], seconds: 30,
    scenario: { turn: 2, turnPlayer: 1, me: { spells: [{ id: 'solemn-warning', faceUp: false }] }, opp: { field: [{ id: 'apophis-the-serpent', asTrapMonster: true }, { id: 'apophis-the-swamp-deity', asTrapMonster: true }], extra: ['divine-serpent-apophis'], fillDeck: { main: ['gemini-elf', 'gemini-elf', 'angel-trumpeter'] } } },
    policy: [doMove('divine', 'Tributing 2 "Apophis" monsters')],
    prompt: 'Your opponent Tributes 2 Apophis monsters to Special Summon Divine Serpent Apophis. No Chain was started. Can you stop it?', goalText: 'Divine Serpent Apophis ends in their GY.',
    goal: (s) => inGY(s, 1, 'Divine Serpent Apophis'), par: 1, solution: [{ label: 'Solemn Warning (Set)' }],
    explanation: 'A Summon by a card\'s own procedure starts no Chain, but Solemn Warning can negate "a monster that would be Summoned". The Tributes stay paid.' }),
  IN({ id: 'seed-verdict', title: 'Harpie\'s Feather Duster into Verdict', category: 'chain', book: 'Verdict of Anubis', stars: 3, rating: 1000, skills: ['verdict', 'chain-resolution'], tags: ['Odion', 'Verdict of Anubis', 'seed'], seconds: 45,
    scenario: { turn: 2, turnPlayer: 1, me: { spells: [{ id: 'treasures-of-the-kings' }, { id: 'verdict-of-anubis', faceUp: false }, { id: 'solemn-warning', faceUp: false }, { id: 'dominus-purge', faceUp: false }] }, opp: { hand: ['harpies-feather-duster'], field: [{ id: 'divine-serpent-apophis' }, { id: 'gemini-elf' }], fillDeck: { main: ['gemini-elf', 'gemini-elf', 'angel-trumpeter'] } } },
    policy: [doMove('harpies', "Harpie's Feather Duster:")],
    prompt: 'They activate Harpie\'s Feather Duster. You control Temple of the Kings and 3 Set cards.', goalText: 'Their monsters are destroyed and they take damage.',
    goal: (s) => s.players[1].lp < 8000 && s.players[1].mmz.every((u) => u === null), par: 1, solution: [{ label: 'Verdict of Anubis (Set)', picks: [/Yes/] }],
    explanation: 'Verdict of Anubis negates the Spell, then with Temple destroys every monster they control and burns half their original ATK (2800 + 1900 → 2350).' }),
  IN({ id: 'seed-lethal', title: 'Two serpents, 4400 LP', category: 'lethal', book: 'Lethal', stars: 1, rating: 650, skills: ['lethal'], tags: ['Odion', 'lethal', 'seed'], seconds: 20,
    scenario: { turn: 3, me: { field: [{ id: 'divine-serpent-apophis' }, { id: 'apophis-the-serpent', asTrapMonster: true }] }, opp: { lp: 4400, fillDeck: { main: ['gemini-elf', 'gemini-elf'] } } },
    prompt: 'They have no monsters and 4400 LP.', goalText: 'Win the Duel.', goal: won, par: 3,
    solution: [{ label: 'Go to Battle Phase' }, { label: 'Divine Serpent Apophis attacks directly' }, { label: 'Apophis the Serpent attacks directly' }],
    explanation: 'Apophis the Serpent is a 1600 ATK Normal Monster while it is on the field: 2800 + 1600 = 4400.' }),
];
/** Every puzzle of the Gym: warm-ups + Gotcha Gym. */
export const CURATED: Puzzle[] = [...SEEDS, ...GOTCHA_PUZZLES];
const BY_ID = new Map(CURATED.map((p) => [p.id, p]));
export const puzzleById = (id: string) => BY_ID.get(id);
