# Regenerates src/content/cardIndex.ts from the ygo-meta-breaker data (official TCG texts + 2026-09-21 F&L).
# Usage: python3 docs/content/gen_card_index.py   (add names to the lists below when new cards are referenced)
import json
import os, sys
D='/Users/noot/ygo-meta-breaker/data/'
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'content', 'cardIndex.ts')
t=json.load(open(D+'tagged.json'))
by={c['name']:c for c in t}
idmap={}
for c in t:
  for a in c.get('alt_ids',[c['id']]): idmap[a]=c
  idmap[c['id']]=c
fl=json.load(open(D+'konami_tcg_list_2026-09-21.json'))
status={v['name']:v['status'] for v in fl.values()}
L=json.load(open('/Users/noot/ygo-meta-breaker/work/redteam/ODION_real.json'))
names=[]
def add(n):
  if n not in by: raise SystemExit('MISSING '+n)
  if n not in names: names.append(n)
for part in ['main','extra','side']:
  for n in L[part]: add(n)
for n in ['Solemn Accusation','Dominus Spark','Dominus Spiral','Anubis the Last Judge','Merciless Scorpion of Serket','Temple of the Kings','Embodiment of Apophis','Rainbow Bridge Bifrost','Gemini Elf','Dimension Shifter','PSY-Framelord Omega']: add(n)
mf=json.load(open(D+'meta_field.json'))
for e in mf['field']:
  for part in ['main','extra','side']:
    for x in e['list'][part]: add(idmap[x]['name'])
for n in ["Harpie's Feather Duster",'Lightning Storm','Evenly Matched','Pot of Sloth','Illusion Gate','Lava Golem','Triple Tactics Talent','Mannadium Reframing','Mistaken Arrest','Santa Claws','Chaos Hunter','Over Tuning','Kewl Tune Rotary','Bystial Magnamhut','Effect Veiler','Arcanite Magician','Different Dimension Ground','Crossout Designator','Psychic End Punisher','A Bao A Qu, the Lightless Shadow','Nibiru, the Primal Being','D.D. Crow','Cosmic Cyclone','Mystical Space Typhoon','Dark Ruler No More','Thunder King Rai-Oh','Triple Tactics Thrust','Pot of Desires','Polymerization','Protectcode Talker','Archlord Kristya','Kewl Tune Playlist','Forbidden Droplet','Dimensional Fissure']: add(n)
def kind(c):
  f=c['frame']
  if f=='spell': return 'spell'
  if f=='trap': return 'trap'
  return 'monster'
def esc(s): return json.dumps(s, ensure_ascii=False)
lines=[]
for n in names:
  c=by[n]; k=kind(c)
  parts=['passcode: %d'%c['id'], "cardType: '%s'"%k]
  if k=='monster':
    parts.append('frame: %s'%esc(c['frame']))
    parts.append('monsterType: %s'%esc(c['race']))
    parts.append('attribute: %s'%esc(c['attribute']))
    if c['frame']=='link': parts.append('link: %d'%c['linkval'])
    elif c['frame']=='xyz': parts.append('rank: %d'%c['level'])
    else: parts.append('level: %d'%c['level'])
    parts.append('atk: %s'%('null' if c['atk'] in (None,-1) else c['atk']))
    if c['frame']!='link': parts.append('def: %s'%('null' if c['def'] in (None,-1) else c['def']))
    if 'Tuner' in c['type']: parts.append('tuner: true')
  else:
    parts.append('subtype: %s'%esc(c['race']))
  st=status.get(n)
  if st: parts.append("status: '%s'"%st)
  lines.append('  %s: { %s },'%(esc(n), ', '.join(parts)))
hdr='''// GENERATED from /Users/noot/ygo-meta-breaker/data/tagged.json (official TCG texts/stats) and
// konami_tcg_list_2026-09-21.json (F&L status). Do not hand-edit; regenerate instead (see docs/content/CONTENT_NOTES.md).
// Every card name used anywhere in src/content must be a key of CARD_INDEX, so typos fail type-checking.

export interface CardIndexEntry {
  passcode: number;
  cardType: 'monster' | 'spell' | 'trap';
  /** Monsters only: normal/effect/ritual/fusion/synchro/xyz/link/effect_pendulum... (ygoprodeck frame). */
  frame?: string;
  monsterType?: string;
  attribute?: string;
  level?: number;
  rank?: number;
  link?: number;
  atk?: number | null;
  def?: number | null;
  tuner?: boolean;
  /** Spells/Traps only: Normal, Quick-Play, Continuous, Field, Ritual, Counter, Equip. */
  subtype?: string;
  /** Status on the 2026-09-21 TCG Forbidden & Limited list; absent = unlimited. */
  status?: 'Forbidden' | 'Limited' | 'Semi-Limited';
}

export const CARD_INDEX = {
'''
open(OUT,'w').write(hdr+'\n'.join(lines)+'''
} as const satisfies Record<string, CardIndexEntry>;

export type CardName = keyof typeof CARD_INDEX;

/** Tokens are not cards; they only appear on boards. */
export type TokenName = 'Mech Beast Token' | 'Primal Being Token';

export const cardImageUrl = (name: CardName): string =>
  `https://images.ygoprodeck.com/images/cards/${CARD_INDEX[name].passcode}.jpg`;
''')
print(len(names))
