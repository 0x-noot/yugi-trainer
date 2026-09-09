import type { CardInstance, ChainLink, EffectTag, GameEvent, GameState, Location, PlayerId, Prompt, PromptOption, ZoneKind } from '../types';

export type EffectKind = 'ignition' | 'trigger' | 'quick' | 'spell' | 'trap' | 'pendulum';
export type FromZone = 'hand' | 'field' | 'gy' | 'pzone' | 'extra' | 'banished' | 'set' | 'deck';

export class NeedDecision { constructor(public prompt: Prompt) {} }
export class IllegalChoice extends Error { constructor(message: string) { super(message); this.name = 'IllegalChoice'; } }

export interface ChoiceStream { choices: unknown[]; i: number; keyCounter: number }

export interface Ctx {
  s: GameState;
  player: PlayerId;
  card: CardInstance;
  link?: ChainLink;
  stream: ChoiceStream;
  /** Events of the trigger batch (for trigger effects) */
  batch: GameEvent[];
  choose<T = unknown>(title: string, options: PromptOption[], opts?: { cancelable?: boolean }): T;
  chooseMany<T = unknown>(title: string, options: PromptOption[], min: number, max: number): T[];
  chooseZone(opts: { fromExtra: boolean; needsLink: boolean; player?: PlayerId }): Location;
  data: Record<string, unknown>;
}

export interface EffectDef {
  id: string;
  cardId: string;
  label: string;
  kind: EffectKind;
  from: FromZone[];
  opt: 'hard' | 'soft' | 'none';
  optKey?: string;
  tags: EffectTag[] | ((ctx: Ctx) => EffectTag[]);
  speed: 1 | 2 | 3;
  mandatory?: boolean;
  phases?: ('main1' | 'main2' | 'battle' | 'standby' | 'draw' | 'end')[];
  oppTurnOnly?: boolean;
  trigger?: (ev: GameEvent, card: CardInstance, s: GameState) => boolean;
  condition?: (s: GameState, card: CardInstance, player: PlayerId) => boolean;
  activate?: (ctx: Ctx) => void;
  resolve: (ctx: Ctx) => void;
  rule?: string;
  negatableOnField?: boolean;
}

export const registry = new Map<string, EffectDef[]>();
export const effectById = new Map<string, EffectDef>();
export function register(defs: EffectDef[]) {
  for (const d of defs) {
    const list = registry.get(d.cardId) ?? [];
    if (!list.some((x) => x.id === d.id)) list.push(d);
    registry.set(d.cardId, list);
    effectById.set(d.id, d);
  }
}
export function effectsOf(cardId: string): EffectDef[] { return registry.get(cardId) ?? []; }
export function getEffect(id: string): EffectDef {
  const e = effectById.get(id);
  if (!e) throw new Error(`Unknown effect ${id}`);
  return e;
}
export function zoneToFrom(z: ZoneKind, faceUp: boolean): FromZone {
  switch (z) {
    case 'hand': return 'hand';
    case 'gy': return 'gy';
    case 'banished': return 'banished';
    case 'extra': return 'extra';
    case 'pzone': return 'pzone';
    case 'mmz': case 'emz': case 'field': return 'field';
    case 'stz': return faceUp ? 'field' : 'set';
    default: return 'deck';
  }
}
