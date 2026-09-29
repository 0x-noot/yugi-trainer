import type { CardData, TrapMonsterStats } from '../cards/types';

export type PlayerId = 0 | 1;
export type Phase = 'draw' | 'standby' | 'main1' | 'battle' | 'main2' | 'end';
export type ZoneKind = 'deck' | 'hand' | 'gy' | 'banished' | 'extra' | 'mmz' | 'emz' | 'stz' | 'field' | 'pzone';
export interface Location { zone: ZoneKind; index?: number }

export type SummonKind = 'normal' | 'tribute' | 'flip' | 'special' | 'fusion' | 'synchro' | 'xyz' | 'link' | 'pendulum' | 'ritual';

export interface CardInstance {
  uid: string;
  cardId: string;
  owner: PlayerId;
  controller: PlayerId;
  loc: Location;
  faceUp: boolean;
  position: 'attack' | 'defense' | null;
  materials: string[];
  /** Name treatment granted by an effect (e.g. "treated as X while on the field"). */
  treatedAsName?: string;
  /** Effects negated: 'turn' until the End Phase (or negatedUntilTurn), 'field' while face-up on the field. */
  negated?: 'turn' | 'field';
  negatedUntilTurn?: number;
  cannotAttack?: boolean;
  destroyAtEnd?: boolean;
  banishIfLeavesField?: boolean;
  cannotActivate?: boolean;
  special?: boolean;
  fromExtra?: boolean;
  normalSummoned?: boolean;
  /** How it was last Summoned (undefined if it was Set or placed by a scenario). */
  summonKind?: SummonKind;
  /** How it was Summoned the last time it was on the field, kept after it leaves ("If this Xyz Summoned card is sent to the GY"). */
  lastSummonKind?: SummonKind;
  /** Id of the summon procedure used ("Special Summoned by its own procedure" etc.). */
  procedure?: string;
  summonedTurn?: number;
  attacks: number;
  atkMod: number;
  defMod?: number;
  permAtkMod?: number;
  /** Original ATK/DEF set on Summon (Tokens with "?" stats). */
  baseAtk?: number;
  baseDef?: number;
  battleProtectOnce?: boolean;
  softOpt: string[];
  entryId: number;
  sentToGYTurn?: number;
  fusionSummoned?: boolean;
  activatedTurn?: number;
  /** Turn a Spell/Trap was Set. */
  setTurn?: number;
  /** Set this turn but may still be activated this turn ("It can be activated this turn"). */
  canActivateSetTurn?: number;
  /** Set by an effect that forbids activation this turn. */
  lockedTurn?: number;
  linkMaterialFromExtra?: boolean;
  /** Card ids of the materials used for its Summon (Link/Synchro/Xyz/Fusion/Ritual). */
  summonMaterials?: string[];
  protectedThisTurn?: boolean;
  attackedTargets?: Record<string, number>;
  /** A Trap Card that Special Summoned itself as a monster: it is a monster AND still a Trap while on the field. */
  trapMonster?: TrapMonsterStats;
  /** Per-instance counters used by continuous effects (e.g. counting activations per player). */
  counters?: Record<string, number>;
  /** Free per-instance storage for card modules (cleared when the card leaves the field). */
  mem?: Record<string, unknown>;
  /** Level modifiers applied to this card by effects ("increase its Level by 3 until the end of this turn"); cleared when it moves. */
  levelMods?: LevelMod[];
}

/** A Level change applied to one card by an effect (see `addLevelMod` in state.ts). */
export interface LevelMod {
  /** Change (+3, -2 …). */
  d: number;
  /** Last turn number it applies ("until the end of this turn" = the current turn); undefined = while the card stays where it is. */
  untilTurn?: number;
  /** Name of the card that applied it (log / explain panels). */
  by?: string;
}

/**
 * A player-level restriction ("for the rest of this turn, you cannot Special Summon, except Tuners"). The state only holds
 * data; the rule itself is registered by the card module with `registerRestriction(id, …)` (continuous.ts) and applied by
 * `summonForbidden` / `activationForbidden` while `untilTurn >= turn`.
 */
export interface PlayerRestriction {
  id: string;
  /** Last turn number it applies (the current turn for "for the rest of this turn"). */
  untilTurn: number;
  data?: Record<string, unknown>;
  label?: string;
}

export interface ExtraDeckRestriction { uid: string; entryId: number }

export interface PlayerFlags {
  noAddFromDeck?: boolean;
  damageHalved?: boolean;
  noEffectDraw?: boolean;
  cannotAttackDirectly?: boolean;
  activatedCardOrEffectThisTurn?: boolean;
  fuwalos?: boolean; purulia?: boolean; meowls?: boolean;
  crossoutNames: string[];
  calledByNames: { name: string; untilTurn: number }[];
  skipNextDraw?: boolean;
  oppMonsterEffectThisTurn?: boolean;
  oppMonsterEffectInMyMain?: boolean;
  /** The opponent activated a monster effect in the hand or GY this turn (Dominus Spark/Spiral). */
  oppHandOrGYMonsterEffectThisTurn?: boolean;
  /** Dominus drawbacks: you cannot activate the effects of monsters with these Attributes for the rest of the Duel. */
  lockedAttributes: string[];
  /** Primite Lordly Lode: you cannot activate the effects of Special Summoned monsters on the field during this turn number. */
  noSpecialSummonedFieldEffectsTurn?: number;
  /** Cannot Normal or Special Summon for the rest of this turn (TY-PHON). */
  noSummonTurn?: number;
  /** Monsters Special Summoned from the Extra Deck, per turn number (TY-PHON's alternative procedure). */
  extraDeckSummonsByTurn: Record<number, number>;
  /** Monster effects this player activated this turn (activations, even if negated). */
  monsterEffectsActivated: number;
  /** Solemn Accusation: names that cannot be activated this turn. */
  bannedNamesThisTurn: string[];
  /** "The next battle or effect damage you take this turn becomes 0" (Griffoh): the turn number it applies to; consumed by the next damage. */
  damageShieldTurn?: number;
  /** Player-level restrictions registered with `registerRestriction` (continuous.ts). */
  restrictions?: PlayerRestriction[];
  /** Free storage for card modules; reset at the end of each turn. */
  turnMem: Record<string, unknown>;
  /** Free storage for card modules; kept for the whole Duel. */
  duelMem: Record<string, unknown>;
}

export interface PlayerState {
  lp: number;
  deck: string[];
  hand: string[];
  gy: string[];
  banished: string[];
  extra: string[];
  mmz: (string | null)[];
  stz: (string | null)[];
  pzone: (string | null)[];
  field: string | null;
  normalSummonUsed: boolean;
  pendulumSummonUsed: boolean;
  summonsThisTurn: number;
  /** Hard once-per-turn keys "Card Name::effect" */
  hopt: string[];
  /** Names of Spell/Trap Cards activated this turn ("You can only activate 1 X per turn"). */
  activatedNames: string[];
  flags: PlayerFlags;
}

export type GameEvent =
  | { t: 'summon'; uid: string; kind: SummonKind; player: PlayerId; fromExtra?: boolean; from: ZoneKind; zone: Location; procedure?: string }
  | { t: 'set'; uid: string; player: PlayerId; zone: ZoneKind; byEffect: boolean }
  | { t: 'summonNegated'; uid: string; player: PlayerId; by: string }
  | { t: 'toGY'; uid: string; from: ZoneKind; byEffect: boolean; asFusionMaterial?: boolean; asMaterial?: 'fusion' | 'synchro' | 'xyz' | 'link' | 'ritual' | 'tribute'; fromField: boolean; player: PlayerId; effectCard?: string; byPlayer?: PlayerId }
  | { t: 'banished'; uid: string; from: ZoneKind; player: PlayerId; faceDown?: boolean; byPlayer?: PlayerId }
  | { t: 'toHand'; uid: string; from: ZoneKind; player: PlayerId }
  | { t: 'toExtra'; uid: string; from: ZoneKind; faceUp: boolean; player: PlayerId }
  | { t: 'toDeck'; uid: string; from: ZoneKind; player: PlayerId }
  | { t: 'activate'; linkId: number; effectId: string; uid: string; player: PlayerId; label: string; cardActivation: boolean; cardType: 'monster' | 'spell' | 'trap'; fromZone: ZoneKind }
  | { t: 'resolve'; linkId: number; effectId: string; uid: string; negated: boolean }
  | { t: 'negate'; linkId: number; by: string; kind?: 'activation' | 'effect'; /** negated when it resolved (continuous lock / negated card), not by a Chain Link */ atResolution?: boolean }
  | { t: 'negateCard'; uid: string; by: string }
  | { t: 'draw'; player: PlayerId; uids: string[] }
  | { t: 'lp'; player: PlayerId; delta: number; reason: string }
  | { t: 'destroy'; uid: string; by: 'battle' | 'effect'; player: PlayerId; byPlayer?: PlayerId }
  | { t: 'attack'; attacker: string; target: string | null }
  /** Start of the Damage Step ("At the start of the Damage Step, if this card battles …") */
  | { t: 'damageStep'; attacker: string; target: string | null }
  | { t: 'battleResult'; attacker: string; target: string | null; damage: number; destroyed: string[] }
  | { t: 'phase'; phase: Phase; turn: number; turnPlayer: PlayerId }
  | { t: 'placeScale'; uid: string; player: PlayerId }
  | { t: 'detach'; uid: string; materials: string[] }
  | { t: 'attach'; uid: string; materials: string[] }
  | { t: 'fusionSummonDone'; uid: string; player: PlayerId; materials: string[] }
  | { t: 'reveal'; uids: string[]; player: PlayerId }
  | { t: 'log'; text: string }
  | { t: 'illegal'; text: string };

export type EffectTag =
  /** adds a card from the Deck to the hand (Ash Blossom, Dominus Purge, Droll) */
  | 'search'
  /** Special Summons from the Deck (Ash Blossom) */
  | 'ssFromDeck'
  /** sends a card from the Deck to the GY (Ash Blossom) */
  | 'sendDeckToGY'
  /** Special Summons a monster (Dominus Impulse, Solemn Warning, Solemn Strike) */
  | 'specialSummon'
  | 'fusionSummon'
  | 'ritualSummon'
  | 'synchroSummon'
  /** Special Summons a Monster Card from the GY (Ghost Belle) */
  | 'ssFromGY'
  /** adds a card from the GY to the hand/Deck/Extra Deck (Ghost Belle) */
  | 'gyToHand'
  /** banishes a card from the GY (Ghost Belle) */
  | 'banishFromGY'
  | 'negate'
  | 'destroy'
  | 'banish'
  | 'bounce'
  | 'draw'
  | 'addToHand'
  | 'setFromDeck'
  | 'burn';

export interface ChainLink {
  id: number;
  effectId: string;
  uid: string;
  cardId: string;
  controller: PlayerId;
  label: string;
  targets: string[];
  data: Record<string, unknown>;
  negated: boolean;
  /** 'activation' = the activation was negated (the card goes to the GY even if it is a Continuous/Field card); 'effect' = only the effect. */
  negatedKind?: 'activation' | 'effect';
  negatedBy?: string;
  tags: EffectTag[];
  speed: 1 | 2 | 3;
  fromZone: ZoneKind;
  /** Activation of a Spell/Trap CARD (from the hand or Set), as opposed to an effect of a card. */
  cardActivation: boolean;
  /** Type of the card at activation (a Trap Monster activating its Trap effect is a 'trap'). */
  cardType: 'monster' | 'spell' | 'trap';
  /** An effect of a monster card (activated in any location). */
  monsterEffect: boolean;
  /** Attribute / position of the monster at activation (restrictions and Bagooska use them). */
  attribute?: string;
  positionAtActivation?: 'attack' | 'defense' | null;
  /** Entry id of the card when activated, to know if it is still "that card" at resolution. */
  entryId: number;
  /** "The activation … cannot be negated" (Magical Meltdown, "this card's activation cannot be negated"): negating the ACTIVATION
   *  fails (Solemn Warning / Solemn Judgment can be activated but do nothing); negating the EFFECT still works. */
  activationUnnegatable?: boolean;
  /** "Neither player can activate cards or effects in response to this card's activation" (Super Polymerization). */
  noResponses?: boolean;
}

export interface PromptOption { label: string; value: unknown; uid?: string; group?: string; hint?: string }
export interface Prompt {
  key: string;
  title: string;
  options: PromptOption[];
  min: number;
  max: number;
  player: PlayerId;
  cancelable?: boolean;
  /**
   * `ctx.chooseMany` prompts: the answer is a LIST of option values, even when min = max = 1 (which otherwise looks
   * exactly like a single `ctx.choose`). Use `isMultiPrompt(prompt)` (engine/ai.ts) to decide how to answer.
   */
  multi?: boolean;
}

export interface TriggerRef { uid: string; effectId: string; label: string; player: PlayerId; eventIndex: number; mandatory?: boolean; armed?: boolean }

/**
 * Who has priority right now.
 * - response: a Chain is being built; `player` may add a Chain Link or pass (2 consecutive passes resolve the Chain).
 * - trigger:  Trigger Effects are waiting (SEGOC: turn player's first); `player` activates them or declines the rest.
 * - attack:   an attack was declared; the defending player may respond (then the attacker).
 * - summon:   a monster "would be Summoned" (inherent Summon): only Summon-negation (Solemn Warning/Judgment/Strike) can be used.
 * - quick:    open game state, priority handed to the non-turn player (after a Summon, a resolved Chain, a phase change).
 */
export interface ResponseWindow {
  kind: 'response' | 'trigger' | 'attack' | 'summon' | 'quick';
  player: PlayerId;
  passes: number;
}

export type Command =
  | { type: 'normalSummon'; uid: string; zone?: number; position?: 'attack' | 'defense'; tributes?: string[]; choices?: unknown[] }
  | { type: 'setMonster'; uid: string; zone?: number; tributes?: string[]; choices?: unknown[] }
  | { type: 'activate'; uid: string; effectId: string; choices?: unknown[] }
  | { type: 'setSpellTrap'; uid: string; choices?: unknown[] }
  | { type: 'placeScale'; uid: string; choices?: unknown[] }
  | { type: 'pendulumSummon'; uids?: string[]; zones?: Location[]; choices?: unknown[] }
  /** `position`: Xyz Monsters can be Summoned in face-up Attack or face-up Defense Position (default Attack). */
  | { type: 'xyzSummon'; uid: string; materials?: string[]; zone?: Location; position?: 'attack' | 'defense'; choices?: unknown[] }
  | { type: 'linkSummon'; uid: string; materials?: string[]; zone?: Location; choices?: unknown[] }
  | { type: 'synchroSummon'; uid: string; materials?: string[]; zone?: Location; choices?: unknown[] }
  /** Summon by a card's own procedure (Black Chaos, alternative Xyz such as AA-ZEUS, Nomi…). */
  | { type: 'procedureSummon'; uid: string; procId: string; choices?: unknown[] }
  | { type: 'attack'; uid: string; target: string | null; choices?: unknown[] }
  | { type: 'changePosition'; uid: string; choices?: unknown[] }
  | { type: 'pass'; choices?: unknown[] }
  | { type: 'declineTriggers'; choices?: unknown[] }
  | { type: 'nextPhase'; choices?: unknown[] }
  | { type: 'endTurn'; choices?: unknown[] };

export interface Pending {
  cmd: Command;
  prompt: Prompt;
  /** Why the last answer was rejected (the prompt is asked again). */
  error?: string;
  /** How many answers in a row this prompt rejected (drivers switch to `validAnswer` after a few: engine/ai.ts). */
  rejected?: number;
}

/** A monster that "would be Summoned" (inherent Summon waiting for the Summon-negation window). */
export interface SummonInProgress {
  uids: string[];
  player: PlayerId;
  kind: SummonKind;
  from: ZoneKind[];
  procedure?: string;
  negated: string[];
}

export interface DelayedAction {
  kind: 'returnBanished' | 'endPhase';
  uid: string;
  zone?: Location;
  position?: 'attack' | 'defense';
  /** For kind 'endPhase': an effect id resolved as a plain function during the End Phase (see effects/types registerDelayed). */
  action?: string;
  player?: PlayerId;
  turn?: number;
  data?: Record<string, unknown>;
}

export interface GameState {
  cards: Record<string, CardInstance>;
  players: [PlayerState, PlayerState];
  emz: (string | null)[];
  turn: number;
  turnPlayer: PlayerId;
  phase: Phase;
  chain: ChainLink[];
  nextLinkId: number;
  window: ResponseWindow | null;
  triggers: TriggerRef[];
  events: GameEvent[];
  eventCursor: number;
  openCursor: number;
  /** Index of the first event of the current phase (Pot of Extravagance: "At the start of your Main Phase 1"). */
  phaseStart: number;
  rng: number;
  nextUid: number;
  nextEntryId: number;
  pending: Pending | null;
  /**
   * The attack in progress. `stage`: 'declare' = Battle Step, 'damage' = Damage Step (until damage calculation).
   * `oppCount`: monsters the defender controlled at the attack declaration (a change causes a replay).
   * `dsOffered`: the Damage Step activation window (Counter Traps, ATK/DEF modifiers) was already offered.
   */
  battle: { attacker: string; target: string | null; stage?: 'declare' | 'damage'; oppCount?: number; dsOffered?: boolean } | null;
  /** Replay: this monster may declare its attack again (new target or directly), or the turn player may do something else. */
  battleReplay?: { uid: string; entryId: number } | null;
  /** After damage calculation, until the Damage Step ends: only Counter Traps (and Trigger Effects) can be activated. */
  damageStepAfterCalc?: boolean;
  /** Summons performed "immediately after this effect resolves" by Chain Link 1: they happen once the Chain is over (Summon-negation window). */
  summonQueue?: { uids: string[]; player: PlayerId; kind: SummonKind; from: ZoneKind[]; procedure?: string }[];
  result: { winner: PlayerId | null; reason: string } | null;
  lastError: string | null;
  resolvingLink?: number | null;
  delayed: DelayedAction[];
  /** Inherent Summon waiting for the Summon-negation window. */
  summoning: SummonInProgress | null;
  /** Infinite Impermanence: Spell/Trap effects in these columns (player 0's point of view) are negated during `turn`. */
  columnNegations: { col: number; turn: number; except?: string }[];
  /** The turn player asked to end the turn; the End Phase opened a window. The driver finishes the turn when it closes. */
  endTurnRequested?: boolean;
  /** Quick windows already offered at this event index (avoid re-offering when nothing changed). */
  quickOfferedAt?: number;
  /**
   * The last successful Summon, for "When a monster is Summoned" activations (Torrential Tribute, Bottomless Trap Hole):
   * set when an inherent Summon succeeds (after the Summon-negation window) or when the last Chain Link that resolved
   * Summoned. `at` = event index; the moment lasts until the game moves on (see `summonResponse` in commands.ts).
   */
  summonMoment?: { uids: string[]; player: PlayerId; kind: SummonKind; at: number } | null;
}

export type CardDataLookup = (id: string) => CardData;
