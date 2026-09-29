/**
 * Core Lines Lab: the three Primite Traps core lines as guided, deterministic sequences on the real engine
 * (docs/PRIMITE_PLAN.md §4 item 3). Every step carries WHAT / WHY / RULE / IF INTERRUPTED for "Explain Why", an
 * objective (assistance level 2) and a checkpoint (level 3). Progress through a line is read from the game state, so any
 * legal order that reaches the same position counts.
 *
 *   (a) first   — going first: Lode → declare Gil Garth → Normal Summon Gemini Elf → Bagooska in Defense → Set Traps.
 *   (b) second  — going second: Lode (add Roar) → Roar Summons Arc Pendulum → Drillbeam their boss (no reveal) → Lode
 *                 Summons a second Arc Pendulum → Rank 7 in Attack Position → attack. (Lode and Roar Summon in Defense
 *                 Position, so the Arc Pendulums themselves cannot attack that turn: the Rank 7 does.)
 *   (c) eldlich — removal from the hand, then the GY return as a 3500 that cannot be destroyed by card effects.
 *
 * Assistance levels (same as the old Combo Lab): 1 Watch me / do it with me · 2 Objectives only ·
 * 3 Strategic checkpoints · 4 No hints (checkride: goal reached with ≤1 hint and no illegal attempt).
 */
import '../engine';
import type { GameState } from '../engine/types';
import { currentAtk } from '../engine/state';
import { buildBoard, cardIdOf } from '../puzzles/board';
import { count, has, setCards, lp, type EngineDrill, type Pick, type SolutionStep } from '../puzzles/drill';

export interface LineStep {
  id: string;
  /** Level 3 checkpoint this step belongs to. */
  checkpoint: string;
  /** Level 2: the objective in words. */
  objective: string;
  what: string;
  why: string;
  rule?: string;
  ifInterrupted?: string;
  /** Level 1: the legal move to highlight, and the prompt answers. */
  move: string | RegExp;
  picks?: Pick[];
  /** Words for the prompt answers (hint text). */
  pickHint?: string;
  done: (s: GameState) => boolean;
}
export interface CoreLine {
  id: 'first' | 'second' | 'eldlich';
  title: string;
  when: string;
  summary: string;
  drill: EngineDrill;
  steps: LineStep[];
  goal: (s: GameState) => boolean;
  goalText: string;
}
export const LEVELS: { n: 1 | 2 | 3 | 4; title: string; desc: string }[] = [
  { n: 1, title: 'Watch me / Do it with me', desc: 'Every action highlighted, with Explain Why at every step.' },
  { n: 2, title: 'Objectives only', desc: 'The coach names the goal of each step; you find the action.' },
  { n: 3, title: 'Strategic checkpoints', desc: 'Only the big milestones.' },
  { n: 4, title: 'No hints (checkride)', desc: 'Reach the end board with at most 1 hint and no illegal attempts.' },
];

const BLS = 'Black Luster Soldier - Soldier of Light and Darkness';
const ARC = 'Odd-Eyes Arc Pendulum Dragon';
const BAGOOSKA = 'Number 41: Bagooska the Terribly Tired Tapir';
const ABSOLUTE = 'Odd-Eyes Absolute Dragon';
const ELDLICH = 'Eldlich the Golden Lord';
const onField = (name: string) => (s: GameState) => has(s, 0, 'monsters', name);
const isSet = (name: string) => (s: GameState) => setCards(s, 0).includes(name);
const inHandOrSet = (name: string) => (s: GameState) => has(s, 0, 'hand', name) || setCards(s, 0).includes(name);
/** Your face-up monster with this name (first match). */
const myMonster = (s: GameState, name: string) => {
  const id = cardIdOf(name);
  return [...s.players[0].mmz, ...s.emz].map((u) => (u ? s.cards[u] : null)).find((c) => !!c && c.controller === 0 && c.cardId === id && c.faceUp) ?? null;
};
const bagooskaLocked = (s: GameState) => myMonster(s, BAGOOSKA)?.position === 'defense';
const lineDrill = (id: string, title: string, build: () => GameState, extra: Partial<EngineDrill> = {}): EngineDrill => ({
  id: `line-${id}`, title, prompt: title, task: 'Follow the line.', build, outcomes: [], solution: [], complete: 'result', ...extra,
});

// ================================================================================================= line a: going first
const FIRST: CoreLine = {
  id: 'first', title: 'Going first: the Bagooska lock', when: 'Turn 1, going first',
  summary: 'Primite Lordly Lode (add Drillbeam) → Lode: declare Gil Garth, Summon it from the Deck → Normal Summon Gemini Elf → Xyz Summon Number 41: Bagooska in Defense Position → Set Drillbeam and Bottomless Trap Hole. Keep Opticlops (Drillbeam\'s reveal) and Ash Blossom in hand.',
  drill: lineDrill('first', 'Going first: the Bagooska lock', () => buildBoard({
    turn: 1, turnPlayer: 'you', phase: 'main1',
    you: { lp: 8000, hand: ['Primite Lordly Lode', 'Gemini Elf', 'Opticlops', 'Bottomless Trap Hole', 'Ash Blossom & Joyous Spring'], deck: ['Gil Garth', 'Primite Drillbeam'] },
    opp: { lp: 8000, handHidden: 5 },
  })),
  steps: [
    {
      id: 'lode', checkpoint: 'Engine', objective: 'Start with your engine Spell and take the card you will Set.',
      what: 'Activate Primite Lordly Lode: add Primite Drillbeam from your Deck.',
      why: 'Lode first: its search can change the rest of the turn. Drillbeam Set on your field answers their boss on their turn.',
      rule: 'The search is an add from the Deck: Ash Blossom and Droll & Lock Bird can stop it. The Continuous Spell stays either way.',
      ifInterrupted: 'If the search is Ashed, keep going: Lode\'s Summon still works, and Bagooska is still the plan.',
      move: 'Primite Lordly Lode: Activate', picks: ['Primite Drillbeam'], pickHint: 'Choose Primite Drillbeam.', done: inHandOrSet('Primite Drillbeam'),
    },
    {
      id: 'lode-summon', checkpoint: 'Engine', objective: 'Get your first Level 4 from the Deck.',
      what: 'Lode: declare "Gil Garth" and Special Summon it from your Deck in Defense Position.',
      why: 'Gil Garth is a Level 4 Normal Monster: with your Normal Summon it makes a Rank 4.',
      rule: 'After this, YOU cannot activate effects of Special Summoned monsters on the field this turn. Bagooska\'s lock is continuous, so it still works.',
      ifInterrupted: 'If the Summon is Ashed (it Summons from the Deck), Normal Summon Gemini Elf and Set your Traps: the lock waits for next turn.',
      move: 'Primite Lordly Lode: Declare', picks: ['Gil Garth', 'Main Monster Zone 3'], pickHint: 'Declare Gil Garth, then any free zone.', done: (s) => onField('Gil Garth')(s) || onField(BAGOOSKA)(s),
    },
    {
      id: 'ns', checkpoint: 'The lock', objective: 'Your Normal Summon: the second Level 4.',
      what: 'Normal Summon Gemini Elf.', why: 'Two Level 4 monsters on the field: Gil Garth and Gemini Elf.',
      rule: 'A Summon is not an activation: nothing can be chained to it.',
      move: 'Normal Summon Gemini Elf', done: (s) => onField('Gemini Elf')(s) || onField(BAGOOSKA)(s),
    },
    {
      id: 'bagooska', checkpoint: 'The lock', objective: 'Stack them into the lock, in the right position.',
      what: 'Xyz Summon Number 41: Bagooska the Terribly Tired Tapir in Defense Position, using Gil Garth and Gemini Elf.',
      why: 'In face-up Defense Position every face-up monster goes to Defense, and effects activated by Defense Position monsters are negated. Your Normal Monsters have no effects to negate: the lock only keeps them in Defense Position, so they cannot attack while it is up.',
      rule: 'An Xyz Summon can be in face-up Attack or Defense Position. The lock needs Defense. Upkeep: in each of your Standby Phases Bagooska detaches 1 material, and is destroyed when it has none (2 materials = 2 more of your turns). That upkeep is not an effect: the lock does not stop it and nobody can respond to it.',
      ifInterrupted: 'If they negate the Xyz Summon, you still have your Traps and hand traps.',
      move: /Xyz Summon Number 41.*Defense/, picks: ['Main Monster Zone 3'], pickHint: 'The Defense Position option, then any zone.', done: bagooskaLocked,
    },
    {
      id: 'set-drill', checkpoint: 'Set the net', objective: 'Set your removal for their turn.',
      what: 'Set Primite Drillbeam.', why: 'A Set Quick-Play Spell can be activated from their turn on. Keep Opticlops in hand: it is the Normal Monster Drillbeam reveals.',
      rule: 'Quick-Play Spells from the hand only work on your own turn; Set, not the turn you Set them.',
      move: 'Set Primite Drillbeam', done: isSet('Primite Drillbeam'),
    },
    {
      id: 'set-bottomless', checkpoint: 'Set the net', objective: 'Set the Trap for their Summon.',
      what: 'Set Bottomless Trap Hole.', why: 'When they Summon a 1500+ ATK monster, it is destroyed and banished. It does not touch your Bagooska.',
      rule: 'A Trap cannot be activated the turn it is Set: this one is live on their turn.',
      move: 'Set Bottomless Trap Hole', done: isSet('Bottomless Trap Hole'),
    },
  ],
  goal: (s) => bagooskaLocked(s) && has(s, 0, 'st', 'Primite Lordly Lode') && isSet('Primite Drillbeam')(s) && isSet('Bottomless Trap Hole')(s) && has(s, 0, 'hand', 'Opticlops') && has(s, 0, 'hand', 'Ash Blossom & Joyous Spring'),
  goalText: 'Bagooska in face-up Defense Position, Lode face-up, Drillbeam and Bottomless Trap Hole Set, Opticlops and Ash Blossom in hand.',
};

// ================================================================================================= line b: going second
const SECOND: CoreLine = {
  id: 'second', title: 'Going second: Drillbeam and a Rank 7', when: 'Your turn 2, going second',
  summary: 'Lode (add Primite Roar) → Roar on your empty field: pay 2000, Summon an Arc Pendulum → Drillbeam Black Luster Soldier with no reveal → Lode Summons a second Arc Pendulum → Xyz Summon Odd-Eyes Absolute Dragon in Attack Position → Normal Summon Gemini Elf → attack.',
  drill: lineDrill('second', 'Going second: Drillbeam and a Rank 7', () => buildBoard({
    turn: 2, turnPlayer: 'you', phase: 'main1',
    you: { lp: 8000, hand: ['Primite Lordly Lode', 'Primite Drillbeam', 'Gemini Elf', 'Infinite Impermanence', 'Ash Blossom & Joyous Spring'], deck: ['Primite Roar', ARC, ARC] },
    opp: { lp: 8000, handHidden: 2, monsters: [{ card: BLS, zone: 'M3', position: 'atk', summonedBy: 'ritual' }] },
  })),
  steps: [
    {
      id: 'lode', checkpoint: 'Two dragons', objective: 'Start with Lode and take the card that Summons on an empty field.',
      what: 'Activate Primite Lordly Lode: add Primite Roar from your Deck.',
      why: 'You control no monsters: Roar can Special Summon a Normal Monster from your Deck, a second Summon on top of Lode\'s.',
      ifInterrupted: 'If the search is Ashed, go straight to Lode\'s Summon and Drillbeam: one Arc Pendulum is still a 2000 DEF wall.',
      move: 'Primite Lordly Lode: Activate', picks: ['Primite Roar'], pickHint: 'Choose Primite Roar.', done: (s) => inHandOrSet('Primite Roar')(s) || has(s, 0, 'gy', 'Primite Roar'),
    },
    {
      id: 'roar', checkpoint: 'Two dragons', objective: 'Use Roar on your empty field.',
      what: 'Activate Primite Roar: pay 2000 LP, declare "Odd-Eyes Arc Pendulum Dragon"; you control no monsters, so Special Summon one from your Deck in Defense Position.',
      why: 'An Arc Pendulum on the field is half of a Rank 7, and a face-up Normal Monster: Drillbeam no longer needs a reveal.',
      rule: 'The 2000 LP is a cost: paid even if Roar is negated. Its battle protection covers only monsters you control when it resolves (judge call), so here it protects nothing: you are using the Summon.',
      ifInterrupted: 'If Roar is Ashed, you still have Lode\'s Summon: Summon the Arc Pendulum with Lode and Drillbeam for free.',
      move: 'Primite Roar: Pay 2000', picks: [ARC, ARC, 'Main Monster Zone 3'], pickHint: 'Declare Odd-Eyes Arc Pendulum Dragon, Summon it, any free zone.', done: (s) => count(s, 0, 'monsters', ARC) >= 1 || onField(ABSOLUTE)(s),
    },
    {
      id: 'drillbeam', checkpoint: 'Break the board', objective: 'Remove their boss with the one card that reaches it.',
      what: 'Activate Primite Drillbeam (no reveal: you control a Normal Monster), targeting Black Luster Soldier: negate it and banish it.',
      why: 'BLS is unaffected by your activated effects unless they target it, and cannot be destroyed by battle. Drillbeam targets and banishes.',
      rule: 'A Quick-Play Spell from the hand can only be activated on your own turn.',
      move: 'Primite Drillbeam', picks: [BLS], pickHint: 'Target Black Luster Soldier.', done: (s) => has(s, 1, 'banished', BLS),
    },
    {
      id: 'lode-summon', checkpoint: 'Two dragons', objective: 'The second Level 7.',
      what: 'Lode: declare "Odd-Eyes Arc Pendulum Dragon" and Special Summon another one from your Deck in Defense Position.',
      why: 'Two Level 7s on the field. They cannot attack this turn (Summoned in Defense Position), but they can become a Rank 7 that can.',
      rule: 'After Lode\'s Summon you cannot activate effects of your Special Summoned monsters on the field this turn: the Rank 7 is just a big attacker today.',
      move: 'Primite Lordly Lode: Declare', picks: [ARC, 'Main Monster Zone 2'], pickHint: 'Declare Odd-Eyes Arc Pendulum Dragon, any free zone.', done: (s) => count(s, 0, 'monsters', ARC) >= 2 || onField(ABSOLUTE)(s),
    },
    {
      id: 'xyz', checkpoint: 'Hit', objective: 'Turn the two walls into an attacker.',
      what: 'Xyz Summon Odd-Eyes Absolute Dragon (2800) in Attack Position using both Arc Pendulums.',
      why: 'An Xyz Summon can be in Attack Position, so it attacks this turn. On their turn (Lode\'s restriction over) it can detach to negate an attack.',
      rule: 'As Xyz Material the Arc Pendulums are not on the field: when detached later they go to the GY, not the Extra Deck.',
      move: /Xyz Summon Odd-Eyes Absolute Dragon(?!.*Defense)/, picks: ['Main Monster Zone 3'], pickHint: 'Any free zone.', done: onField(ABSOLUTE),
    },
    {
      id: 'ns', checkpoint: 'Hit', objective: 'Add your Normal Summon to the attack.',
      what: 'Normal Summon Gemini Elf (1900).', why: 'A Normal Summon is in Attack Position and can attack this turn.',
      move: 'Normal Summon Gemini Elf', done: (s) => onField('Gemini Elf')(s),
    },
    { id: 'battle', checkpoint: 'Hit', objective: 'Go to battle.', what: 'Enter the Battle Phase.', why: 'Their field is empty.', move: 'Go to Battle Phase', done: (s) => s.phase === 'battle' || lp(s, 1) < 8000 },
    { id: 'attack-absolute', checkpoint: 'Hit', objective: 'Attack with the Rank 7.', what: 'Odd-Eyes Absolute Dragon attacks directly: 2800.', why: 'Nothing is in the way.', move: 'Odd-Eyes Absolute Dragon attacks', done: (s) => lp(s, 1) <= 8000 - 2800 },
    { id: 'attack-elf', checkpoint: 'Hit', objective: 'Attack with Gemini Elf.', what: 'Gemini Elf attacks directly: 1900.', why: '4700 damage in one turn from an empty field.', move: 'Gemini Elf attacks', done: (s) => lp(s, 1) <= 8000 - 2800 - 1900 },
  ],
  goal: (s) => has(s, 1, 'banished', BLS) && onField(ABSOLUTE)(s) && lp(s, 1) <= 8000 - 2800 - 1900,
  goalText: 'Black Luster Soldier banished, Odd-Eyes Absolute Dragon on your field, and 4700 damage dealt.',
};

// ================================================================================================= line c: Eldlich
const ELDLICH_LINE: CoreLine = {
  id: 'eldlich', title: 'Eldlich: remove, then return as a 3500', when: 'Your turn 2, going second',
  summary: 'Lode (add Drillbeam) → Eldlich from your hand: send it and Triple Tactics Talent, send Black Luster Soldier to the GY → Eldlich from the GY: send Lode, add Eldlich, Special Summon it with +1000 (3500) → Normal Summon Gemini Elf → Set Drillbeam and Magic Cylinder → attack.',
  drill: lineDrill('eldlich', 'Eldlich: remove, then return as a 3500', () => buildBoard({
    turn: 2, turnPlayer: 'you', phase: 'main1',
    you: { lp: 8000, hand: [ELDLICH, 'Triple Tactics Talent', 'Primite Lordly Lode', 'Gemini Elf', 'Magic Cylinder'], deck: ['Primite Drillbeam'] },
    opp: { lp: 8000, handHidden: 2, monsters: [{ card: BLS, zone: 'M3', position: 'atk', summonedBy: 'ritual' }] },
  })),
  steps: [
    {
      id: 'lode', checkpoint: 'Remove', objective: 'Search first, and put a Spell on your field for Eldlich\'s later cost.',
      what: 'Activate Primite Lordly Lode: add Primite Drillbeam.',
      why: 'Drillbeam is your next removal; the face-up Lode will pay for Eldlich\'s GY effect once it has searched.',
      move: 'Primite Lordly Lode: Activate', picks: ['Primite Drillbeam'], pickHint: 'Choose Primite Drillbeam.', done: (s) => inHandOrSet('Primite Drillbeam')(s),
    },
    {
      id: 'eldlich-send', checkpoint: 'Remove', objective: 'Remove their boss with Eldlich from your hand.',
      what: 'Eldlich: send Eldlich and Triple Tactics Talent from your hand to the GY, target Black Luster Soldier; send it to the GY.',
      why: 'Triple Tactics Talent is dead right now (they have not used a monster effect in your Main Phase). Eldlich targets, so it reaches BLS, and sending gets past "cannot be destroyed by battle".',
      rule: 'Both cards from your hand are the cost: gone even if the effect is negated.',
      ifInterrupted: 'If it is negated, Drillbeam (reveal Gemini Elf) is your second answer to BLS.',
      move: 'Eldlich the Golden Lord: Send this card', picks: ['Triple Tactics Talent', BLS], pickHint: 'Send Triple Tactics Talent, target Black Luster Soldier.', done: (s) => has(s, 1, 'gy', BLS),
    },
    {
      id: 'eldlich-return', checkpoint: 'Return', objective: 'Bring Eldlich back bigger, the same turn.',
      what: 'Eldlich (in the GY): send Primite Lordly Lode to the GY; add Eldlich to your hand, then Special Summon it in Attack Position: 3500 ATK, and it cannot be destroyed by card effects until the end of their turn.',
      why: 'Each Eldlich effect is once per turn on its own, so both work this turn. Lode already did its job.',
      rule: 'Never send a Call of the Haunted that holds a monster as this cost: that monster would be destroyed.',
      ifInterrupted: 'If the GY effect is negated, Eldlich stays in the GY: try again next turn with another Spell/Trap.',
      move: 'Eldlich the Golden Lord: Send 1 Spell/Trap you control', picks: ['Primite Lordly Lode', ELDLICH, 'Main Monster Zone 3', /Attack/], pickHint: 'Send Lode, Summon Eldlich, any zone, Attack Position.', done: onField(ELDLICH),
    },
    { id: 'ns', checkpoint: 'Return', objective: 'Add your Normal Summon.', what: 'Normal Summon Gemini Elf.', why: 'A second attacker, and a face-up Normal Monster: Drillbeam on their turn will need no reveal.', move: 'Normal Summon Gemini Elf', done: onField('Gemini Elf') },
    { id: 'set-drill', checkpoint: 'Set up', objective: 'Set removal for their turn.', what: 'Set Primite Drillbeam.', why: 'With Gemini Elf face-up, it needs no reveal on their turn.', move: 'Set Primite Drillbeam', done: isSet('Primite Drillbeam') },
    { id: 'set-cylinder', checkpoint: 'Set up', objective: 'Set the attack Trap.', what: 'Set Magic Cylinder.', why: 'If they attack into you next turn, their attacker\'s ATK becomes their damage.', move: 'Set Magic Cylinder', done: isSet('Magic Cylinder') },
    { id: 'battle', checkpoint: 'Attack', objective: 'Go to battle.', what: 'Enter the Battle Phase.', why: 'Their field is empty.', move: 'Go to Battle Phase', done: (s) => s.phase === 'battle' || lp(s, 1) < 8000 },
    { id: 'attack-eldlich', checkpoint: 'Attack', objective: 'Attack with the 3500.', what: 'Eldlich attacks directly: 3500.', why: 'Nothing is in the way.', move: 'Eldlich the Golden Lord attacks', done: (s) => lp(s, 1) <= 8000 - 3500 },
    { id: 'attack-elf', checkpoint: 'Attack', objective: 'Attack with Gemini Elf.', what: 'Gemini Elf attacks directly: 1900.', why: '5400 damage.', move: 'Gemini Elf attacks', done: (s) => lp(s, 1) <= 8000 - 3500 - 1900 },
  ],
  goal: (s) => { const e = myMonster(s, ELDLICH); return has(s, 1, 'gy', BLS) && !!e && currentAtk(s, e.uid) === 3500 && lp(s, 1) <= 8000 - 3500 - 1900; },
  goalText: 'Black Luster Soldier in their GY, Eldlich on your field at 3500 ATK, and 5400 damage dealt.',
};

export const CORE_LINES: CoreLine[] = [FIRST, SECOND, ELDLICH_LINE];
export const coreLine = (id: string) => CORE_LINES.find((l) => l.id === id);
/** The next step of a line in this position (null when every step is done). */
export function currentStep(line: CoreLine, s: GameState): LineStep | null {
  // Progress = the step after the last one whose result is on the board (earlier steps may have been "used up").
  let last = -1;
  line.steps.forEach((st, i) => { if (st.done(s)) last = i; });
  return line.steps[last + 1] ?? null;
}
/** The deterministic solution of a line (tests and "show me"). */
export function lineSolution(line: CoreLine): SolutionStep[] { return line.steps.map((st) => ({ move: st.move, picks: st.picks })); }
