export type CardType = 'monster' | 'spell' | 'trap';
export type MonsterKind = 'normal' | 'effect' | 'fusion' | 'xyz' | 'link';
export type SpellKind = 'normal' | 'quick-play' | 'continuous' | 'field' | 'equip';
export type TrapKind = 'normal' | 'continuous' | 'counter';
export type LinkArrow = 'Top-Left' | 'Top' | 'Top-Right' | 'Left' | 'Right' | 'Bottom-Left' | 'Bottom' | 'Bottom-Right';

export interface CardData {
  id: string;
  name: string;
  konamiId: number | null;
  passcode: number;
  cardType: CardType;
  monsterKind?: MonsterKind;
  isPendulum?: boolean;
  isTuner?: boolean;
  spellKind?: SpellKind;
  trapKind?: TrapKind;
  attribute?: string;
  monsterType?: string;
  level?: number;
  rank?: number;
  linkRating?: number;
  linkArrows?: LinkArrow[];
  scale?: number;
  atk?: number | null;
  def?: number | null;
  officialText: string;
  pendulumText?: string;
  textSource: string;
  archetype?: string;
  setCodes?: string[];
  banStatus?: 'forbidden' | 'limited' | 'semi-limited' | null;
}

export type CardRole =
  | 'starter' | 'searcher' | 'extender' | 'wants-gy' | 'recursion' | 'fusion-enabler'
  | 'pendulum-utility' | 'interaction' | 'non-engine' | 'payoff' | 'brick-if-drawn' | 'going-second';

export interface CardContent {
  roles: CardRole[];
  role: string;          // ROLE
  wants: string;         // WHAT IT WANTS
  enables: string;       // WHAT IT ENABLES
  mistake: string;       // COMMON MISTAKE
  interrupted: string;   // WHAT HAPPENS IF INTERRUPTED
  combos: string[];      // CARDS IT COMBINES WITH (card ids)
  beginner: string;      // beginnerExplanation
}
