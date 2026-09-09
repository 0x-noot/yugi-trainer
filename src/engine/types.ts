import type { CardData } from '../cards/types';

export type PlayerId = 0 | 1;
export type Phase = 'draw' | 'standby' | 'main1' | 'battle' | 'main2' | 'end';
export type ZoneKind = 'deck' | 'hand' | 'gy' | 'banished' | 'extra' | 'mmz' | 'emz' | 'stz' | 'field' | 'pzone';
export interface Location { zone: ZoneKind; index?: number }

export interface CardInstance {
  uid: string;
  cardId: string;
  owner: PlayerId;
  controller: PlayerId;
  loc: Location;
  faceUp: boolean;
  position: 'attack' | 'defense' | null;
  materials: string[];
  treatedAsName?: string;
  negated?: 'turn' | 'field';
  cannotAttack?: boolean;
  destroyAtEnd?: boolean;
  banishIfLeavesField?: boolean;
  cannotActivate?: boolean;
  special?: boolean;
  fromExtra?: boolean;
  normalSummoned?: boolean;
  summonedTurn?: number;
  attacks: number;
  atkMod: number;
  battleProtectOnce?: boolean;
  attackAllTwice?: boolean;
  softOpt: string[];
  entryId: number;
  sentToGYTurn?: number;
  fusionSummoned?: boolean;
  activatedTurn?: number;
  setTurn?: number;
  lockedTurn?: number;
  negatedUntilTurn?: number;
  linkMaterialFromExtra?: boolean;
  protectedThisTurn?: boolean;
  attackedTargets?: Record<string, number>;
  permAtkMod?: number;
}

export interface ExtraDeckRestriction { uid: string; entryId: number }

export interface PlayerFlags {
  noAddFromDeck?: boolean;
  extraDeckLunalightOnly: ExtraDeckRestriction[];
  masqueradeGYMaterial?: boolean;
  damageHalved?: boolean;
  noEffectDraw?: boolean;
  onlyBeastWarriorLinkMaterial?: boolean;
  cannotAttackDirectly?: boolean;
  activatedCardOrEffectThisTurn?: boolean;
  fuwalos?: boolean; purulia?: boolean; meowls?: boolean;
  noBattlePhaseActivations?: boolean; // Kaleido Chick banished effect (applied to opponent)
  crossoutNames: string[];
  calledByNames: { name: string; untilTurn: number }[];
  perfumeDancerDebuff?: boolean;
  skipNextDraw?: boolean;
  oppMonsterEffectThisTurn?: boolean;
  oppMonsterEffectInMyMain?: boolean;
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
  hopt: string[];
  activatedNames: string[];
  flags: PlayerFlags;
}

export type GameEvent =
  | { t: 'summon'; uid: string; kind: 'normal' | 'special' | 'fusion' | 'xyz' | 'link' | 'pendulum' | 'set'; player: PlayerId; fromExtra?: boolean; from: ZoneKind; zone: Location }
  | { t: 'toGY'; uid: string; from: ZoneKind; byEffect: boolean; asFusionMaterial?: boolean; fromField: boolean; player: PlayerId; effectCard?: string }
  | { t: 'banished'; uid: string; from: ZoneKind; player: PlayerId }
  | { t: 'toHand'; uid: string; from: ZoneKind; player: PlayerId }
  | { t: 'toExtra'; uid: string; from: ZoneKind; faceUp: boolean; player: PlayerId }
  | { t: 'toDeck'; uid: string; from: ZoneKind; player: PlayerId }
  | { t: 'activate'; linkId: number; effectId: string; uid: string; player: PlayerId; label: string }
  | { t: 'resolve'; linkId: number; effectId: string; uid: string; negated: boolean }
  | { t: 'negate'; linkId: number; by: string }
  | { t: 'negateCard'; uid: string; by: string }
  | { t: 'draw'; player: PlayerId; uids: string[] }
  | { t: 'lp'; player: PlayerId; delta: number; reason: string }
  | { t: 'destroy'; uid: string; by: 'battle' | 'effect'; player: PlayerId }
  | { t: 'attack'; attacker: string; target: string | null }
  | { t: 'battleResult'; attacker: string; target: string | null; damage: number; destroyed: string[] }
  | { t: 'phase'; phase: Phase; turn: number; turnPlayer: PlayerId }
  | { t: 'placeScale'; uid: string; player: PlayerId }
  | { t: 'detach'; uid: string; materials: string[] }
  | { t: 'attach'; uid: string; materials: string[] }
  | { t: 'fusionSummonDone'; uid: string; player: PlayerId; materials: string[] }
  | { t: 'log'; text: string }
  | { t: 'illegal'; text: string };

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
  negatedBy?: string;
  tags: EffectTag[];
  speed: 1 | 2 | 3;
  fromZone: ZoneKind;
}

export type EffectTag = 'search' | 'ssFromDeck' | 'sendDeckToGY' | 'specialSummon' | 'fusionSummon' | 'negate' | 'destroy' | 'draw' | 'addToHand';

export interface PromptOption { label: string; value: unknown; uid?: string; group?: string; hint?: string }
export interface Prompt {
  key: string;
  title: string;
  options: PromptOption[];
  min: number;
  max: number;
  player: PlayerId;
  cancelable?: boolean;
}

export interface TriggerRef { uid: string; effectId: string; label: string; player: PlayerId; eventIndex: number }

export interface ResponseWindow {
  kind: 'response' | 'trigger' | 'attack';
  player: PlayerId;
  passes: number;
}

export type Command =
  | { type: 'normalSummon'; uid: string; zone: number; position: 'attack' | 'defense'; tributes?: string[]; choices?: unknown[] }
  | { type: 'setMonster'; uid: string; zone: number; choices?: unknown[] }
  | { type: 'activate'; uid: string; effectId: string; choices?: unknown[] }
  | { type: 'setSpellTrap'; uid: string; choices?: unknown[] }
  | { type: 'placeScale'; uid: string; choices?: unknown[] }
  | { type: 'pendulumSummon'; uids?: string[]; zones?: Location[]; choices?: unknown[] }
  | { type: 'xyzSummon'; uid: string; materials: string[]; zone?: Location; choices?: unknown[] }
  | { type: 'linkSummon'; uid: string; materials: string[]; zone?: Location; choices?: unknown[] }
  | { type: 'attack'; uid: string; target: string | null; choices?: unknown[] }
  | { type: 'changePosition'; uid: string; choices?: unknown[] }
  | { type: 'pass'; choices?: unknown[] }
  | { type: 'declineTriggers'; choices?: unknown[] }
  | { type: 'nextPhase'; choices?: unknown[] }
  | { type: 'endTurn'; choices?: unknown[] };

export interface Pending { cmd: Command; prompt: Prompt; error?: string }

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
  rng: number;
  nextUid: number;
  nextEntryId: number;
  pending: Pending | null;
  battle: { attacker: string; target: string | null } | null;
  result: { winner: PlayerId; reason: string } | null;
  lastError: string | null;
  resolvingLink?: number | null;
  delayed: { kind: 'returnBanished'; uid: string; zone: Location; position: 'attack' | 'defense' }[];
}

export type CardDataLookup = (id: string) => CardData;
