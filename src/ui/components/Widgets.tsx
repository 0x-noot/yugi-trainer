import { useState } from 'react';
import { getCard } from '../../cards';
import { CardTile } from './CardTile';
import { rolesFor } from '../../cards/content';

const ZONES = ['Main Monster Zone', 'Spell & Trap Zone', 'Pendulum Zone', 'Extra Monster Zone', 'Field Zone', 'Graveyard', 'Banished', 'Extra Deck (face-down)', 'Extra Deck (face-up)', 'Deck', 'Under an Xyz Monster'] as const;
const TASKS: { text: string; cardId: string; answer: (typeof ZONES)[number]; why: string }[] = [
  { text: 'You Normal Summon The Man with the Mark. Where is it placed?', cardId: 'the-man-with-the-mark', answer: 'Main Monster Zone', why: 'Main Deck monsters are Summoned to your 5 Main Monster Zones.' },
  { text: 'You activate Treasures of the Kings. Where does it go?', cardId: 'treasures-of-the-kings', answer: 'Field Zone', why: 'Field Spells go to the Field Zone (and Treasures is called "Temple of the Kings" while it is there).' },
  { text: 'Apophis the Serpent Special Summons itself. Where does it end up?', cardId: 'apophis-the-serpent', answer: 'Main Monster Zone', why: 'A Trap Monster leaves the Spell & Trap Zone and occupies a Main Monster Zone — it is still a Trap.' },
  { text: 'You Link Summon Link Spider with no other Link Monsters on your field. Where must it go?', cardId: 'link-spider', answer: 'Extra Monster Zone', why: 'Link Monsters from the Extra Deck go to the EMZ or a linked zone; you have no linked zone yet.' },
  { text: 'Primite Drillbeam banishes their monster. Which pile?', cardId: 'primite-drillbeam', answer: 'Banished', why: 'Banished cards are kept face-up next to the GY.' },
  { text: 'Apophis the Serpent becomes Xyz Material for Number 41: Bagooska. Where is it physically?', cardId: 'number-41-bagooska-the-terribly-tired-tapir', answer: 'Under an Xyz Monster', why: 'Xyz Materials sit under the Xyz Monster; they are not on the field.' },
  { text: 'Ash Blossom is discarded as a cost. Where?', cardId: 'ash-blossom-and-joyous-spring', answer: 'Graveyard', why: 'Discards go to the GY face-up.' },
  { text: 'You Synchro Summon Ancient Fairy Life Dragon while Link Spider sits in your EMZ. Where can it go?', cardId: 'ancient-fairy-life-dragon', answer: 'Main Monster Zone', why: 'Since 2020, Fusion/Synchro/Xyz can be Summoned to ANY Main Monster Zone.' },
  { text: 'Divine Serpent Apophis is returned "to the hand" by an effect. Where does it go?', cardId: 'divine-serpent-apophis', answer: 'Extra Deck (face-down)', why: 'Extra Deck monsters that would go to the hand return to the Extra Deck instead.' },
];
export function ZonePlacementWidget(props: { onDone: () => void }) {
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const t = TASKS[i];
  if (!t) return <div className="panel-strong p-5"><div className="font-display">Zone placement complete</div><div className="text-sm text-moon-300">{score}/{TASKS.length} correct on first try.</div></div>;
  return (
    <div className="panel-strong p-5">
      <div className="mb-1 eyebrow">Virtual tabletop · {i + 1}/{TASKS.length}</div>
      <div className="flex items-start gap-3"><CardTile cardId={t.cardId} size="md" static /><div className="font-semibold">{t.text}</div></div>
      <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-3">{ZONES.map((z) => <button key={z} disabled={picked !== null} onClick={() => { setPicked(z); if (z === t.answer) setScore((s) => s + 1); }} className={`min-h-[40px] rounded-xl px-3 py-2 text-sm transition-colors ${picked === z ? (z === t.answer ? 'bg-emerald-500/15 ring-1 ring-emerald-400' : 'bg-rose-500/15 ring-1 ring-rose-400') : picked && z === t.answer ? 'ring-1 ring-emerald-400/60' : 'bg-white/[0.05] hairline hover:bg-white/[0.09]'}`}>{z}</button>)}</div>
      {picked && <div className="mt-2 text-sm text-moon-200">{picked === t.answer ? '✓ ' : '✗ '}{t.why}<button className="btn-ghost ml-2 !py-0.5 text-xs" onClick={() => { setPicked(null); if (i + 1 >= TASKS.length) props.onDone(); setI(i + 1); }}>Next</button></div>}
    </div>
  );
}

interface Seg { text: string; kind: 'cond' | 'act' | 'res' | 'plain' }
const PSCT: { cardId: string; segs: Seg[]; note: string }[] = [
  { cardId: 'the-man-with-the-mark', segs: [{ text: 'If this card is Normal or Special Summoned:', kind: 'cond' }, { text: ' You can take 1 "Temple of the Kings", or 1 Spell/Trap that mentions it, from your Deck and either add it to your hand or send it to the GY.', kind: 'res' }, { text: ' You can only use this effect of "The Man with the Mark" once per turn.', kind: 'plain' }], note: 'No semicolon: nothing happens at activation. The last sentence (naming the card) is a HARD once per turn.' },
  { cardId: 'primite-dragon-ether-beryl', segs: [{ text: 'You can Tribute this card;', kind: 'act' }, { text: ' send 1 Normal Monster from your Deck to the GY.', kind: 'res' }], note: 'The Tribute is before the semicolon: a cost. If the effect is negated, the Tribute stays paid.' },
  { cardId: 'dominus-purge', segs: [{ text: 'When a card or effect is activated that includes an effect that adds a card(s) from the Deck to the hand:', kind: 'cond' }, { text: ' Negate that effect, then if you have a Trap in your GY, destroy that card.', kind: 'res' }], note: '"When … is activated": chain it directly. "then" = the destruction happens after the negation, only if you have a Trap in your GY.' },
  { cardId: 'ash-blossom-and-joyous-spring', segs: [{ text: 'When a card or effect is activated that includes any of these effects (Quick Effect):', kind: 'cond' }, { text: ' You can discard this card;', kind: 'act' }, { text: ' negate that effect.', kind: 'res' }, { text: ' You can only use this effect of "Ash Blossom & Joyous Spring" once per turn.', kind: 'plain' }], note: 'Condition (when), cost (discard), resolution (negate). The last sentence is a HARD once per turn (names the card).' },
];
export function PsctWidget(props: { onDone: () => void }) {
  const [i, setI] = useState(0);
  const [labels, setLabels] = useState<Record<number, Seg['kind']>>({});
  const [checked, setChecked] = useState(false);
  const c = PSCT[i];
  if (!c) return <div className="panel p-4 font-display">PSCT highlighter complete</div>;
  const kinds: { k: Seg['kind']; label: string; cls: string }[] = [{ k: 'cond', label: 'Condition (before :)', cls: 'psct-cond' }, { k: 'act', label: 'Activation / cost / target (before ;)', cls: 'psct-act' }, { k: 'res', label: 'Resolution (effect)', cls: 'psct-res' }, { k: 'plain', label: 'Restriction text', cls: 'bg-white/10 rounded px-0.5' }];
  const allRight = c.segs.every((s, j) => labels[j] === s.kind);
  return (
    <div className="panel-strong p-5">
      <div className="mb-1 eyebrow">PSCT highlighter · {getCard(c.cardId).name}</div>
      <div className="text-sm text-moon-300">Tap each segment and label it. Legend: {kinds.map((k) => <span key={k.k} className={`${k.cls} mx-1`}>{k.label}</span>)}</div>
      <div className="mt-3 rounded-xl bg-white/5 p-4 text-base leading-loose hairline">{c.segs.map((s, j) => <button key={j} onClick={() => { const order: Seg['kind'][] = ['cond', 'act', 'res', 'plain']; const cur = labels[j]; const nx = order[(order.indexOf(cur ?? 'plain') + 1) % order.length]; setLabels({ ...labels, [j]: nx }); setChecked(false); }} className={`${labels[j] ? kinds.find((k) => k.k === labels[j])!.cls : 'underline decoration-dotted'} ${checked ? (labels[j] === s.kind ? 'ring-1 ring-emerald-400' : 'ring-1 ring-rose-400') : ''}`}>{s.text}</button>)}</div>
      <div className="mt-2 flex items-center gap-2"><button className="btn-primary !py-1" onClick={() => setChecked(true)}>Check</button>{checked && <span className="text-sm text-moon-200">{allRight ? '✓ Correct. ' : '✗ Not yet. '}{c.note}</span>}{checked && allRight && <button className="btn-ghost !py-1" onClick={() => { setLabels({}); setChecked(false); if (i + 1 >= PSCT.length) props.onDone(); setI(i + 1); }}>Next</button>}</div>
    </div>
  );
}

const ROLE_CARDS = ['treasures-of-the-kings', 'apophis-the-serpent', 'dominus-purge', 'divine-serpent-apophis', 'the-man-with-the-mark', 'ash-blossom-and-joyous-spring', 'verdict-of-anubis', 'primite-dragon-ether-beryl', 'primite-lordly-lode', 'called-by-the-grave'];
const ROLE_OPTIONS: { key: string; label: string; match: (r: string[]) => boolean }[] = [
  { key: 'starter', label: 'Starter', match: (r) => r.includes('starter') }, { key: 'extender', label: 'Extender / Fusion glue', match: (r) => r.includes('extender') || r.includes('fusion-enabler') }, { key: 'interaction', label: 'Interaction / non-engine', match: (r) => r.includes('interaction') || r.includes('non-engine') }, { key: 'payoff', label: 'Extra Deck payoff', match: (r) => r.includes('payoff') }, { key: 'resource', label: 'Searcher / resource', match: (r) => r.includes('searcher') || r.includes('wants-gy') || r.includes('recursion') },
];
export function RoleQuizWidget(props: { onDone: () => void }) {
  const [i, setI] = useState(0); const [pick, setPick] = useState<string | null>(null); const [score, setScore] = useState(0);
  const id = ROLE_CARDS[i];
  if (!id) return <div className="panel-strong p-5"><div className="font-display">Card role quiz complete</div><div className="text-sm text-moon-300">{score}/{ROLE_CARDS.length}</div></div>;
  const roles = rolesFor(id);
  const correct = ROLE_OPTIONS.filter((o) => o.match(roles)).map((o) => o.key);
  return (
    <div className="panel-strong p-5">
      <div className="mb-1 eyebrow">Role quiz · {i + 1}/{ROLE_CARDS.length}</div>
      <div className="flex items-start gap-3"><CardTile cardId={id} size="lg" static /><div><div className="font-semibold">{getCard(id).name}</div><div className="text-sm text-moon-300">What is this card's PRIMARY role?</div><div className="mt-2 flex flex-wrap gap-1.5">{ROLE_OPTIONS.map((o) => <button key={o.key} disabled={!!pick} onClick={() => { setPick(o.key); if (correct[0] === o.key || correct.includes(o.key)) setScore((s) => s + 1); }} className={`min-h-[40px] rounded-xl px-3 py-2 text-sm transition-colors ${pick === o.key ? (correct.includes(o.key) ? 'bg-emerald-500/15 ring-1 ring-emerald-400' : 'bg-rose-500/15 ring-1 ring-rose-400') : pick && correct[0] === o.key ? 'ring-1 ring-emerald-400/60' : 'bg-white/[0.05] hairline hover:bg-white/[0.09]'}`}>{o.label}</button>)}</div>{pick && <div className="mt-2 text-sm text-moon-200">{correct.includes(pick) ? '✓' : '✗'} Roles: {roles.join(', ')}. <button className="btn-ghost !py-0.5 text-xs" onClick={() => { setPick(null); if (i + 1 >= ROLE_CARDS.length) props.onDone(); setI(i + 1); }}>Next</button></div>}</div></div>
    </div>
  );
}

const PHASES = ['Draw Phase', 'Standby Phase', 'Main Phase 1', 'Battle Phase', 'Main Phase 2', 'End Phase'];
export function PhaseOrderWidget(props: { onDone: () => void }) {
  const [order, setOrder] = useState<string[]>([]);
  const remaining = PHASES.filter((p) => !order.includes(p));
  const done = order.length === PHASES.length;
  const right = done && order.every((p, i) => p === PHASES[i]);
  return (
    <div className="panel-strong p-5">
      <div className="mb-1 eyebrow">Turn structure</div>
      <div className="text-sm text-moon-300">Tap the phases in the order they happen.</div>
      <div className="mt-2 flex flex-wrap gap-1.5">{[...remaining].sort().map((p) => <button key={p} className="btn-ghost !py-1 text-xs" onClick={() => setOrder([...order, p])}>{p}</button>)}</div>
      <div className="mt-2 flex flex-wrap items-center gap-1 text-sm">{order.map((p, i) => <span key={p} className={`chip ${done ? (p === PHASES[i] ? '!border-emerald-400' : '!border-rose-400') : ''}`}>{i + 1}. {p}</span>)}</div>
      {done && <div className="mt-2 text-sm">{right ? <span className="text-emerald-300">✓ Correct. Going first: skip the turn-1 draw and Battle Phase. {(() => { props.onDone(); return null; })()}</span> : <span className="text-rose-300">✗ Not quite. <button className="btn-ghost !py-0.5 text-xs" onClick={() => setOrder([])}>Reset</button></span>}</div>}
    </div>
  );
}
