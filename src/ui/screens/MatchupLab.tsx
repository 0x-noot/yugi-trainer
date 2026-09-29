import { useEffect, useMemo, useRef, useState } from 'react';
import { MATCHUPS } from '../../content';
import { MATCHUP_SETUPS } from '../../content/matchups';
import { setupSide } from '../../puzzles/board';
import { scenario } from '../../engine/scenario';
import type { LineStep, MatchupEntry, MatchupId } from '../../content/types';
import { opponentModule, moduleLines, moduleSidePlan, practiceReview, practiceSpec, safePolicy, SETUPS } from '../../tutorials/matchupPractice';
import { getCard, hasCard } from '../../cards';
import { step as engineStep, answer as engineAnswer, settle } from '../../engine/driver';
import type { Command, GameState } from '../../engine/types';
import { GameTable, type CoachMessage } from '../components/GameTable';
import { CardArt } from '../components/CardTile';
import { Icon } from '../components/Icon';
import { BackLink, EmptyState, PageHeader, Segmented, Track } from '../components/ui';
import { useStore } from '../store';
import { href } from '../router';
import { CardRow, SourcesLine } from './CurriculumParts';
import { extraRoute } from '../routes';
import { idOfName } from '../../tutorials/cardEntries';

const ART: Record<MatchupId, string> = { M1: 'black-luster-soldier-soldier-of-light-and-darkness', M2: 'kewl-tune-cue', M3: 'elfnote-june-pride', M4: 'sky-striker-ace-raye', M5: 'ame-no-murakumo-no-mitsurugi', M6: 'surge-blitzclique', M7: 'aluber-the-jester-of-despia', M8: 'aleister-the-invoker' };
const artOf = (id: MatchupId) => ART[id];
const pct = (x: number) => `${Math.round(x * 1000) / 10}%`;

/** Matchup Lab (#/matchups): per meta deck, what they do, their choke points, what to Set / hold, side plans; practice their turn. */
export default function MatchupLab(props: { id?: string }) {
  const m = MATCHUPS.find((x) => x.id === props.id);
  const studied = useStore((s) => s.progress.curriculum.matchupsStudied);
  const practiced = useStore((s) => s.progress.curriculum.matchupsPracticed);
  if (m) return <MatchupPage key={m.id} m={m} />;
  if (props.id) return <EmptyState icon="swords" title="Unknown matchup" body={`There is no deck "${props.id}".`} action={<a className="btn-primary" href={href('matchups')}>All matchups</a>} />;
  const maxShare = Math.max(...MATCHUPS.map((x) => x.fieldShare));
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Matchup Lab" title="Know the eight decks at your locals" subtitle="What each meta deck does, where it chokes, what you Set and what you hold, and your side plan. Full decks (M1–M3) play their real lines against you in practice." />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {MATCHUPS.map((x, i) => (
          <a key={x.id} href={href('matchups', { id: x.id })} className="tile group rise flex min-h-[10.5rem] flex-col p-4" style={{ ['--i' as string]: i }}>
            <CardArt cardId={artOf(x.id)} className="absolute inset-y-0 right-0 h-full w-[55%] transition-transform duration-500 ease-out group-hover:scale-[1.04]" opacity={0.45} />
            <div className="tile-scrim absolute inset-0" />
            <div className="relative flex h-full flex-col">
              <div className="flex items-center gap-2"><span className="font-num text-sm text-ink-400">{x.id}</span><span className={x.fidelity === 'full' ? 'chip-arcane chip-sm' : 'chip chip-sm'} title={x.fidelity === 'full' ? 'Real card effects + line AI' : 'Real card data + scripted events'}>{x.fidelity === 'full' ? 'Full' : 'Lite'}</span></div>
              <div className="mt-1.5 max-w-[80%] font-display text-lg leading-tight text-ink-100">{x.name}</div>
              <div className="mt-auto pt-3">
                <div className="flex items-center gap-2"><Track value={x.fieldShare / maxShare} tone="ore" className="flex-1" label={`${x.name} field share`} /><span className="text-xs tabular-nums text-ink-300">{pct(x.fieldShare)}</span></div>
                <div className="mt-1.5 flex gap-2 text-2xs font-semibold">{studied.includes(x.id) && <span className="inline-flex items-center gap-1 text-emerald-300"><Icon name="check" size={12} />studied</span>}{practiced.includes(x.id) && <span className="inline-flex items-center gap-1 text-ore-300"><Icon name="star" size={12} />practiced</span>}</div>
              </div>
            </div>
          </a>
        ))}
      </div>
    </div>
  );
}

function MatchupPage(props: { m: MatchupEntry }) {
  const { m } = props;
  const update = useStore((s) => s.update);
  useEffect(() => { update((p) => { if (!p.curriculum.matchupsStudied.includes(m.id)) p.curriculum.matchupsStudied.push(m.id); }); }, [m.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [tab, setTab] = useState<'overview' | 'lines' | 'plan' | 'side' | 'practice'>('overview');
  const full = m.fidelity === 'full';
  return (
    <div className="space-y-5">
      <BackLink to="matchups" label="Matchup Lab" />
      <PageHeader eyebrow={`${m.id} · ${pct(m.fieldShare)} of the field · ${pct(m.topCutShare)} of top cuts`} title={m.name} art={artOf(m.id)} compact>
        <div className="mt-2 flex flex-wrap gap-1.5"><span className={full ? 'chip-arcane chip-sm' : 'chip chip-sm'}>{full ? 'Full: real card effects + line AI' : 'Lite: real data + scripted events'}</span></div>
        <div className="mt-3 max-w-2xl space-y-1.5 text-base leading-relaxed text-ink-200">{m.identity.map((x, i) => <p key={i}>{x}</p>)}</div>
        <div className="mt-3 text-xs text-ink-400">Representative list: {m.representative.placement}, {m.representative.event} ({m.representative.date})</div>
        {extraRoute('duel') && (
          <div className="mt-4 flex flex-wrap gap-2">
            <a className="btn-primary btn-sm" href={href('duel', { opp: m.id })}><Icon name="swords" size={15} />Duel this deck</a>
            <a className="btn-ghost btn-sm" href={href('duel', { mode: 'bo3', opp: m.id })}>Best-of-3 with siding</a>
          </div>
        )}
      </PageHeader>
      <Segmented label="Section" scroll value={tab} onChange={setTab} options={[{ value: 'overview', label: 'Choke points' }, { value: 'lines', label: 'Their lines' }, { value: 'plan', label: 'Your plan' }, { value: 'side', label: 'Side deck' }, { value: 'practice', label: <><Icon name="play" size={12} />Practice their turn</> }]} />
      {tab === 'overview' && (
        <div className="space-y-3">
          {m.chokePoints.map((c, i) => <div key={i} className="panel rise p-5" style={{ ['--i' as string]: i }}><div className="flex items-start gap-3"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ore-400/15 font-num text-sm text-ore-200">{i + 1}</span><div className="min-w-0"><div className="font-display text-lg leading-snug text-ink-100">{c.step}</div><div className="mt-1 text-sm leading-relaxed text-ink-300">{c.why}</div></div></div><div className="mt-3 space-y-1.5">{c.answers.map((a, j) => <div key={j} className="flex gap-2 rounded-xl bg-emerald-500/10 px-3 py-2 text-sm"><Icon name="shield" size={16} className="mt-0.5 shrink-0 text-emerald-300" /><span><span className="font-semibold text-emerald-200">{a.card}</span> <span className="text-ink-200">— {a.how}</span></span></div>)}</div><div className="mt-2 text-xs text-ink-400">If they play through it: {c.playThrough}</div></div>)}
          {m.dangerCards.length > 0 && <div className="panel p-5"><div className="flex items-center gap-1.5 text-[0.6875rem] font-bold uppercase tracking-[0.16em] text-rose-300"><Icon name="alert" size={14} />Danger cards</div><div className="mt-2 space-y-1.5">{m.dangerCards.map((d, i) => <div key={i} className="text-sm leading-relaxed"><span className="font-semibold text-rose-200">{d.card}</span> <span className="text-ink-300">— {d.why}</span></div>)}</div></div>}
          <SourcesLine sources={m.sources} />
        </div>
      )}
      {tab === 'lines' && (
        <div className="space-y-3">
          {m.lines.map((l) => <details key={l.id} className="panel group p-5" open={l === m.lines[0]}><summary className="flex cursor-pointer list-none items-start justify-between gap-2 [&::-webkit-details-marker]:hidden"><span><span className="font-display text-lg text-ink-100">{l.name}</span><span className="mt-0.5 block text-sm text-ink-400">needs {l.needs.join(' + ')}</span></span><Icon name="chevron-down" size={18} className="mt-1 shrink-0 text-ink-400 transition-transform duration-200 group-open:rotate-180" /></summary><Steps steps={l.steps} /><div className="mt-3 rounded-xl bg-white/[0.04] p-3 text-sm shadow-[0_0_0_1px_var(--hairline)]"><span className="eyebrow">End board · </span>{[...l.endBoard.monsters, ...l.endBoard.spellTraps].join(', ')}<div className="text-ink-300">Hand after: {l.endBoard.handAfter}</div>{l.endBoard.interruptions.length > 0 && <div className="text-ink-300">Interruptions: {l.endBoard.interruptions.join('; ')}</div>}</div></details>)}
          <details className="panel group p-5"><summary className="flex cursor-pointer list-none items-center justify-between gap-2 [&::-webkit-details-marker]:hidden"><span className="font-display text-lg text-ink-100">Going second: how they break your board</span><Icon name="chevron-down" size={18} className="shrink-0 text-ink-400 transition-transform duration-200 group-open:rotate-180" /></summary><Steps steps={m.goingSecondPlan} /></details>
        </div>
      )}
      {tab === 'plan' && (
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="panel p-5"><div className="eyebrow">Going first</div><div className="mt-2 text-sm font-semibold text-ink-100">Set</div><CardRow names={m.goingFirst.set} size="sm" /><div className="mt-2 text-sm font-semibold text-ink-100">Hold</div><CardRow names={m.goingFirst.hold} size="sm" /><ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-ink-200">{m.goingFirst.plan.map((x, i) => <li key={i}>{x}</li>)}</ol></div>
          <div className="panel p-5"><div className="eyebrow">Going second</div><div className="mt-2 text-sm font-semibold text-ink-100">Hand trap targets</div><ul className="list-disc pl-5 text-sm text-ink-200">{m.goingSecond.handTrapTargets.map((x, i) => <li key={i}>{x}</li>)}</ul><div className="mt-2 text-sm font-semibold text-ink-100">Breakers</div><CardRow names={m.goingSecond.breakers} size="sm" /><ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-ink-200">{m.goingSecond.plan.map((x, i) => <li key={i}>{x}</li>)}</ol></div>
          {m.saveRemoval?.length ? (
            <div className="panel p-5 lg:col-span-2"><div className="eyebrow">Save your removal for</div><p className="mt-1 text-sm text-ink-300">Your removal is limited (Drillbeam, Book of Moon, Dark Ruler No More, Bottomless). Keep it for their real threat, not the first monster they play.</p>
              <div className="mt-3 space-y-1.5">{m.saveRemoval.map((x, i) => <div key={i} className="flex gap-2 rounded-xl bg-ore-400/10 px-3 py-2 text-sm"><Icon name="target" size={16} className="mt-0.5 shrink-0 text-ore-300" /><span>{idOfName(x.card) ? <a className="font-semibold text-ore-200 underline decoration-dotted underline-offset-4" href={href('library', { id: idOfName(x.card)! })}>{x.card}</a> : <span className="font-semibold text-ore-200">{x.card}</span>} <span className="text-ink-200">— {x.why}</span></span></div>)}</div>
            </div>
          ) : null}
        </div>
      )}
      {tab === 'side' && (
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="panel p-5"><div className="eyebrow !text-emerald-300">Side in</div>{m.sidePlan.in.map((x, i) => <div key={i} className="mt-1 text-sm"><b>{x.count}× {x.card}</b> — <span className="text-ink-200">{x.why}</span></div>)}<div className="eyebrow mt-3 !text-rose-300">Side out</div>{m.sidePlan.out.map((x, i) => <div key={i} className="mt-1 text-sm"><b>{x.count}× {x.card}</b> — <span className="text-ink-200">{x.why}</span></div>)}<div className="mt-3 text-xs text-ink-400">{m.sidePlan.notes}</div></div>
          <div className="panel p-5"><div className="eyebrow">What they side in against you</div>{m.theirSideIns.map((x, i) => <div key={i} className="mt-2 text-sm"><b>{x.count ? `${x.count}× ` : ''}{x.card}</b><div className="text-ink-200">{x.threat}</div><div className="text-emerald-200">Answer: {x.answer}</div></div>)}</div>
          <AiSidePlan m={m} />
        </div>
      )}
      {tab === 'practice' && <Practice m={m} />}
    </div>
  );
}

function Steps(props: { steps: LineStep[] }) {
  return (
    <ol className="mt-2 space-y-2">
      {props.steps.map((s) => (
        <li key={s.n} className="rounded-xl bg-white/[0.03] p-3 text-sm shadow-[0_0_0_1px_var(--hairline)]">
          <div className="flex flex-wrap items-center gap-1.5"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/[0.07] font-num text-xs text-ink-200">{s.n}</span>{s.card && idOfName(s.card) && <a className="font-semibold text-ink-100 underline decoration-dotted underline-offset-4" href={href('library', { id: idOfName(s.card)! })}>{s.card}</a>}{!s.chainable && <span className="chip-warn chip-sm">no Chain</span>}{s.tags.slice(0, 4).map((t) => <span key={t} className="chip chip-sm">{t}</span>)}{s.ssCount !== undefined && <span className="text-2xs text-ink-400">SS {s.ssCount}</span>}</div>
          <div className="mt-1 text-ink-100">{s.action}</div>
          {s.answers?.length ? <div className="mt-1 text-emerald-200">Your answers: {s.answers.map((a) => `${a.card} (${a.how})`).join(' · ')}</div> : null}
          {s.ifStopped && <div className="mt-1 text-ink-300">If stopped: {s.ifStopped}</div>}
          {s.note && <div className="mt-1 text-xs text-ink-400">{s.note}</div>}
        </li>
      ))}
    </ol>
  );
}

/** Your side of the practice board: this matchup's recommended going-first board (MATCHUP_SETUPS) or a generic setup. */
interface LabSetup { id: string; title: string; desc: string }
function labSetups(m: MatchupEntry): LabSetup[] {
  const own = MATCHUP_SETUPS[m.id];
  return [{ id: 'matchup', title: 'Your board', desc: own.desc }, ...SETUPS.map((x) => ({ id: x.id, title: x.title, desc: x.desc }))];
}
function labState(m: MatchupEntry, setupId: string, lineId: string | undefined, seed: number): GameState {
  const generic = SETUPS.find((x) => x.id === setupId) ?? SETUPS[0];
  const spec = practiceSpec(m.id, generic, lineId, seed);
  return scenario(setupId === 'matchup' ? { ...spec, me: setupSide(MATCHUP_SETUPS[m.id].you) } : spec);
}

function Practice(props: { m: MatchupEntry }) {
  const { m } = props;
  const mod = useMemo(() => opponentModule(m.id), [m.id]);
  const setups = useMemo(() => labSetups(m), [m]);
  const [setup, setSetup] = useState<LabSetup>(setups[0]);
  const [lineId, setLineId] = useState(m.lines[0]?.id);
  const [run, setRun] = useState(0);
  if (m.fidelity !== 'full') return <EmptyState icon="swords" title="Play this deck in Duel Mode" body={`${m.name} is a Lite deck: real card data with simplified effects, and a scripted AI that builds its typical board and breaks yours. "Practice their turn" is for the Full decks (M1–M3); duel ${m.id} instead, and drill its gotchas in the Gym.`} action={<div className="flex flex-wrap justify-center gap-2"><a className="btn-primary" href={href('duel', { opp: m.id })}>Duel this deck</a><a className="btn-ghost" href={href('gym')}>Open the Gym</a></div>} />;
  if (!mod) return <EmptyState icon="hourglass" title="Opponent AI not available yet" body={`The ${m.name} AI is still being built. Its lines, choke points and your plan are ready in the other tabs.`} />;
  const aiLines = moduleLines(mod);
  return (
    <div className="space-y-3">
      <div className="panel p-5">
        <div className="eyebrow">Practice their turn</div>
        <p className="mt-1 text-sm leading-relaxed text-ink-300">Their AI plays its line from a hand built around the starters you pick; you hold a Primite Traps board and answer on their turn. {mod.notes}</p>
        <div className="label mt-4">Your setup</div>
        <div className="mt-1.5"><Segmented label="Your setup" scroll value={setup.id} onChange={(v) => { setSetup(setups.find((x) => x.id === v)!); setRun((r) => r + 1); }} options={setups.map((x) => ({ value: x.id, label: x.title, title: x.desc }))} /></div>
        <div className="label mt-3">Their line</div>
        <div className="mt-1.5"><Segmented label="Their line" tone="ore" size="sm" scroll value={lineId ?? ''} onChange={(v) => { setLineId(v); setRun((r) => r + 1); }} options={m.lines.map((l) => ({ value: l.id, label: l.name }))} /></div>
        <div className="mt-3 text-xs text-ink-400">{setup.desc}</div>
        {aiLines.length > 0 && <div className="mt-2 text-xs text-ink-400">The AI knows: {aiLines.map((l) => l.name).join(' · ')}</div>}
      </div>
      <PracticeTable key={`${setup.id}:${lineId}:${run}`} m={m} setupId={setup.id} lineId={lineId} onRestart={() => setRun((r) => r + 1)} />
    </div>
  );
}

function PracticeTable(props: { m: MatchupEntry; setupId: string; lineId?: string; onRestart: () => void }) {
  const { m } = props;
  const mod = opponentModule(m.id)!;
  const policy = useMemo(() => safePolicy(mod), [mod]);
  const update = useStore((s) => s.update);
  const [error, setError] = useState<string | null>(null);
  const [state, setState] = useState<GameState>(() => { try { return settle(labState(m, props.setupId, props.lineId, 5 + Math.floor(Math.random() * 1000)), policy); } catch (e) { setTimeout(() => setError(String(e)), 0); return labState(m, props.setupId, props.lineId, 5); } });
  const [history, setHistory] = useState<GameState[]>([]);
  const ref = useRef(state); ref.current = state;
  const guard = (f: () => GameState) => { try { const next = f(); if (!next.lastError) setHistory((h) => [...h.slice(-40), ref.current]); setState(next); } catch (e) { setError(e instanceof Error ? e.message : String(e)); } };
  const over = state.turn > 2 || !!state.result;
  useEffect(() => { if (over) update((p) => { if (!p.curriculum.matchupsPracticed.includes(m.id)) p.curriculum.matchupsPracticed.push(m.id); }); }, [over]); // eslint-disable-line react-hooks/exhaustive-deps
  const review = over ? practiceReview(state) : null;
  const coach: CoachMessage[] = [{ category: 'OBJECTIVE', title: `Stop ${m.name}`, body: `Their choke points: ${m.chokePoints.map((c) => c.step).slice(0, 3).join(' · ')}` }];
  if (error) coach.push({ category: 'LEGALITY', title: 'The opponent AI stopped', body: `${error}. Restart the practice.` });
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2" role="toolbar" aria-label="Practice controls"><button className="btn-ghost btn-sm" onClick={props.onRestart}><Icon name="refresh" size={15} />New hand</button><button className="btn-quiet btn-sm" disabled={!history.length} onClick={() => { const prev = history[history.length - 1]; if (prev) { setState(prev); setHistory((h) => h.slice(0, -1)); } }}><Icon name="undo" size={15} />Undo</button></div>
      {review && (
        <div className="panel-strong pop p-5 text-sm leading-relaxed">
          <div className="eyebrow">Their turn is over</div>
          <div className="mt-1">You activated: {review.mine.length ? review.mine.join(', ') : 'nothing'}.</div>
          <div className="mt-1 text-emerald-200">You stopped: {[...review.theirNegated, ...review.summonsNegated.map((x) => `the Summon of ${x}`)].join(' · ') || 'nothing'}.</div>
          <div className="mt-1 text-ink-300">They resolved: {review.theirResolved.length ? review.theirResolved.slice(0, 14).map((x) => x.split(':')[0]).join(' · ') : 'nothing'}.</div>
          <div className="mt-2 text-ink-300">Compare with the choke points: {m.chokePoints.map((c) => c.step).join(' · ')}</div>
          <div className="mt-3 flex flex-wrap gap-2"><button className="btn-primary" onClick={props.onRestart}>Practice again</button><a className="btn-ghost" href={href('duel', { opp: m.id })}>Duel this deck</a><a className="btn-quiet" href={href('matchups')}>All matchups</a></div>
        </div>
      )}
      <GameTable state={state} onMove={(c: Command) => !over && guard(() => engineStep(ref.current, c, policy))} onAnswer={(v) => guard(() => engineAnswer(ref.current, v, policy))} onCancelPrompt={() => setState({ ...ref.current, pending: null, lastError: null })} coach={coach} compact showAllMoves opponentName={m.name} />
    </div>
  );
}

const cardName = (x: string) => (hasCard(x) ? getCard(x).name : x);
/** The opponent AI's own games 2–3 side plan against Primite Traps (Full decks, when the module exposes it). */
function AiSidePlan(props: { m: MatchupEntry }) {
  const plan = useMemo(() => moduleSidePlan(opponentModule(props.m.id)), [props.m.id]);
  if (!plan) return null;
  return (
    <div className="panel p-4 lg:col-span-2"><div className="eyebrow">What their AI sides against you (games 2–3)</div>
      <div className="mt-2 grid gap-3 sm:grid-cols-2 text-sm"><div><div className="font-semibold text-rose-200">In</div>{plan.in.map((x, i) => <div key={i}>{x.count}× {cardName(x.card)}{x.why ? <span className="text-ink-300"> — {x.why}</span> : null}</div>)}</div><div><div className="font-semibold text-ink-200">Out</div>{plan.out.map((x, i) => <div key={i}>{x.count}× {cardName(x.card)}{x.why ? <span className="text-ink-300"> — {x.why}</span> : null}</div>)}</div></div>
      {plan.notes && <div className="mt-2 text-xs text-ink-400">{plan.notes}</div>}
    </div>
  );
}
