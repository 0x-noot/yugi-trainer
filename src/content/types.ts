// Duel Flight School V4 (Primite Traps): curriculum content schemas.
// Pure data types: no React, no engine imports. Later agents map these onto screens, the engine
// (ScenarioSpec) and the opponent AIs. See docs/content/CONTENT_NOTES.md for wiring notes.

import type { CardName, TokenName } from './cardIndex';

export type { CardName, TokenName };

export type Difficulty = 1 | 2 | 3;
/** Same grading scale as the existing puzzle system (src/puzzles/types.ts). */
export type Grade = 'optimal' | 'reasonable' | 'suboptimal' | 'wrong' | 'illegal';
export type Seat = 'you' | 'opp';
export type MatchupId = 'M1' | 'M2' | 'M3' | 'M4' | 'M5' | 'M6' | 'M7' | 'M8';

// ---------------------------------------------------------------------------------------------
// Sources and judge calls
// ---------------------------------------------------------------------------------------------

export type SourceKind =
  /** Official TCG card text (ygo-meta-breaker/data/tagged.json). `quote` holds the exact words. */
  | 'card-text'
  /** Official Rulebook v10 (ygo-meta-breaker/data/rulebook_v10.txt). `ref` = section name / page. */
  | 'rulebook'
  /** ygo-meta-breaker/data/rules_digest.md (Master Rule 2020 digest). */
  | 'rules-digest'
  /** Konami database FAQ id, as cited in the verified research (triage_b.md, red-team reports). */
  | 'konami-faq'
  /** Konami Q&A id, as cited in the verified research. */
  | 'konami-qa'
  /** Verified meta maps work/meta/M#_map.md (including the verifier corrections at the end). */
  | 'meta-map'
  /** Player guide: deliverables/collection_deck/PRIMITE_TRAPS.md */
  | 'player-guide'
  /** Orchestrator-verified in research (triage / red-team reports, meta_field.json). */
  | 'research'
  /** Konami Problem-Solving Card Text conventions (how card text is structured). */
  | 'psct';

export interface Source {
  kind: SourceKind;
  /** File/section/id, e.g. "Torrential Tribute", "Rulebook v10 p.41 Damage Step rules", "QA 16986", "M1_map §5 choke 7". */
  ref: string;
  /** Exact quoted words when the claim hangs on them. */
  quote?: string;
}

/** Present when a ruling is not settled by a source we have. Both readings are explained. */
export interface JudgeCallReadings {
  readingA: string;
  readingB: string;
  /** What the learner should actually do at the table (usually: ask the judge before relying on it). */
  practical: string;
}

// ---------------------------------------------------------------------------------------------
// Interaction tags (shared by matchups, gotcha specs, scenarios and the opponent AIs)
// ---------------------------------------------------------------------------------------------

export type InteractionKind =
  // summons
  | 'normalSummon'
  | 'tributeSummon'
  /** A summon that is not an activation (Link/Synchro/Xyz by procedure, "you can Special Summon this card (from your hand)"). Only summon negation stops it. */
  | 'inherentSummon'
  | 'extraDeckSummon'
  | 'fusionSummon'
  | 'synchroSummon'
  | 'xyzSummon'
  | 'linkSummon'
  | 'ritualSummon'
  // where cards come from
  /** Adds a card from the Deck to the hand (Ash Blossom and Droll & Lock Bird answer it). */
  | 'search'
  | 'ssFromDeck'
  | 'ssFromHand'
  | 'ssFromGy'
  | 'ssFromExtra'
  | 'sendFromDeck'
  /** Sets a card from the Deck (NOT a search: Ash Blossom and Droll cannot stop it). */
  | 'setFromDeck'
  /** Places a card face-up from the Deck without activating it (NOT a search, NOT an activation). */
  | 'placeFromDeck'
  | 'addFromGy'
  // what is being activated
  | 'spellActivation'
  | 'quickPlayActivation'
  | 'fieldSpellActivation'
  | 'ritualSpell'
  | 'trapActivation'
  /** Effect of an already face-up Spell/Trap (not a card activation: cards that answer "a Spell/Trap Card is activated" cannot answer it). */
  | 'faceUpSpellTrapEffect'
  | 'monsterEffectOnField'
  | 'handEffect'
  | 'gyEffect'
  | 'banishedEffect'
  // what it does
  | 'destroy'
  | 'banish'
  | 'bounce'
  | 'negate'
  | 'draw'
  | 'discard'
  | 'tribute'
  | 'lpCost'
  | 'attack'
  | 'burn'
  | 'continuousLock'
  /** Activation that cannot be responded to (Super Polymerization) or cannot be negated (Magical Meltdown). */
  | 'unrespondable';

// ---------------------------------------------------------------------------------------------
// Boards (plain data a later agent turns into an engine ScenarioSpec)
// ---------------------------------------------------------------------------------------------

export type Phase =
  | 'draw'
  | 'standby'
  | 'main1'
  | 'battle-start'
  | 'battle-step'
  | 'damage-step'
  | 'battle-end'
  | 'main2'
  | 'end';

export type MonsterZone = 'M1' | 'M2' | 'M3' | 'M4' | 'M5' | 'EMZ-L' | 'EMZ-R';
export type SpellTrapZone = 'S1' | 'S2' | 'S3' | 'S4' | 'S5';

export interface FieldMonster {
  card: CardName | TokenName;
  zone?: MonsterZone;
  position: 'atk' | 'def' | 'set';
  /** A Trap Card on the field as a monster (Paleozoic Olenoides summoned from the GY: a Normal Monster, NOT a Trap). */
  trapMonster?: boolean;
  summonedBy?: 'normal' | 'tribute' | 'special' | 'ritual' | 'fusion' | 'synchro' | 'xyz' | 'link' | 'set';
  summonedThisTurn?: boolean;
  /** Xyz materials attached. */
  materials?: CardName[];
  /** Effects currently negated (e.g. by Infinite Impermanence this turn). */
  negated?: boolean;
  atkOverride?: number;
  note?: string;
}

export interface FieldSpellTrap {
  card: CardName;
  zone?: SpellTrapZone;
  faceUp: boolean;
  /** Set this turn: a Trap/Quick-Play Set this turn cannot be activated this turn unless a card allows it. */
  setThisTurn?: boolean;
  /** Free-text state the schema does not model. */
  note?: string;
}

export interface PlayerSetup {
  lp: number;
  /** Known cards in hand. */
  hand?: CardName[];
  /** Number of unknown cards in hand (the opponent's hidden hand). */
  handHidden?: number;
  monsters?: FieldMonster[];
  spellTraps?: FieldSpellTrap[];
  fieldSpell?: FieldSpellTrap;
  gy?: CardName[];
  banished?: CardName[];
  /** Cards that must be in the Main Deck for the scenario (searches / Sets). The rest is filler. */
  deck?: CardName[];
  extra?: CardName[];
  normalSummonUsed?: boolean;
  /** Persistent player restrictions, e.g. "Activated Primite Lordly Lode's Summon this turn". */
  restrictions?: string[];
  /** Things already used this turn (once-per-turn effects, the Normal Summon...). */
  usedThisTurn?: string[];
}

export interface ChainLinkSpec {
  link: number;
  by: Seat;
  card: CardName;
  /** Which effect, in plain words. */
  effect: string;
  tags?: InteractionKind[];
}

export interface BoardSpec {
  turn?: number;
  turnPlayer: Seat;
  phase: Phase;
  you: PlayerSetup;
  opp: PlayerSetup;
  /** Chain currently open (lowest link first). */
  chain?: ChainLinkSpec[];
  note?: string;
}

/** An action the opponent (or you) declares, which the learner must respond to. */
export interface DeclaredAction {
  by: Seat;
  card?: CardName;
  /** Plain description, e.g. "activates Ragged Records of Rites (Normal Spell): reveal Light and Darkness Ritual, add Griffoh". */
  action: string;
  tags: InteractionKind[];
}

// ---------------------------------------------------------------------------------------------
// Questions
// ---------------------------------------------------------------------------------------------

export interface ChoiceOption {
  id: string;
  text: string;
  correct: boolean;
  /** Explanation shown for this option, whether right or wrong. */
  why: string;
}

export interface CheckQuestion {
  id: string;
  prompt: string;
  options: ChoiceOption[];
  /** true = several options are correct and the learner must pick all of them. */
  multi?: boolean;
  explanation?: string;
  sources?: Source[];
  judgeCall?: boolean;
  judgeCallReadings?: JudgeCallReadings;
}

export interface ExpectedAction {
  /** The card the learner uses (or none: "pass", "do nothing"). */
  card?: CardName;
  action: string;
  grade: Grade;
  why: string;
}

/**
 * A guided exercise a later agent turns into an interactive engine table.
 * `board` is the starting state; `trigger` is what happens (usually an opponent action);
 * `learnerTask` is what the learner must do; `expected` grades the possible answers.
 */
export interface TableScenario {
  id: string;
  title: string;
  board: BoardSpec;
  trigger?: DeclaredAction;
  learnerTask: string;
  /** Optional step-by-step guidance (for the first time through / fading assistance). */
  guidedSteps?: string[];
  expected: ExpectedAction[];
  debrief: string;
  sources?: Source[];
}

// ---------------------------------------------------------------------------------------------
// Ground School and Deck Academy
// ---------------------------------------------------------------------------------------------

export interface ExplainerBlock {
  heading: string;
  /** 1–3 short paragraphs separated by blank lines. */
  body: string;
  example?: string;
  cards?: CardName[];
  sources?: Source[];
}

export interface GroundSchoolModule {
  id: string;
  order: number;
  title: string;
  minutes: number;
  /** One line: what the returner will know after this module. */
  summary: string;
  /** Words/phrases introduced here (for a glossary). */
  keyTerms: string[];
  blocks: ExplainerBlock[];
  checks: CheckQuestion[];
  tableScenario?: TableScenario;
}

export type DeckSection = 'main' | 'extra' | 'side' | 'upgrade';

export type DeckRole =
  | 'engine'
  | 'normal-monster'
  | 'starter'
  | 'searcher'
  | 'extender'
  | 'trap-monster'
  | 'negation'
  | 'hand-trap'
  | 'removal'
  | 'summon-trap'
  | 'attack-trap'
  | 'revival'
  | 'protection'
  | 'draw'
  | 'floodgate'
  | 'boss'
  | 'extra-toolbox'
  | 'side-tech'
  | 'burn';

/** One card of the Primite Traps 70 (Main 40 / Extra 15 / Side 15), in the Library's ROLE/WANTS/ENABLES/MISTAKE style. */
export interface DeckCardEntry {
  name: CardName;
  section: DeckSection;
  copies: number;
  roles: DeckRole[];
  /** Other sections that also hold copies (Nibiru: 1 Main + 1 Side). */
  alsoIn?: { section: DeckSection; copies: number }[];
  /** ROLE: what the card is for, one sentence. */
  role: string;
  /** WHAT IT WANTS: conditions / what you need around it. */
  wants: string;
  /** WHAT IT ENABLES */
  enables: string;
  /** WHEN TO USE IT */
  whenToUse: string;
  /** COMMON MISTAKE */
  mistake: string;
  /** WHAT HAPPENS IF INTERRUPTED */
  interrupted: string;
  /** CARDS IT COMBINES WITH */
  combos: CardName[];
  /** Short plain-English summary of the official text. */
  beginner: string;
  /** Extra rules notes worth knowing at the table. */
  rulesNotes?: string[];
  judgeCall?: boolean;
  judgeCallReadings?: JudgeCallReadings;
  sources?: Source[];
}

export interface AcademyStage {
  id: string;
  order: number;
  title: string;
  goal: string;
  /** Cards this stage introduces (link to DeckCardEntry). */
  cards: CardName[];
  lessons: ExplainerBlock[];
  checks: CheckQuestion[];
  scenarios: TableScenario[];
}

// ---------------------------------------------------------------------------------------------
// Judge Trainer
// ---------------------------------------------------------------------------------------------

export type JudgeTopic =
  /** Reading card text: colon/semicolon, then / and if you do / also, targeting, costs. */
  | 'psct'
  /** Chains, Spell Speed, response windows, summon negation, Damage Step. */
  | 'chains'
  /** When Traps can be activated: Set turn, from hand, phase restrictions. */
  | 'trap-timing'
  /** Primite Traps' own cards. */
  | 'deck'
  /** Primite Traps cards vs the meta decks' cards. */
  | 'meta'
  /** Side decking, match procedure. */
  | 'tournament';

interface JudgeQuestionBase {
  id: string;
  topic: JudgeTopic;
  difficulty: Difficulty;
  prompt: string;
  explanation: string;
  sources: Source[];
  judgeCall?: boolean;
  judgeCallReadings?: JudgeCallReadings;
  tags?: string[];
}

/** Multiple choice (single answer unless `multi`). */
export interface JudgeMultipleChoice extends JudgeQuestionBase {
  kind: 'mc';
  options: ChoiceOption[];
  multi?: boolean;
}

export interface RespondCandidate {
  card: CardName;
  /** Where it is: "hand", "Set (Set last turn)", "Set this turn", "face-up field"... */
  location: string;
  /** Legal to activate in response right now. */
  canActivate: boolean;
  /** Activating it actually stops/answers the declared action (false for legal-but-pointless plays). */
  stopsIt: boolean;
  why: string;
}

/** "Can I respond?" drill: a board + a declared action; which listed cards can be activated. */
export interface JudgeRespondDrill extends JudgeQuestionBase {
  kind: 'respond';
  board: BoardSpec;
  declared: DeclaredAction;
  candidates: RespondCandidate[];
}

export type JudgeQuestion = JudgeMultipleChoice | JudgeRespondDrill;

// ---------------------------------------------------------------------------------------------
// Matchup Lab + opponent AI data
// ---------------------------------------------------------------------------------------------

export interface LineStep {
  n: number;
  /** What happens, faithful to the meta map. */
  action: string;
  card?: CardName;
  tags: InteractionKind[];
  /** false = inherent / not a chain link (only summon negation or zone denial stops it). */
  chainable: boolean;
  /** Running Special Summon count after this step, when the map gives it. */
  ssCount?: number;
  /** Your (Primite Traps) cards that can stop this step (and how). */
  answers?: { card: CardName; how: string }[];
  /** What the AI does if this step is negated/stopped (branching). */
  ifStopped?: string;
  note?: string;
}

export interface OppLine {
  id: string;
  name: string;
  /** Cards needed in hand to start. */
  needs: CardName[];
  steps: LineStep[];
  endBoard: {
    monsters: CardName[];
    spellTraps: CardName[];
    handAfter: string;
    interruptions: string[];
  };
}

export interface ChokePoint {
  step: string;
  why: string;
  answers: { card: CardName; how: string }[];
  playThrough: string;
}

export interface SideSwap {
  card: CardName;
  count: number;
  why: string;
}

export interface TheirSideIn {
  card: CardName;
  /** Copies in the representative side deck, when known. */
  count?: number;
  threat: string;
  answer: string;
}

export interface MatchupEntry {
  id: MatchupId;
  name: string;
  fidelity: 'full' | 'lite';
  /** Share within the 8-deck field (plan §3 table; count / 504). */
  fieldShare: number;
  /** Share of all top cuts since 2026-07-28 (meta_field.json `share`). */
  topCutShare: number;
  representative: { event: string; date: string; placement: string };
  /** Exactly three sentences. */
  identity: [string, string, string];
  /** Their main going-first lines, ordered, faithful to the map. */
  lines: OppLine[];
  /** Their going-second breaker plan (for AIs and the Matchup Lab). */
  goingSecondPlan: LineStep[];
  chokePoints: ChokePoint[];
  goingFirst: { set: CardName[]; hold: CardName[]; plan: string[] };
  goingSecond: { handTrapTargets: string[]; breakers: CardName[]; plan: string[] };
  /** Removal to keep for their real threat (not the first monster they play). */
  saveRemoval?: { card: CardName; why: string }[];
  sidePlan: { in: SideSwap[]; out: SideSwap[]; notes: string };
  theirSideIns: TheirSideIn[];
  /** Warnings: things in their deck that punish Primite Traps. */
  dangerCards: { card: CardName; why: string }[];
  sources: Source[];
}

// ---------------------------------------------------------------------------------------------
// Gotcha Gym puzzle specifications
// ---------------------------------------------------------------------------------------------

export type GotchaSkill =
  /** Hand traps: the right target (Ash the search that matters, Imperm, Droll). */
  | 'hand-trap'
  /** "When a monster is Summoned" Traps: Torrential Tribute, Bottomless Trap Hole. */
  | 'summon-trap'
  /** "When an attack is declared" Traps: Storming Mirror Force, Magic Cylinder. */
  | 'attack-trap'
  | 'drillbeam'
  | 'bagooska'
  | 'turn1-set'
  | 'lethal'
  | 'siding'
  | 'hold-your-fire';

export interface GotchaOption {
  id: string;
  text: string;
  cards?: CardName[];
  grade: Grade;
  why: string;
}

export interface GotchaSpec {
  id: string;
  title: string;
  skill: GotchaSkill;
  difficulty: Difficulty;
  matchup?: MatchupId;
  board: BoardSpec;
  /** The opponent's action (or null when the prompt is "your turn: what do you do?"). */
  opponentAction?: DeclaredAction;
  prompt: string;
  answerMode: 'choose-one' | 'choose-many' | 'sequence';
  options: GotchaOption[];
  /** The correct response(s) in one line. */
  solution: string;
  explanation: string;
  sources: Source[];
  judgeCall?: boolean;
  judgeCallReadings?: JudgeCallReadings;
}
