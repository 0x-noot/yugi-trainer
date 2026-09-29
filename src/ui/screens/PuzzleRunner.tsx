import { useEffect, useMemo, useRef, useState } from 'react';
import { puzzleById, CURATED } from '../../puzzles/curated';
import { gradeChoice, gradeInteractive, GRADE_LABEL } from '../../puzzles/engine';
import type { Puzzle, Grade, ChoicePuzzle, InteractivePuzzle, BookSection } from '../../puzzles/types';
import { scenario } from '../../engine/scenario';
import { scripted } from '../../opponents/policies';
import { useGame } from '../useGame';
import { GameTable, type CoachMessage } from '../components/GameTable';
import { Playmat, Hand } from '../components/Playmat';
import { CardTile } from '../components/CardTile';
import { useStore } from '../store';
import { navigate, href } from '../router';
import { skillName } from '../../progression/skills';
import { CardArt } from '../components/CardTile';
import { Icon } from '../components/Icon';
import { BackLink, EmptyState } from '../components/ui';
import { Stars } from './PuzzleGym';
import { JudgeCallBox } from './CurriculumParts';
import { puzzleArt } from '../puzzleArt';
import { play } from '../sound';
import { step as engineStep, answer as engineAnswer, settle as settleFn } from '../../engine/driver';
import { legalMoves } from '../../engine/legal';
import { DrillView, GradeCard, gradeTone } from './DrillView';
import type { GotchaSpec } from '../../content/types';

/** Optimal on a puzzle of these Gym sections earns a badge (Progress → Badges). */
const BOOK_BADGE: Partial<Record<BookSection, string>> = { 'Hand Traps': 'hand-trapper', 'Summon Traps': 'trapdoor', 'Attack Traps': 'mirror-keeper', 'Bagooska Lock': 'tired-tapir', Lethal: 'closer' };

/** Every option of the Gotcha spec with its grade and why (including the ones the engine made impossible). */
export function SpecDebrief(props: { spec: GotchaSpec; matched: string | null }) {
  return (
    <div className="pop mt-4 rounded-2xl bg-white/[0.04] p-4 text-sm leading-relaxed shadow-[0_0_0_1px_var(--hairline)]">
      <div className="eyebrow">Every option</div>
      <div className="mt-2 space-y-2">{props.spec.options.map((o) => <div key={o.id} className={`rounded-xl px-3 py-2.5 ${props.matched === o.id ? 'bg-arcane-500/10 shadow-[0_0_0_1px_rgb(var(--arcane-400)/0.6)]' : 'bg-white/[0.03]'}`}><div className="flex flex-wrap items-center gap-1.5"><span className={`font-semibold ${gradeTone(o.grade)}`}>{GRADE_LABEL[o.grade]}</span><span className="text-ink-100">{o.text}</span>{props.matched === o.id && <span className="chip-arcane chip-sm">your line</span>}</div><div className="mt-0.5 text-ink-300">{o.why}</div></div>)}</div>
      {props.spec.judgeCall && props.spec.judgeCallReadings && <JudgeCallBox readings={props.spec.judgeCallReadings} />}
      {props.spec.sources.length > 0 && <div className="mt-3 text-xs text-ink-400">Sources: {props.spec.sources.map((s) => s.ref + (s.quote ? ` ("${s.quote}")` : '')).join(' · ')}</div>}
    </div>
  );
}

export function getSession(setId?: string): string[] { if (!setId) return []; try { return JSON.parse(sessionStorage.getItem(`dfs-set-${setId}`) ?? '[]'); } catch { return []; } }
export function putSession(setId: string, ids: string[]) { sessionStorage.setItem(`dfs-set-${setId}`, JSON.stringify(ids)); }
export function pushSessionResult(setId: string, r: { id: string; grade: Grade; ms: number; delta: Record<string, number> }) { const k = `dfs-set-${setId}-results`; const arr = JSON.parse(sessionStorage.getItem(k) ?? '[]'); arr.push(r); sessionStorage.setItem(k, JSON.stringify(arr)); }

export default function PuzzleRunner(props: { id?: string; setId?: string; idx?: number; embedded?: boolean; onComplete?: () => void }) {
  const set = getSession(props.setId);
  const id = props.id ?? set[props.idx ?? 0];
  const puzzle = puzzleById(id ?? '');
  if (!puzzle) return <EmptyState icon="target" title="Puzzle not found" body="It may have been retired or renamed." action={<a className="btn-primary" href={href('gym')}>Back to the Gym</a>} />;
  return <Runner key={puzzle.id} puzzle={puzzle} setId={props.setId} idx={props.idx ?? 0} setLen={set.length} embedded={props.embedded} onComplete={props.onComplete} />;
}

function Runner(props: { puzzle: Puzzle; setId?: string; idx: number; setLen: number; embedded?: boolean; onComplete?: () => void }) {
  const { puzzle: p } = props;
  const start = useRef(Date.now());
  const [result, setResult] = useState<{ grade: Grade; why: string; delta: Record<string, number> } | null>(null);
  const [why, setWhy] = useState(false);
  const [best, setBest] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const recordPuzzle = useStore((s) => s.recordPuzzle);
  const scheduleReview = useStore((s) => s.scheduleReview);
  const recordMistake = useStore((s) => s.recordMistake);
  const awardBadge = useStore((s) => s.awardBadge);
  const update = useStore((s) => s.update);
  const saved = useStore((s) => s.progress.savedPuzzles.includes(p.id));
  const [drillOutcome, setDrillOutcome] = useState<string | null>(null);
  const finish = (grade: Grade, whyText: string, extra?: { illegal?: number; hints?: number }) => {
    const ms = Date.now() - start.current;
    const { delta } = recordPuzzle({ id: p.id, grade, ms, at: Date.now(), hints: extra?.hints ?? 0 }, p.skills, p.rating);
    const failed = grade === 'wrong' || grade === 'illegal' || grade === 'suboptimal';
    scheduleReview(p.id, failed);
    if (failed && p.mistakeTag) recordMistake(p.mistakeTag);
    if (grade === 'illegal' || (extra?.illegal ?? 0) > 0) update((pr) => { pr.stats.illegalAttempts += extra?.illegal ?? 1; });
    if (p.category === 'lethal' || p.category === 'false-lethal') update((pr) => { if (grade === 'optimal' || grade === 'reasonable') pr.stats.lethalSolved++; else pr.stats.lethalMissed++; });
    if (p.tags.includes('interruption-lab')) update((pr) => { if (grade === 'optimal' || grade === 'reasonable') pr.stats.interruptionsPlayedThrough++; else pr.stats.interruptionsFailed++; });
    const prog = useStore.getState().progress;
    const solvedLethal = prog.puzzleHistory.filter((h) => (puzzleById(h.id)?.book === 'Lethal') && (h.grade === 'optimal' || h.grade === 'reasonable')).length;
    if (solvedLethal >= 10) awardBadge('10-lethals');
    const bookBadge = BOOK_BADGE[p.book];
    if (bookBadge && grade === 'optimal') awardBadge(bookBadge);
    if (props.setId) pushSessionResult(props.setId, { id: p.id, grade, ms, delta });
    play(grade === 'optimal' ? 'great' : grade === 'reasonable' ? 'good' : 'bad');
    setResult({ grade, why: whyText, delta });
    props.onComplete?.();
  };
  const next = () => { if (props.setId) { if (props.idx + 1 < props.setLen) navigate('puzzle', { set: props.setId, i: String(props.idx + 1) }); else navigate('daily', { preset: 'summary', set: props.setId }); } else { const i = CURATED.findIndex((x) => x.id === p.id); const n = CURATED[(i + 1) % CURATED.length]; navigate('puzzle', { id: n.id }); } };
  const header = (
    <header className="panel-strong relative overflow-hidden rise">
      <CardArt cardId={puzzleArt(p)} className="absolute inset-y-0 right-0 h-full w-[60%]" opacity={0.5} fade />
      <div className="hero-scrim absolute inset-0" />
      <div className="relative p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2"><span className="eyebrow">{p.book}</span><Stars n={p.stars} /><span className="text-xs tabular-nums text-ink-400">{p.rating}{props.setId ? ` · ${props.idx + 1} of ${props.setLen}` : ''}</span></div>
        <h1 className="mt-1.5 max-w-xl font-display text-2xl leading-snug text-ink-100 sm:text-3xl">{p.title}</h1>
        <div className="mt-3 flex flex-wrap gap-1.5">{p.tags.map((t) => <span key={t} className="chip chip-sm">{t}</span>)}<span className="chip-arcane chip-sm"><Icon name="clock" size={12} />~{p.seconds}s</span></div>
        {props.setId && props.setLen > 0 && <div className="mt-4 flex max-w-xs gap-1" aria-hidden>{Array.from({ length: props.setLen }).map((_, i) => <span key={i} className={`h-1 flex-1 rounded-full ${i < props.idx ? 'bg-ore-400' : i === props.idx ? 'bg-ore-300' : 'bg-white/[0.12]'}`} />)}</div>}
      </div>
    </header>
  );
  const review = result && (
    <GradeCard grade={result.grade} body={result.why}>
      {Object.keys(result.delta).length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{Object.entries(result.delta).map(([k, v], i) => <span key={k} className={`rise chip chip-sm tabular-nums ${v >= 0 ? '!text-emerald-200' : '!text-rose-200'}`} style={{ ['--i' as string]: i }}>{k === 'global' ? 'Rating' : skillName(k)} {v >= 0 ? '+' : ''}{v}</span>)}</div>}
      {why && <div className="pop mt-4 rounded-2xl bg-white/[0.04] p-4 text-base leading-relaxed shadow-[0_0_0_1px_var(--hairline)]"><div className="eyebrow">Why</div><div className="mt-1 text-ink-100">{p.explanation}</div></div>}
      {best && <div className="pop mt-4 whitespace-pre-line rounded-2xl bg-white/[0.04] p-4 text-base leading-relaxed shadow-[0_0_0_1px_var(--hairline)]"><div className="eyebrow">Best line</div><div className="mt-1 text-ink-100">{p.bestLine ?? (p.kind === 'interactive' ? p.solution.map((s, i) => `${i + 1}. ${String(s.label).replace(/^\/|\/$/g, '')}${s.picks ? ` → ${s.picks.map((x) => Array.isArray(x) ? x.map(String).join(' + ') : String(x)).join(', ')}` : ''}`).join('\n') : p.kind === 'choice' ? p.options.filter((o) => o.grade === 'optimal').map((o) => o.text).join('; ') : '')}</div></div>}
      {p.kind === 'drill' && p.spec && <SpecDebrief spec={p.spec} matched={drillOutcome} />}
      <div className="mt-5 flex flex-wrap gap-2">
        {!props.embedded && <button className="btn-primary" onClick={next}>{props.setId && props.idx + 1 >= props.setLen ? 'Finish session' : 'Next'}<Icon name="arrow-right" size={16} /></button>}
        <button className="btn-ghost" aria-pressed={why} onClick={() => setWhy(!why)}><Icon name="info" size={16} />Why?</button>
        <button className="btn-ghost" aria-pressed={best} onClick={() => setBest(!best)}><Icon name="eye" size={16} />Show best line</button>
        <button className="btn-ghost" onClick={() => { setResult(null); setWhy(false); setBest(false); start.current = Date.now(); setAttempt((a) => a + 1); }}><Icon name="refresh" size={16} />Try again</button>
        <button className="btn-quiet" aria-pressed={saved} onClick={() => update((pr) => { if (pr.savedPuzzles.includes(p.id)) pr.savedPuzzles = pr.savedPuzzles.filter((x) => x !== p.id); else pr.savedPuzzles.push(p.id); })}><Icon name="star" size={16} className={saved ? 'text-ore-300' : ''} />{saved ? 'Saved' : 'Save puzzle'}</button>
      </div>
    </GradeCard>
  );
  return (
    <div className="space-y-4">
      {!props.embedded && <BackLink to={props.setId ? 'daily' : 'gym'} label={props.setId ? 'Daily Training' : 'Gotcha Gym'} />}
      {header}
      {p.kind === 'choice' ? <ChoiceView key={attempt} p={p} done={!!result} onAnswer={(picked) => { const g = gradeChoice(p, picked); finish(g.grade, g.why); }} />
        : p.kind === 'interactive' ? <InteractiveView key={attempt} p={p} done={!!result} onFinish={(s, actions, gaveUp, illegal, hints) => { const g = gradeInteractive(p, s, actions, gaveUp, illegal); finish(g.grade, g.why, { illegal, hints }); }} />
          : <DrillView key={attempt} drill={p.drill} showResult={false} compact onFinish={(r) => { setDrillOutcome(r.outcomeId); finish(r.grade, `${r.text}\n${r.why}`, { illegal: r.illegal, hints: r.hints }); }} />}
      {review}
    </div>
  );
}

function ChoiceView(props: { p: ChoicePuzzle; done: boolean; onAnswer: (picked: number[]) => void }) {
  const { p } = props;
  const state = useMemo(() => (p.board ? p.board() : p.scenario ? scenario(p.scenario) : null), [p]);
  const [picked, setPicked] = useState<number[]>([]);
  const toggle = (i: number) => { if (props.done) return; if (!p.multi) { props.onAnswer([i]); return; } setPicked((x) => (x.includes(i) ? x.filter((y) => y !== i) : x.length < p.multi!.pick ? [...x, i] : x)); };
  return (
    <div className="space-y-4">
      {state && <div className="space-y-1"><Playmat state={state} compact /><Hand state={state} player={0} /><div className="flex flex-wrap justify-center gap-x-4 text-center text-sm text-ink-400"><span>Board shown for context</span><span className="tabular-nums">Opponent's hand: {state.players[1].hand.length}</span><span className="tabular-nums">Your LP {state.players[0].lp} · Opp LP {state.players[1].lp}</span></div></div>}
      {p.showHand && <div className="panel p-4"><div className="eyebrow mb-3 text-center">Your hand</div><div className="flex flex-wrap justify-center gap-3">{p.showHand.map((id, i) => <div key={i} className="rise" style={{ ['--i' as string]: i }}><CardTile cardId={id} size="lg" /></div>)}</div></div>}
      <div className="panel p-5 sm:p-6">
        <div className="font-display text-xl leading-snug text-ink-100">{p.prompt}</div>
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2">{p.options.map((o, i) => <button key={i} disabled={props.done} onClick={() => toggle(i)} className={`option rise flex items-center gap-3 !p-3 ${picked.includes(i) ? 'option-selected' : ''} ${props.done ? (o.grade === 'optimal' ? 'option-right' : o.grade === 'reasonable' ? 'option-right-soft' : 'opacity-75') : ''}`} style={{ ['--i' as string]: i }}>{o.cardId && <CardTile cardId={o.cardId} size="sm" static />}<span className="min-w-0"><span className="block font-medium leading-snug text-ink-100">{o.text}</span>{props.done && <span className="mt-1 block text-xs leading-snug text-ink-300"><span className={gradeTone(o.grade)}>{GRADE_LABEL[o.grade]}</span> — {o.why}</span>}</span></button>)}</div>
        {p.multi && !props.done && <div className="mt-4 flex items-center justify-between"><span className="text-sm tabular-nums text-ink-300">Pick {p.multi.pick} · {picked.length} selected</span><button className="btn-primary" disabled={picked.length !== p.multi.pick} onClick={() => props.onAnswer(picked)}>Confirm</button></div>}
      </div>
    </div>
  );
}

function InteractiveView(props: { p: InteractivePuzzle; done: boolean; onFinish: (s: import('../../engine/types').GameState, actions: number, gaveUp: boolean, illegal: number, hints: number) => void }) {
  const { p } = props;
  const policy = useMemo(() => (p.policy ? scripted(p.id, p.policy) : undefined), [p]);
  const game = useGame(() => scenario(p.scenario), policy);
  const [hints, setHints] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [showingSolution, setShowingSolution] = useState(false);
  const reached = p.goal(game.state);
  useEffect(() => { if (reached && !props.done && !showingSolution) props.onFinish(game.state, game.actions, false, game.illegal, hints); /* eslint-disable-next-line */ }, [reached]);
  const coach: CoachMessage[] = [{ category: 'OBJECTIVE', title: p.prompt, body: `Goal: ${p.goalText}` }];
  if (game.state.lastError) coach.push({ category: 'LEGALITY', title: 'Not allowed', body: game.state.lastError });
  if (showHint && p.hint) coach.push({ category: 'STRATEGY', title: 'Hint', body: p.hint });
  const playSolution = () => {
    let s = scenario(p.scenario);
    const pol = policy;
    s = settleFn(s, pol);
    for (const st of p.solution) {
      const mv = legalMoves(s, 0).find((m) => (typeof st.label === 'string' ? m.label.includes(st.label) : st.label.test(m.label)));
      if (!mv) break;
      s = engineStep(s, mv.cmd, pol);
      for (const pick of st.picks ?? []) { if (!s.pending && s.window && s.window.player === 0) s = engineStep(s, { type: 'pass' }, pol); if (!s.pending) break; const full = (o: { label: string; group?: string }) => (o.group ? `${o.label} [${o.group}]` : o.label); const one = (x: string | RegExp) => s.pending!.prompt.options.find((o) => (typeof x === 'string' ? full(o) === x || o.label === x : x.test(full(o))))?.value; s = engineAnswer(s, Array.isArray(pick) ? pick.map(one) : one(pick), pol); }
      if (!s.pending && s.window && s.window.player === 0 && s.window.kind !== 'trigger') s = engineStep(s, { type: 'pass' }, pol);
    }
    setShowingSolution(true); game.reset(s);
  };
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2" role="toolbar" aria-label="Puzzle controls">
        {!props.done && <button className="btn-ghost btn-sm" onClick={() => { setShowHint(true); setHints((h) => h + 1); }}><Icon name="bulb" size={15} />Hint</button>}
        {!props.done && p.giveUp && <button className="btn-ghost btn-sm" onClick={() => props.onFinish(game.state, game.actions, true, game.illegal, hints)}><Icon name="flag" size={15} />{p.giveUp.text}</button>}
        {!props.done && !p.giveUp && <button className="btn-primary btn-sm" onClick={() => props.onFinish(game.state, game.actions, false, game.illegal, hints)}><Icon name="flag" size={15} />I'm done</button>}
        {props.done && <button className="btn-ghost btn-sm" onClick={playSolution}><Icon name="eye" size={15} />Show solution on the board</button>}
        <button className="btn-ghost btn-sm" onClick={() => { game.reset(scenario(p.scenario)); setShowingSolution(false); }}><Icon name="refresh" size={15} />Reset board</button>
        <span className="chip chip-sm tabular-nums">actions {game.actions}{p.par ? ` / par ${p.par}` : ''}</span>
      </div>
      <GameTable state={game.state} onMove={(c) => !props.done && game.move(c)} onAnswer={game.answer} onCancelPrompt={game.cancel} coach={coach} onUndo={game.undo} canUndo={game.canUndo && !props.done} compact showAllMoves />
    </div>
  );
}
