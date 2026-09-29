import { useState } from 'react';
import { getCard } from '../../cards';
import { CardTile } from './CardTile';
import { rolesFor } from '../../cards/content';
import { useEffect } from 'react';
import { Icon } from './Icon';

function WidgetHead(props: { label: string; i: number; n: number }) {
  return <div className="flex items-center justify-between gap-3"><span className="eyebrow">{props.label}</span><span className="flex gap-1" aria-label={`${props.i + 1} of ${props.n}`}>{Array.from({ length: props.n }).map((_, k) => <span key={k} className={`h-1.5 w-4 rounded-full ${k < props.i ? 'bg-ore-400' : k === props.i ? 'bg-ore-300' : 'bg-white/[0.12]'}`} />)}</span></div>;
}
function WidgetFeedback(props: { ok: boolean; text: string; onNext: () => void; last?: boolean }) {
  return <div className={`pop mt-3 flex flex-wrap items-start gap-2 rounded-xl px-3 py-2.5 text-sm ${props.ok ? 'bg-emerald-500/10' : 'bg-rose-500/10'}`}><Icon name={props.ok ? 'check' : 'x'} size={16} className={`mt-0.5 ${props.ok ? 'text-emerald-300' : 'text-rose-300'}`} /><span className="min-w-0 flex-1 text-ink-100">{props.text}</span><button className="btn-ghost btn-sm" onClick={props.onNext}>{props.last ? 'Finish' : 'Next'}<Icon name="arrow-right" size={14} /></button></div>;
}
function WidgetDone(props: { title: string; detail: string }) {
  return <div className="panel pop flex items-center gap-3 p-5"><span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500 text-on-accent"><Icon name="check" size={18} strokeWidth={2.4} /></span><div><div className="font-display text-lg text-ink-100">{props.title}</div><div className="text-sm text-ink-300">{props.detail}</div></div></div>;
}
function PhaseOk(props: { onDone: () => void }) {
  useEffect(() => { props.onDone(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <span className="flex items-center gap-2 text-emerald-200"><Icon name="check" size={16} />Correct. Going first you skip the turn-1 draw and the Battle Phase.</span>;
}

const ZONES = ['Main Monster Zone', 'Spell & Trap Zone', 'Pendulum Zone', 'Extra Monster Zone', 'Field Zone', 'Graveyard', 'Banished', 'Extra Deck (face-down)', 'Extra Deck (face-up)', 'Deck', 'Under an Xyz Monster'] as const;
const TASKS: { text: string; cardId: string; answer: (typeof ZONES)[number]; why: string }[] = [
  { text: 'You Normal Summon Gemini Elf. Where is it placed?', cardId: 'gemini-elf', answer: 'Main Monster Zone', why: 'Main Deck monsters are Summoned to your 5 Main Monster Zones.' },
  { text: 'You activate Primite Lordly Lode (a Continuous Spell). Where does it go?', cardId: 'primite-lordly-lode', answer: 'Spell & Trap Zone', why: 'Continuous Spells stay face-up in a Spell & Trap Zone after they resolve.' },
  { text: 'You Set Torrential Tribute. Where is it?', cardId: 'torrential-tribute', answer: 'Spell & Trap Zone', why: 'Traps are Set face-down in a Spell & Trap Zone; you can activate one from your opponent\'s next turn on.' },
  { text: 'You Link Summon S:P Little Knight with no other Link Monsters on your field. Where must it go?', cardId: 'sp-little-knight', answer: 'Extra Monster Zone', why: 'Link Monsters from the Extra Deck go to the EMZ or a zone a Link Monster points at; you have no linked zone yet.' },
  { text: 'Primite Drillbeam banishes their monster. Which pile?', cardId: 'primite-drillbeam', answer: 'Banished', why: 'Banished cards are kept face-up next to the GY.' },
  { text: 'Gil Garth becomes Xyz Material for Number 41: Bagooska. Where is it physically?', cardId: 'number-41-bagooska-the-terribly-tired-tapir', answer: 'Under an Xyz Monster', why: 'Xyz Materials sit under the Xyz Monster; they are not on the field.' },
  { text: 'Ash Blossom is discarded as a cost. Where?', cardId: 'ash-blossom-and-joyous-spring', answer: 'Graveyard', why: 'Discards go to the GY face-up.' },
  { text: 'You Xyz Summon Odd-Eyes Absolute Dragon while S:P Little Knight sits in your EMZ. Where can it go?', cardId: 'odd-eyes-absolute-dragon', answer: 'Main Monster Zone', why: 'Since 2020, Fusion, Synchro and Xyz Monsters can be Summoned to ANY Main Monster Zone.' },
  { text: 'Odd-Eyes Arc Pendulum Dragon is destroyed by battle. Where does it go?', cardId: 'odd-eyes-arc-pendulum-dragon', answer: 'Extra Deck (face-up)', why: 'The Pendulum rule: a Pendulum Monster that would go from the field to the GY is placed face-up in the Extra Deck instead.' },
  { text: 'Storming Mirror Force returns their Link Monster "to the hand". Where does it go?', cardId: 'storming-mirror-force', answer: 'Extra Deck (face-down)', why: 'Extra Deck monsters that would go to the hand return to the Extra Deck instead.' },
];
export function ZonePlacementWidget(props: { onDone: () => void }) {
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const t = TASKS[i];
  if (!t) return <WidgetDone title="Zone placement complete" detail={`${score}/${TASKS.length} correct on the first try.`} />;
  return (
    <div className="panel p-5 sm:p-6">
      <WidgetHead label="Virtual tabletop" i={i} n={TASKS.length} />
      <div className="mt-3 flex items-start gap-4"><CardTile cardId={t.cardId} size="md" static /><div className="font-display text-lg leading-snug text-ink-100">{t.text}</div></div>
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">{ZONES.map((z) => <button key={z} disabled={picked !== null} onClick={() => { setPicked(z); if (z === t.answer) setScore((s) => s + 1); }} className={`option !px-3 !py-2.5 !text-sm ${picked === z ? (z === t.answer ? 'option-right' : 'option-wrong') : picked && z === t.answer ? 'option-right-soft' : ''}`}>{z}</button>)}</div>
      {picked && <WidgetFeedback ok={picked === t.answer} text={t.why} onNext={() => { setPicked(null); if (i + 1 >= TASKS.length) props.onDone(); setI(i + 1); }} last={i + 1 >= TASKS.length} />}
    </div>
  );
}

interface Seg { text: string; kind: 'cond' | 'act' | 'res' | 'plain' }
const PSCT: { cardId: string; segs: Seg[]; note: string }[] = [
  { cardId: 'bottomless-trap-hole', segs: [{ text: 'When your opponent Summons a monster(s) with 1500 or more ATK:', kind: 'cond' }, { text: ' Destroy that monster(s) with 1500 or more ATK, and if you do, banish it.', kind: 'res' }], note: 'No semicolon: no cost and no target. "When … Summons" = only after the Summon succeeds. "and if you do": no destruction, no banish.' },
  { cardId: 'ring-of-destruction', segs: [{ text: 'During your opponent\'s turn:', kind: 'cond' }, { text: ' Target 1 face-up monster your opponent controls whose ATK is less than or equal to their LP;', kind: 'act' }, { text: ' destroy that face-up monster, and if you do, take damage equal to its original ATK, then inflict damage to your opponent, equal to the damage you took.', kind: 'res' }, { text: ' You can only activate 1 "Ring of Destruction" per turn.', kind: 'plain' }], note: 'Only on their turn. The target is chosen at activation (before the semicolon). The damage uses the ORIGINAL ATK, and you take it too.' },
  { cardId: 'magic-cylinder', segs: [{ text: 'When an opponent\'s monster declares an attack:', kind: 'cond' }, { text: ' Target the attacking monster;', kind: 'act' }, { text: ' negate the attack, and if you do, inflict damage to your opponent equal to its ATK.', kind: 'res' }], note: 'It answers the attack declaration and targets the attacker. The burn uses its current ATK, so their boosts make it hurt more.' },
  { cardId: 'ash-blossom-and-joyous-spring', segs: [{ text: 'When a card or effect is activated that includes any of these effects (Quick Effect):', kind: 'cond' }, { text: ' You can discard this card;', kind: 'act' }, { text: ' negate that effect.', kind: 'res' }, { text: ' You can only use this effect of "Ash Blossom & Joyous Spring" once per turn.', kind: 'plain' }], note: 'Condition (when), cost (discard), resolution (negate). The last sentence is a HARD once per turn (names the card).' },
];
export function PsctWidget(props: { onDone: () => void }) {
  const [i, setI] = useState(0);
  const [labels, setLabels] = useState<Record<number, Seg['kind']>>({});
  const [checked, setChecked] = useState(false);
  const c = PSCT[i];
  if (!c) return <WidgetDone title="PSCT highlighter complete" detail="You can now read any card's text by its punctuation." />;
  const kinds: { k: Seg['kind']; label: string; cls: string }[] = [{ k: 'cond', label: 'Condition (before :)', cls: 'psct-cond' }, { k: 'act', label: 'Activation / cost / target (before ;)', cls: 'psct-act' }, { k: 'res', label: 'Resolution (effect)', cls: 'psct-res' }, { k: 'plain', label: 'Restriction text', cls: 'bg-white/[0.1] px-1' }];
  const allRight = c.segs.every((s, j) => labels[j] === s.kind);
  return (
    <div className="panel p-5 sm:p-6">
      <WidgetHead label={`PSCT highlighter · ${getCard(c.cardId).name}`} i={i} n={PSCT.length} />
      <p className="mt-2 text-sm text-ink-300">Tap each segment to cycle its label, then check.</p>
      <div className="mt-2 flex flex-wrap gap-1.5 text-xs">{kinds.map((k) => <span key={k.k} className={`${k.cls} rounded-md px-1.5 py-0.5`}>{k.label}</span>)}</div>
      <div className="mt-3 rounded-2xl bg-white/[0.04] p-4 text-base leading-loose shadow-[0_0_0_1px_var(--hairline)]">{c.segs.map((s, j) => <button key={j} onClick={() => { const order: Seg['kind'][] = ['cond', 'act', 'res', 'plain']; const cur = labels[j]; const nx = order[(order.indexOf(cur ?? 'plain') + 1) % order.length]; setLabels({ ...labels, [j]: nx }); setChecked(false); }} className={`rounded text-left ${labels[j] ? kinds.find((k) => k.k === labels[j])!.cls : 'underline decoration-dotted underline-offset-4'} ${checked ? (labels[j] === s.kind ? 'ring-1 ring-emerald-400' : 'ring-1 ring-rose-400') : ''}`}>{s.text}</button>)}</div>
      <div className="mt-3 flex flex-wrap items-center gap-2"><button className="btn-primary btn-sm" onClick={() => setChecked(true)}>Check</button>{checked && <span className={`text-sm ${allRight ? 'text-emerald-200' : 'text-rose-200'}`}><b>{allRight ? 'Correct. ' : 'Not yet. '}</b><span className="text-ink-200">{c.note}</span></span>}{checked && allRight && <button className="btn-ghost btn-sm" onClick={() => { setLabels({}); setChecked(false); if (i + 1 >= PSCT.length) props.onDone(); setI(i + 1); }}>Next<Icon name="arrow-right" size={14} /></button>}</div>
    </div>
  );
}

const ROLE_CARDS = ['primite-lordly-lode', 'gemini-elf', 'bottomless-trap-hole', 'odd-eyes-arc-pendulum-dragon', 'ash-blossom-and-joyous-spring', 'call-of-the-haunted', 'raiders-knight', 'dark-ruler-no-more', 'daigusto-emeral', 'magic-cylinder'];
const ROLE_OPTIONS: { key: string; label: string; match: (r: string[]) => boolean }[] = [
  { key: 'starter', label: 'Starter', match: (r) => r.includes('starter') }, { key: 'extender', label: 'Extender / Xyz material', match: (r) => r.includes('extender') || r.includes('fusion-enabler') }, { key: 'interaction', label: 'Interaction / non-engine', match: (r) => r.includes('interaction') || r.includes('non-engine') }, { key: 'payoff', label: 'Payoff (beater / finisher)', match: (r) => r.includes('payoff') }, { key: 'resource', label: 'Searcher / resource', match: (r) => r.includes('searcher') || r.includes('wants-gy') || r.includes('recursion') },
];
export function RoleQuizWidget(props: { onDone: () => void }) {
  const [i, setI] = useState(0); const [pick, setPick] = useState<string | null>(null); const [score, setScore] = useState(0);
  const id = ROLE_CARDS[i];
  if (!id) return <WidgetDone title="Card role quiz complete" detail={`${score}/${ROLE_CARDS.length} roles right.`} />;
  const roles = rolesFor(id);
  const correct = ROLE_OPTIONS.filter((o) => o.match(roles)).map((o) => o.key);
  return (
    <div className="panel p-5 sm:p-6">
      <WidgetHead label="Role quiz" i={i} n={ROLE_CARDS.length} />
      <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-start"><CardTile cardId={id} size="lg" static /><div className="min-w-0 flex-1"><div className="font-display text-xl text-ink-100">{getCard(id).name}</div><div className="text-sm text-ink-300">What is this card's primary role?</div><div className="mt-3 grid gap-2 sm:grid-cols-2">{ROLE_OPTIONS.map((o) => <button key={o.key} disabled={!!pick} onClick={() => { setPick(o.key); if (correct[0] === o.key || correct.includes(o.key)) setScore((s) => s + 1); }} className={`option !px-3 !py-2.5 !text-sm ${pick === o.key ? (correct.includes(o.key) ? 'option-right' : 'option-wrong') : pick && correct[0] === o.key ? 'option-right-soft' : ''}`}>{o.label}</button>)}</div>{pick && <WidgetFeedback ok={correct.includes(pick)} text={`Roles: ${roles.join(', ')}.`} onNext={() => { setPick(null); if (i + 1 >= ROLE_CARDS.length) props.onDone(); setI(i + 1); }} last={i + 1 >= ROLE_CARDS.length} />}</div></div>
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
    <div className="panel p-5 sm:p-6">
      <div className="eyebrow">Turn structure</div>
      <p className="mt-1 text-sm text-ink-300">Tap the phases in the order they happen.</p>
      <div className="mt-3 flex flex-wrap gap-1.5">{[...remaining].sort().map((p) => <button key={p} className="btn-ghost btn-sm" onClick={() => setOrder([...order, p])}>{p}</button>)}{!remaining.length && <span className="text-sm text-ink-400">All placed.</span>}</div>
      <ol className="mt-3 flex flex-wrap items-center gap-1.5 text-sm">{order.map((p, i) => <li key={p} className={`pop chip ${done ? (p === PHASES[i] ? 'chip-good' : 'chip-bad') : ''}`}>{i + 1}. {p}</li>)}</ol>
      {done && <div className="mt-3 text-sm">{right ? <PhaseOk onDone={props.onDone} /> : <span className="flex flex-wrap items-center gap-2 text-rose-200"><Icon name="x" size={16} />Not quite.<button className="btn-ghost btn-sm" onClick={() => setOrder([])}><Icon name="refresh" size={14} />Reset</button></span>}</div>}
    </div>
  );
}
