import { useEffect, useMemo, useRef, useState } from 'react';
import { MATCHUPS } from '../../content';
import type { LineStep, MatchupEntry, MatchupId } from '../../content/types';
import { opponentModule, moduleLines, moduleSidePlan, practiceReview, practiceState, safePolicy, SETUPS, type PracticeSetup } from '../../tutorials/matchupPractice';
import { getCard, hasCard } from '../../cards';
import { step as engineStep, answer as engineAnswer, settle } from '../../engine/driver';
import type { Command, GameState } from '../../engine/types';
import { GameTable, type CoachMessage } from '../components/GameTable';
import { CardArt } from '../components/CardTile';
import { useStore } from '../store';
import { href, navigate } from '../router';
import { CardRow, SourcesLine } from './CurriculumParts';
import { idOfName } from '../../tutorials/cardEntries';

const ART: Record<MatchupId, string> = { M1: 'black-luster-soldier-soldier-of-light-and-darkness', M2: 'kewl-tune-cue', M3: 'elfnote-june-pride', M4: 'sky-striker-ace-raye', M5: 'ame-no-murakumo-no-mitsurugi', M6: 'surge-blitzclique', M7: 'aluber-the-jester-of-despia', M8: 'aleister-the-invoker' };
const artOf = (id: MatchupId) => ART[id];
const pct = (x: number) => `${Math.round(x * 1000) / 10}%`;

/** Matchup Lab (#/matchups): per meta deck, what they do, their choke points, what to Set / hold, side plans; practice their turn. */
export default function MatchupLab(props: { id?: string }) {
  const m = MATCHUPS.find((x) => x.id === props.id);
  const studied = useStore((s) => s.progress.curriculum.matchupsStudied);
  const practiced = useStore((s) => s.progress.curriculum.matchupsPracticed);
  if (m) return <MatchupPage m={m} />;
  return (
    <div className="space-y-4">
      <div className="rise"><div className="eyebrow">Matchup Lab</div><h1 className="font-display text-3xl">Know the eight decks at your locals</h1><p className="mt-1 max-w-2xl text-base text-moon-200">What each meta deck does, where it chokes, what you Set and what you hold, and your side plan. Full decks (M1–M3) play their real lines against you in practice.</p></div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {MATCHUPS.map((x, i) => (
          <a key={x.id} href={href('matchups', { id: x.id })} className="panel group relative min-h-[9rem] overflow-hidden p-4 transition-[transform,box-shadow] hover:-translate-y-1 hover:shadow-glow rise" style={{ ['--i' as string]: i }}>
            <CardArt cardId={artOf(x.id)} className="absolute inset-y-0 right-0 h-full w-1/2" opacity={0.35} />
            <div className="absolute inset-0 bg-gradient-to-r from-night-800 via-night-800/90 to-night-800/30" />
            <div className="relative">
              <div className="flex items-center gap-2"><span className="font-display text-sm text-moon-400">{x.id}</span><span className={x.fidelity === 'full' ? 'chip-luna !min-h-0 !px-2 !py-0.5 text-2xs' : 'chip !min-h-0 !px-2 !py-0.5 text-2xs'}>{x.fidelity === 'full' ? 'Full' : 'Lite'}</span>{studied.includes(x.id) && <span className="text-2xs text-emerald-300">✓ studied</span>}{practiced.includes(x.id) && <span className="text-2xs text-gold-300">★ practiced</span>}</div>
              <div className="mt-1 font-display text-lg leading-tight">{x.name}</div>
              <div className="mt-1 text-xs text-moon-300">{pct(x.fieldShare)} of the field</div>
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
    <div className="space-y-4">
      <a className="text-sm text-luna-300" href={href('matchups')}>← Matchup Lab</a>
      <section className="panel-strong relative overflow-hidden rise">
        <CardArt cardId={artOf(m.id)} className="absolute inset-y-0 right-0 h-full w-1/2" opacity={0.4} fade />
        <div className="absolute inset-0 bg-gradient-to-r from-night-900 via-night-900/85 to-transparent" />
        <div className="relative p-5">
          <div className="eyebrow">{m.id} · {full ? 'Full: real card effects + line AI' : 'Lite: data + scripted events (Stage 3)'} · {pct(m.fieldShare)} of the field · {pct(m.topCutShare)} of top cuts</div>
          <h1 className="mt-1 font-display text-3xl">{m.name}</h1>
          <div className="mt-2 max-w-2xl space-y-1 text-base text-moon-200">{m.identity.map((x, i) => <p key={i}>{x}</p>)}</div>
          <div className="mt-2 text-xs text-moon-400">Representative list: {m.representative.placement}, {m.representative.event} ({m.representative.date})</div>
        </div>
      </section>
      <div className="flex flex-wrap gap-2">{([['overview', 'Choke points'], ['lines', 'Their lines'], ['plan', 'Your plan'], ['side', 'Side deck'], ['practice', 'Practice their turn']] as const).map(([k, l]) => <button key={k} className={tab === k ? 'chip-luna' : 'chip hover:bg-white/10'} onClick={() => setTab(k)}>{l}</button>)}</div>
      {tab === 'overview' && (
        <div className="space-y-3">
          {m.chokePoints.map((c, i) => <div key={i} className="panel p-4"><div className="font-display text-lg">{c.step}</div><div className="mt-1 text-sm text-moon-200">{c.why}</div><div className="mt-2 space-y-1 text-sm">{c.odionAnswers.map((a, j) => <div key={j}><span className="font-semibold text-emerald-200">{a.card}</span> — <span className="text-moon-200">{a.how}</span></div>)}</div><div className="mt-2 text-xs text-moon-400">If they play through it: {c.playThrough}</div></div>)}
          {m.dangerCards.length > 0 && <div className="panel p-4"><div className="eyebrow !text-rose-300">Danger cards</div>{m.dangerCards.map((d, i) => <div key={i} className="mt-1 text-sm"><span className="font-semibold text-rose-200">{d.card}</span> — {d.why}</div>)}</div>}
          <SourcesLine sources={m.sources} />
        </div>
      )}
      {tab === 'lines' && (
        <div className="space-y-3">
          {m.lines.map((l) => <details key={l.id} className="panel p-4" open={l === m.lines[0]}><summary className="cursor-pointer font-display text-lg">{l.name} <span className="text-sm text-moon-400">· needs {l.needs.join(' + ')}</span></summary><Steps steps={l.steps} /><div className="mt-3 rounded-xl bg-white/5 p-3 text-sm hairline"><span className="eyebrow">End board · </span>{[...l.endBoard.monsters, ...l.endBoard.spellTraps].join(', ')}<div className="text-moon-300">Hand after: {l.endBoard.handAfter}</div>{l.endBoard.interruptions.length > 0 && <div className="text-moon-300">Interruptions: {l.endBoard.interruptions.join('; ')}</div>}</div></details>)}
          <details className="panel p-4"><summary className="cursor-pointer font-display text-lg">Going second: how they break your board</summary><Steps steps={m.goingSecondPlan} /></details>
        </div>
      )}
      {tab === 'plan' && (
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="panel p-4"><div className="eyebrow">Going first</div><div className="mt-2 text-sm font-semibold text-moon-100">Set</div><CardRow names={m.odionGoingFirst.set} size="sm" /><div className="mt-2 text-sm font-semibold text-moon-100">Hold</div><CardRow names={m.odionGoingFirst.hold} size="sm" /><ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-moon-200">{m.odionGoingFirst.plan.map((x, i) => <li key={i}>{x}</li>)}</ol></div>
          <div className="panel p-4"><div className="eyebrow">Going second</div><div className="mt-2 text-sm font-semibold text-moon-100">Hand trap targets</div><ul className="list-disc pl-5 text-sm text-moon-200">{m.odionGoingSecond.handTrapTargets.map((x, i) => <li key={i}>{x}</li>)}</ul><div className="mt-2 text-sm font-semibold text-moon-100">Breakers</div><CardRow names={m.odionGoingSecond.breakers} size="sm" /><ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-moon-200">{m.odionGoingSecond.plan.map((x, i) => <li key={i}>{x}</li>)}</ol></div>
        </div>
      )}
      {tab === 'side' && (
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="panel p-4"><div className="eyebrow !text-emerald-300">Side in</div>{m.sidePlan.in.map((x, i) => <div key={i} className="mt-1 text-sm"><b>{x.count}× {x.card}</b> — <span className="text-moon-200">{x.why}</span></div>)}<div className="eyebrow mt-3 !text-rose-300">Side out</div>{m.sidePlan.out.map((x, i) => <div key={i} className="mt-1 text-sm"><b>{x.count}× {x.card}</b> — <span className="text-moon-200">{x.why}</span></div>)}<div className="mt-3 text-xs text-moon-400">{m.sidePlan.notes}</div></div>
          <div className="panel p-4"><div className="eyebrow">What they side in against you</div>{m.theirSideIns.map((x, i) => <div key={i} className="mt-2 text-sm"><b>{x.count ? `${x.count}× ` : ''}{x.card}</b><div className="text-moon-200">{x.threat}</div><div className="text-emerald-200">Answer: {x.answer}</div></div>)}</div>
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
        <li key={s.n} className="rounded-xl bg-white/[0.03] p-3 text-sm">
          <div className="flex flex-wrap items-center gap-1.5"><span className="font-display text-luna-200">{s.n}.</span>{s.card && idOfName(s.card) && <a className="font-semibold text-moon-100 underline decoration-dotted" href={href('library', { id: idOfName(s.card)! })}>{s.card}</a>}{!s.chainable && <span className="chip !min-h-0 !px-2 !py-0.5 text-2xs">no Chain</span>}{s.tags.slice(0, 4).map((t) => <span key={t} className="chip !min-h-0 !px-2 !py-0.5 text-2xs">{t}</span>)}{s.ssCount !== undefined && <span className="text-2xs text-moon-400">SS {s.ssCount}</span>}</div>
          <div className="mt-1 text-moon-100">{s.action}</div>
          {s.odionAnswers?.length ? <div className="mt-1 text-emerald-200">Your answers: {s.odionAnswers.map((a) => `${a.card} (${a.how})`).join(' · ')}</div> : null}
          {s.ifStopped && <div className="mt-1 text-moon-300">If stopped: {s.ifStopped}</div>}
          {s.note && <div className="mt-1 text-xs text-moon-400">{s.note}</div>}
        </li>
      ))}
    </ol>
  );
}

function Practice(props: { m: MatchupEntry }) {
  const { m } = props;
  const mod = useMemo(() => opponentModule(m.id), [m.id]);
  const [setup, setSetup] = useState<PracticeSetup>(SETUPS[0]);
  const [lineId, setLineId] = useState(m.lines[0]?.id);
  const [run, setRun] = useState(0);
  if (m.fidelity !== 'full') return <div className="panel p-4 text-sm text-moon-200">{m.name} is a Lite deck: its scripted opponent arrives with Duel Mode (Stage 3). Study its lines and choke points here, and drill its gotchas in the Gym.</div>;
  if (!mod) return <div className="panel p-4 text-sm text-moon-200">The {m.name} AI is not available yet (its Stage 2 opponent module is still being built). Its lines, choke points and your plan are ready in the other tabs.</div>;
  const aiLines = moduleLines(mod);
  return (
    <div className="space-y-3">
      <div className="panel p-4">
        <div className="eyebrow">Practice their turn</div>
        <p className="mt-1 text-sm text-moon-200">Their AI plays its line from a hand built around the starters you pick; you hold a real Odion setup and answer on their turn. {mod.notes}</p>
        <div className="mt-2 flex flex-wrap gap-2">{SETUPS.map((x) => <button key={x.id} title={x.desc} className={setup.id === x.id ? 'chip-luna' : 'chip hover:bg-white/10'} onClick={() => { setSetup(x); setRun((r) => r + 1); }}>{x.title}</button>)}</div>
        <div className="mt-2 flex flex-wrap gap-2">{m.lines.map((l) => <button key={l.id} className={lineId === l.id ? 'chip-gold' : 'chip hover:bg-white/10'} onClick={() => { setLineId(l.id); setRun((r) => r + 1); }}>{l.name}</button>)}</div>
        <div className="mt-2 text-xs text-moon-400">{setup.desc}</div>
        {aiLines.length > 0 && <div className="mt-2 text-xs text-moon-400">The AI knows: {aiLines.map((l) => l.name).join(' · ')}</div>}
      </div>
      <PracticeTable key={`${setup.id}:${lineId}:${run}`} m={m} setup={setup} lineId={lineId} onRestart={() => setRun((r) => r + 1)} />
    </div>
  );
}

function PracticeTable(props: { m: MatchupEntry; setup: PracticeSetup; lineId?: string; onRestart: () => void }) {
  const { m } = props;
  const mod = opponentModule(m.id)!;
  const policy = useMemo(() => safePolicy(mod), [mod]);
  const update = useStore((s) => s.update);
  const [error, setError] = useState<string | null>(null);
  const [state, setState] = useState<GameState>(() => { try { return settle(practiceState(m.id, props.setup, props.lineId, 5 + Math.floor(Math.random() * 1000)), policy); } catch (e) { setTimeout(() => setError(String(e)), 0); return practiceState(m.id, props.setup, props.lineId); } });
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
      <div className="flex flex-wrap gap-2 text-xs"><button className="btn-ghost !py-1" onClick={props.onRestart}>New hand</button><button className="btn-ghost !py-1" disabled={!history.length} onClick={() => { const prev = history[history.length - 1]; if (prev) { setState(prev); setHistory((h) => h.slice(0, -1)); } }}>↶ Undo</button></div>
      {review && (
        <div className="panel-strong pop p-4 text-sm">
          <div className="eyebrow">Their turn is over</div>
          <div className="mt-1">You activated: {review.mine.length ? review.mine.join(', ') : 'nothing'}.</div>
          <div className="mt-1 text-emerald-200">You stopped: {[...review.theirNegated, ...review.summonsNegated.map((x) => `the Summon of ${x}`)].join(' · ') || 'nothing'}.</div>
          <div className="mt-1 text-moon-300">They resolved: {review.theirResolved.slice(0, 12).join(' · ') || 'nothing'}.</div>
          <div className="mt-2 text-moon-300">Compare with the choke points: {m.chokePoints.map((c) => c.step).join(' · ')}</div>
          <button className="btn-primary mt-3" onClick={() => navigate('matchups', { id: m.id })}>Back to {m.id}</button>
        </div>
      )}
      <GameTable state={state} onMove={(c: Command) => !over && guard(() => engineStep(ref.current, c, policy))} onAnswer={(v) => guard(() => engineAnswer(ref.current, v, policy))} onCancelPrompt={() => setState({ ...ref.current, pending: null, lastError: null })} coach={coach} compact showAllMoves />
    </div>
  );
}

const cardName = (x: string) => (hasCard(x) ? getCard(x).name : x);
/** The opponent AI's own games 2–3 side plan against Odion (Full decks, when the module exposes it). */
function AiSidePlan(props: { m: MatchupEntry }) {
  const plan = useMemo(() => moduleSidePlan(opponentModule(props.m.id)), [props.m.id]);
  if (!plan) return null;
  return (
    <div className="panel p-4 lg:col-span-2"><div className="eyebrow">What their AI sides against you (games 2–3)</div>
      <div className="mt-2 grid gap-3 sm:grid-cols-2 text-sm"><div><div className="font-semibold text-rose-200">In</div>{plan.in.map((x, i) => <div key={i}>{x.count}× {cardName(x.card)}{x.why ? <span className="text-moon-300"> — {x.why}</span> : null}</div>)}</div><div><div className="font-semibold text-moon-200">Out</div>{plan.out.map((x, i) => <div key={i}>{x.count}× {cardName(x.card)}{x.why ? <span className="text-moon-300"> — {x.why}</span> : null}</div>)}</div></div>
      {plan.notes && <div className="mt-2 text-xs text-moon-400">{plan.notes}</div>}
    </div>
  );
}
