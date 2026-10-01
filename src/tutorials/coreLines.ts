/**
 * Core Lines Lab: the three Odion core lines as guided, deterministic sequences on the real engine
 * (docs/ODION_PLAN.md §4.3). Every step carries WHAT / WHY / RULE / IF INTERRUPTED for "Explain Why", an objective
 * (assistance level 2) and a checkpoint (level 3). Progress through a line is read from the game state, so any legal
 * order that reaches the same position counts.
 *
 * Assistance levels (same as the old Combo Lab): 1 Watch me / do it with me · 2 Objectives only ·
 * 3 Strategic checkpoints · 4 No hints (checkride: goal reached with ≤1 hint and no illegal attempt).
 */
import '../engine';
import type { GameState } from '../engine/types';
import { buildBoard } from '../puzzles/board';
import { has, setCards, lp, type EngineDrill, type Pick, type SolutionStep } from '../puzzles/drill';
import { A, moveStep, oppUid, step } from '../puzzles/oppActions';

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
  id: 'first' | 'serpent' | 'second';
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
const onField = (name: string) => (s: GameState) => has(s, 0, 'monsters', name);
const isSet = (name: string) => (s: GameState) => setCards(s, 0).includes(name);
const inHandOrSet = (name: string) => (s: GameState) => has(s, 0, 'hand', name) || setCards(s, 0).includes(name) || has(s, 0, 'monsters', name);
const templeUp = (s: GameState) => { const f = s.players[0].field; return !!f && s.cards[f].cardId === 'treasures-of-the-kings' && s.chain.length === 0; };
const lineDrill = (id: string, title: string, build: () => GameState, extra: Partial<EngineDrill> = {}): EngineDrill => ({
  id: `line-${id}`, title, prompt: title, task: 'Follow the line.', build, outcomes: [], solution: [], complete: 'result', ...extra,
});

/** The standard Temple sequence (Treasures → Set → search The Man with the Mark → Normal Summon → Verdict). */
const templeSteps = (setCard: string, cp = 'Build the Temple'): LineStep[] => [
  {
    id: 'treasures', checkpoint: cp, objective: 'Put Temple of the Kings on the field and Set an Apophis Trap from your Deck.',
    what: 'Activate Treasures of the Kings; Set Apophis the Serpent from your Deck.', why: 'Treasures is your engine: it becomes "Temple of the Kings" in the Field Zone and gives you a free Set Apophis Trap.',
    rule: 'Setting from the Deck is not a search: Ash Blossom, Droll & Lock Bird and Dominus Purge cannot touch it.',
    ifInterrupted: 'If the Spell itself is negated, Set your Traps and pass: The Man with the Mark (if drawn) still works next turn.',
    move: 'Treasures of the Kings: Activate', picks: ['Apophis the Serpent'], pickHint: 'Set Apophis the Serpent.', done: templeUp,
  },
  {
    id: 'set-second', checkpoint: cp, objective: 'Get to 2 Set cards so Temple can search.',
    what: `Set ${setCard} from your hand.`, why: 'Temple of the Kings searches only while you have 2 or more Set cards (or a Trap in your GY).',
    rule: 'Setting a card is not an activation: nothing can respond to it.', move: `Set ${setCard}`, done: isSet(setCard),
  },
  {
    id: 'search-man', checkpoint: cp, objective: 'Search the monster that protects your board.',
    what: 'Temple of the Kings: add The Man with the Mark from your Deck.', why: 'The Man with the Mark fetches Verdict of Anubis and makes your Apophis monsters and Temple indestructible.',
    ifInterrupted: 'Ash or Dominus Purge on this search: keep going with your Traps; you still have a board of Set cards.',
    move: 'Temple of the Kings: You have 2+', picks: ['The Man with the Mark'], pickHint: 'Choose The Man with the Mark.', done: inHandOrSet('The Man with the Mark'),
  },
  {
    id: 'ns-man', checkpoint: 'Protect and reload', objective: 'Use your Normal Summon on the protector.',
    what: 'Normal Summon The Man with the Mark.', why: 'Your one Normal Summon goes to the card that searches and protects.',
    move: 'Normal Summon The Man with the Mark', done: onField('The Man with the Mark'),
  },
  {
    id: 'verdict', checkpoint: 'Protect and reload', objective: 'Take your one-of Counter Trap.',
    what: 'The Man with the Mark\'s trigger: add Verdict of Anubis to your hand.', why: 'Verdict is your best punish: it answers their Spell/Trap Card and, with Temple, wipes their monsters and burns.',
    rule: '"If this card is Normal or Special Summoned" never misses the timing.',
    move: 'The Man with the Mark: Normal/Special Summoned', picks: ['Verdict of Anubis', 'Add it to your hand'], pickHint: 'Verdict of Anubis → add it to your hand.', done: inHandOrSet('Verdict of Anubis'),
  },
  {
    id: 'set-verdict', checkpoint: 'Set the net', objective: 'Set Verdict where it will be live on their turn.',
    what: 'Set Verdict of Anubis.', why: 'On their turn it needs 3 other Spells/Traps you control: Temple and your other Set cards count.',
    move: 'Set Verdict of Anubis', done: isSet('Verdict of Anubis'),
  },
];

// ================================================================================================= line 1: going first
const FIRST: CoreLine = {
  id: 'first', title: 'Going first: the Temple board', when: 'Turn 1, going first',
  summary: 'Treasures of the Kings → Set Apophis the Serpent → search The Man with the Mark → Normal Summon → Verdict of Anubis → Set your Traps. Keep Ash Blossom in hand.',
  drill: lineDrill('first', 'Going first: the Temple board', () => buildBoard({
    turn: 1, turnPlayer: 'you', phase: 'main1',
    you: { lp: 8000, hand: ['Treasures of the Kings', 'Solemn Warning', 'Dominus Purge', 'Infinite Impermanence', 'Ash Blossom & Joyous Spring'], deck: ['Apophis the Serpent', 'The Man with the Mark', 'Verdict of Anubis'] },
    opp: { lp: 8000, handHidden: 5 },
  })),
  steps: [
    ...templeSteps('Solemn Warning'),
    { id: 'set-purge', checkpoint: 'Set the net', objective: 'Set the anti-search Trap.', what: 'Set Dominus Purge.', why: 'From the hand its drawback switches off your FIRE Ash Blossom for the Duel: Set it and it costs nothing.', move: 'Set Dominus Purge', done: isSet('Dominus Purge') },
    { id: 'set-imperm', checkpoint: 'Set the net', objective: 'Set the monster negate.', what: 'Set Infinite Impermanence.', why: 'From the hand it needs you to control no cards; Set, it also shuts off Spells/Traps in its column.', move: 'Set Infinite Impermanence', done: isSet('Infinite Impermanence') },
  ],
  goal: (s) => templeUp(s) && onField('The Man with the Mark')(s) && ['Apophis the Serpent', 'Solemn Warning', 'Verdict of Anubis', 'Dominus Purge', 'Infinite Impermanence'].every((n) => setCards(s, 0).includes(n)) && has(s, 0, 'hand', 'Ash Blossom & Joyous Spring'),
  goalText: 'Temple of the Kings, The Man with the Mark, 5 Set cards (Serpent, Warning, Verdict, Purge, Impermanence) and Ash Blossom in hand.',
};

// ================================================================================================= line 2: their turn
const SERPENT: CoreLine = {
  id: 'serpent', title: 'Their turn: the Apophis chain', when: 'Turn 2 (theirs) into your turn 3',
  summary: 'Let their Normal Summon happen (save Solemn Warning) → chain Apophis the Serpent to their first effect (it Sets Apophis the Swamp Deity, live this turn) → chain the Swamp Deity to negate the next monster → on your turn, Tribute both for Divine Serpent Apophis, Set them again, attack.',
  drill: lineDrill('serpent', 'Their turn: the Apophis chain', () => buildBoard({
    turn: 2, turnPlayer: 'opp', phase: 'main1',
    you: {
      lp: 8000, hand: ['Ash Blossom & Joyous Spring'],
      fieldSpell: { card: 'Treasures of the Kings', faceUp: true },
      monsters: [{ card: 'The Man with the Mark', zone: 'M3', position: 'def', summonedBy: 'normal' }],
      spellTraps: [{ card: 'Apophis the Serpent', zone: 'S1', faceUp: false }, { card: 'Verdict of Anubis', zone: 'S2', faceUp: false }, { card: 'Solemn Warning', zone: 'S3', faceUp: false }, { card: 'Dominus Impulse', zone: 'S4', faceUp: false }],
      deck: ['Apophis the Swamp Deity'],
    },
    opp: { lp: 8000, handHidden: 3, hand: ['Kewl Tune Cue'], deck: ['Kewl Tune Reco', 'Kewl Tune Mix'] },
  }, { opp: { deck: ['kewl-tune-reco', 'kewl-tune-mix'] } }), {
    script: [
      moveStep('ns-cue', 'Normal Summon Kewl Tune Cue'),
      step('cue', A.cueSummon, (s) => has(s, 1, 'monsters', 'Kewl Tune Cue')),
      step('reco', A.recoSearch, (s) => has(s, 1, 'monsters', 'Kewl Tune Reco')),
    ],
    afterScript: 'endTurn',
  }),
  steps: [
    {
      id: 'let-summon', checkpoint: 'Their turn', objective: 'Their Normal Summon: keep Solemn Warning for something bigger.',
      what: 'Let the Normal Summon of Kewl Tune Cue happen.', why: 'Solemn Warning costs 2000 LP and is your only answer to Summons that start no Chain (Synchro Summons, Black Chaos). A Normal Summon of a small Tuner is not worth it.',
      rule: 'A Summon that starts no Chain can only be stopped in the Summon-negation window, with Solemn Warning.',
      move: 'Let the Summon happen', done: (s) => has(s, 1, 'monsters', 'Kewl Tune Cue') && !s.summoning,
    },
    {
      id: 'serpent', checkpoint: 'Their turn', objective: 'Chain your Serpent to their first effect.',
      what: 'Chain Apophis the Serpent to Cue\'s effect: Special Summon it in Defense Position, then Set Apophis the Swamp Deity from your Deck.',
      why: 'The Swamp Deity it Sets can be activated THIS turn: you now have a second answer ready for their next monster.',
      rule: 'Apophis the Serpent is a Continuous Trap that becomes a Normal Monster (Level 4, 1600/1800) and is still a Trap.',
      ifInterrupted: 'If they negate the Summon (Solemn Strike, Impulse), the Serpent goes to the GY: Divine Serpent Apophis can Set it again later.',
      move: 'Apophis the Serpent (Set)', picks: ['Main Monster Zone 1', /Defense/, 'Apophis the Swamp Deity'], pickHint: 'Any free zone, Defense Position, then Set Apophis the Swamp Deity.', done: onField('Apophis the Serpent'),
    },
    {
      id: 'swamp', checkpoint: 'Their turn', objective: 'Negate their next monster with the Trap the Serpent just Set.',
      what: 'When Kewl Tune Reco activates its search, chain Apophis the Swamp Deity: Special Summon it, then negate Reco.',
      why: 'It negates up to the number of your other Continuous Traps: the Serpent monster counts (judge call on the count, see its Library page). Reco\'s search resolves with its effects negated.',
      rule: 'The Swamp Deity works only in a Main Phase.',
      move: 'Apophis the Swamp Deity (Set)', picks: ['Main Monster Zone 2', /Defense/, ['Kewl Tune Reco']], pickHint: 'Any free zone, Defense Position, negate Kewl Tune Reco.', done: onField('Apophis the Swamp Deity'),
    },
    {
      id: 'your-turn', checkpoint: 'Your turn', objective: 'Pass the rest of their turn.', what: 'Let their turn end.', why: 'Nothing else is worth a card: they are left with two small Tuners.',
      move: /No response|Pass/, done: (s) => s.turn >= 3 && s.turnPlayer === 0,
    },
    {
      id: 'dsa', checkpoint: 'Your turn', objective: 'Summon your boss from the two serpents.',
      what: 'Tribute Apophis the Serpent and Apophis the Swamp Deity: Special Summon Divine Serpent Apophis from the Extra Deck.',
      why: 'A 2800 ATK boss that The Man with the Mark protects, and your two Apophis Traps go back to the GY as Traps.',
      rule: 'Its own procedure starts no Chain: only Solemn Warning-type cards stop it.',
      move: /Tributing 2 "Apophis" monsters: Divine Serpent Apophis/, picks: ['Main Monster Zone 2'], pickHint: 'Any free zone.', done: onField('Divine Serpent Apophis'),
    },
    {
      id: 'dsa-set', checkpoint: 'Your turn', objective: 'Reload your Traps.',
      what: 'Divine Serpent Apophis: target Apophis the Serpent and Apophis the Swamp Deity in your GY; Set them.', why: 'Two live Apophis Traps again, and every Trap you flip on their turn now also triggers Divine Serpent\'s destroy.',
      move: 'Divine Serpent Apophis: Target up to 3', picks: [['Apophis the Serpent', 'Apophis the Swamp Deity']], pickHint: 'Both Apophis Traps.', done: (s) => isSet('Apophis the Serpent')(s) && isSet('Apophis the Swamp Deity')(s),
    },
    {
      id: 'battle', checkpoint: 'Your turn', objective: 'Go to battle.', what: 'Enter the Battle Phase.', why: 'Their field is two small Tuners in Attack Position.',
      move: 'Go to Battle Phase', done: (s) => s.phase === 'battle' || lp(s, 1) < 8000,
    },
    {
      id: 'attack', checkpoint: 'Your turn', objective: 'Take the free damage.', what: 'Divine Serpent Apophis attacks Kewl Tune Cue (900 ATK): 1900 damage.', why: 'Divine Serpent cannot be destroyed while The Man with the Mark and Temple are up: attacking is free.',
      move: 'Divine Serpent Apophis attacks Kewl Tune Cue', done: (s) => lp(s, 1) < 8000,
    },
  ],
  goal: (s) => onField('Divine Serpent Apophis')(s) && isSet('Apophis the Serpent')(s) && isSet('Apophis the Swamp Deity')(s) && lp(s, 1) < 8000,
  goalText: 'Divine Serpent Apophis on the field, both Apophis Traps Set again, and damage dealt.',
};

// ================================================================================================= line 3: going second
const SECOND: CoreLine = {
  id: 'second', title: 'Going second: hand trap, Drillbeam, Temple', when: 'Their turn 1 into your turn 2',
  summary: 'Ash Blossom their first search → on your turn, Primite Lordly Lode adds Primite Dragon Ether Beryl → Primite Drillbeam (reveal it) banishes Black Luster Soldier → Treasures → The Man with the Mark → Verdict → Set.',
  drill: lineDrill('second', 'Going second: hand trap, Drillbeam, Temple', () => buildBoard({
    turn: 1, turnPlayer: 'opp', phase: 'main1',
    you: { lp: 8000, hand: ['Ash Blossom & Joyous Spring', 'Primite Lordly Lode', 'Primite Drillbeam', 'Treasures of the Kings', 'Solemn Warning'], deck: ['Primite Dragon Ether Beryl', 'Apophis the Serpent', 'The Man with the Mark', 'Verdict of Anubis'] },
    opp: {
      lp: 8000, handHidden: 3,
      monsters: [{ card: BLS, zone: 'M3', position: 'atk', summonedBy: 'ritual' }],
      spellTraps: [{ card: 'Mind Shuffle', zone: 'S3', faceUp: true }],
      deck: ['Skull Archfiend of Chaos'],
    },
  }), { script: [step('ms', A.mindShuffleSearch), step('skull', A.skullGY, (s) => !!oppUid(s, 'Skull Archfiend of Chaos', 'gy'))], afterScript: 'endTurn' }),
  steps: [
    {
      id: 'ash', checkpoint: 'Their turn', objective: 'Stop their first search with a hand trap.',
      what: 'Chain Ash Blossom & Joyous Spring to Mind Shuffle\'s search.', why: 'You control no cards yet, so hand traps are your only interaction; the first search is their choke point.',
      rule: 'Ash negates effects that add from the Deck, Special Summon from the Deck or send from the Deck to the GY. It must be chained directly.',
      move: 'Ash Blossom & Joyous Spring:', done: (s) => has(s, 0, 'gy', 'Ash Blossom & Joyous Spring'),
    },
    { id: 'your-turn', checkpoint: 'Your turn', objective: 'Let their turn end.', what: 'Pass until your turn.', why: 'Save the rest for your turn.', move: /No response|Pass|Proceed/, done: (s) => s.turn >= 2 && s.turnPlayer === 0 },
    {
      id: 'lode', checkpoint: 'Break the board', objective: 'Get a Primite card to reveal for Drillbeam.',
      what: 'Activate Primite Lordly Lode: add Primite Dragon Ether Beryl from your Deck.', why: 'Drillbeam needs you to reveal a Primite card or Normal Monster from your hand (or control a Normal Monster).',
      ifInterrupted: 'If Lode\'s search is negated, Drillbeam can reveal an Apophis Trap? No: only Primite cards or Normal Monsters. Set Drillbeam instead and use it on their next turn.',
      move: 'Primite Lordly Lode: Activate', picks: ['Primite Dragon Ether Beryl'], pickHint: 'Primite Dragon Ether Beryl.', done: (s) => has(s, 0, 'hand', 'Primite Dragon Ether Beryl') || has(s, 1, 'banished', BLS),
    },
    {
      id: 'drillbeam', checkpoint: 'Break the board', objective: 'Remove their boss with the one card that reaches it.',
      what: 'Activate Primite Drillbeam, revealing Ether Beryl: target Black Luster Soldier; negate and banish it.', why: 'BLS is unaffected by your activated effects unless they target it, and cannot be destroyed by battle: Drillbeam targets and banishes.',
      rule: 'A Quick-Play Spell from the hand can only be activated on your own turn.',
      move: 'Primite Drillbeam: Reveal', picks: ['Primite Dragon Ether Beryl', BLS], pickHint: 'Reveal Ether Beryl, target Black Luster Soldier.', done: (s) => has(s, 1, 'banished', BLS),
    },
    ...templeSteps('Solemn Warning', 'Build your Temple'),
  ],
  goal: (s) => has(s, 1, 'banished', BLS) && templeUp(s) && onField('The Man with the Mark')(s) && isSet('Verdict of Anubis')(s),
  goalText: 'Black Luster Soldier banished, Temple of the Kings, The Man with the Mark, Verdict of Anubis Set.',
};

export const CORE_LINES: CoreLine[] = [FIRST, SERPENT, SECOND];
export const coreLine = (id: string) => CORE_LINES.find((l) => l.id === id);
/** The next step of a line in this position (null when every step is done). */
export function currentStep(line: CoreLine, s: GameState): LineStep | null {
  // Progress = the step after the last one whose result is on the board (earlier steps may have been "used up").
  let last = -1;
  line.steps.forEach((st, i) => { if (st.done(s)) last = i; });
  return line.steps[last + 1] ?? null;
}
/** The deterministic solution of a line (tests and "show me"). */
export function lineSolution(line: CoreLine): SolutionStep[] { return line.steps.filter((st) => st.id !== 'your-turn').map((st) => ({ move: st.move, picks: st.picks })); }
