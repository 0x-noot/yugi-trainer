import { useEffect, useMemo, useRef, useState } from 'react';
import { puzzleById, CURATED } from '../../puzzles/curated';
import { gradeChoice, gradeInteractive, GRADE_LABEL } from '../../puzzles/engine';
import type { Puzzle, Grade, ChoicePuzzle, InteractivePuzzle } from '../../puzzles/types';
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
import { puzzleArt } from '../puzzleArt';
import { play } from '../sound';
import { step as engineStep, answer as engineAnswer, settle as settleFn } from '../../engine/driver';
import { legalMoves } from '../../engine/legal';
import { DrillView, gradeTone } from './DrillView';
import type { GotchaSpec } from '../../content/types';

/** Every option of the Gotcha spec with its grade and why (including the ones the engine made impossible). */
export function SpecDebrief(props: { spec: GotchaSpec; matched: string | null }) {
  return (
    <div className="pop mt-3 rounded-xl bg-white/5 p-4 text-sm leading-relaxed hairline">
      <div className="eyebrow">Every option</div>
      <div className="mt-2 space-y-2">{props.spec.options.map((o) => <div key={o.id} className={`rounded-lg px-3 py-2 ${props.matched === o.id ? 'bg-luna-500/15 ring-1 ring-luna-400/60' : 'bg-white/[0.03]'}`}><span className={`font-semibold ${gradeTone(o.grade)}`}>{GRADE_LABEL[o.grade]}</span> · <span className="text-moon-100">{o.text}</span>{props.matched === o.id && <span className="ml-1 chip-luna !min-h-0 !px-2 !py-0.5 text-2xs">your line</span>}<div className="text-moon-300">{o.why}</div></div>)}</div>
      {props.spec.judgeCall && props.spec.judgeCallReadings && <div className="mt-2 rounded-lg bg-amber-500/10 p-3 text-amber-100 ring-1 ring-amber-400/40"><div className="eyebrow !text-amber-300">Judge call</div><div>A: {props.spec.judgeCallReadings.readingA}</div><div>B: {props.spec.judgeCallReadings.readingB}</div><div className="mt-1">At the table: {props.spec.judgeCallReadings.practical}</div></div>}
      {props.spec.sources.length > 0 && <div className="mt-2 text-xs text-moon-400">Sources: {props.spec.sources.map((s) => s.ref + (s.quote ? ` ("${s.quote}")` : '')).join(' · ')}</div>}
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
  if (!puzzle) return <div className="panel p-4">Puzzle not found. <a className="text-luna-300 underline" href={href('gym')}>Back to the Gym</a></div>;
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
    if (p.book === 'Dominus' && grade === 'optimal') awardBadge('dominus-apprentice');
    if (p.book === 'Summon Negation' && grade === 'optimal') awardBadge('summon-stopper');
    if (p.book === 'Verdict of Anubis' && grade === 'optimal') awardBadge('verdict-bearer');
    if (p.book === 'Divine Serpent' && grade === 'optimal') awardBadge('serpent-tamer');
    if (props.setId) pushSessionResult(props.setId, { id: p.id, grade, ms, delta });
    play(grade === 'optimal' ? 'great' : grade === 'reasonable' ? 'good' : 'bad');
    setResult({ grade, why: whyText, delta });
    props.onComplete?.();
  };
  const next = () => { if (props.setId) { if (props.idx + 1 < props.setLen) navigate('puzzle', { set: props.setId, i: String(props.idx + 1) }); else navigate('daily', { preset: 'summary', set: props.setId }); } else { const i = CURATED.findIndex((x) => x.id === p.id); const n = CURATED[(i + 1) % CURATED.length]; navigate('puzzle', { id: n.id }); } };
  const header = (
    <div className="panel relative overflow-hidden">
      <CardArt cardId={puzzleArt(p)} className="absolute inset-y-0 right-0 h-full w-1/2" opacity={0.4} fade />
      <div className="absolute inset-0 bg-gradient-to-r from-night-800 via-night-800/85 to-transparent" />
      <div className="relative flex flex-wrap items-center justify-between gap-3 p-5">
        <div><div className="eyebrow">{p.book} · <span className="text-gold-300">{'★'.repeat(p.stars)}</span>{'☆'.repeat(5 - p.stars)} · {p.rating}{props.setId ? ` · ${props.idx + 1}/${props.setLen}` : ''}</div><h2 className="mt-1 font-display text-2xl">{p.title}</h2></div>
        <div className="flex flex-wrap gap-1.5">{p.tags.map((t) => <span key={t} className="chip">{t}</span>)}<span className="chip-luna">~{p.seconds}s</span></div>
      </div>
    </div>
  );
  const review = result && (
    <div className={`panel-strong pop p-5 ${result.grade === 'optimal' ? 'ring-1 ring-emerald-400/50' : result.grade === 'reasonable' ? 'ring-1 ring-sky-400/50' : result.grade === 'suboptimal' ? 'ring-1 ring-amber-400/50' : 'ring-1 ring-rose-400/50'}`}>
      <div className={`font-display text-2xl ${result.grade === 'optimal' ? 'text-emerald-300' : result.grade === 'reasonable' ? 'text-sky-300' : result.grade === 'suboptimal' ? 'text-amber-300' : 'text-rose-300'}`}>{result.grade === 'optimal' ? '✦ ' : ''}{GRADE_LABEL[result.grade]}</div>
      <div className="mt-1 whitespace-pre-line text-base leading-relaxed text-moon-100">{result.why}</div>
      <div className="mt-2 flex flex-wrap gap-1.5">{Object.entries(result.delta).map(([k, v], i) => <span key={k} className={`chip rise ${v >= 0 ? '!text-emerald-200' : '!text-rose-200'}`} style={{ ['--i' as string]: i }}>{k === 'global' ? 'Rating' : skillName(k)} {v >= 0 ? '+' : ''}{v}</span>)}</div>
      {why && <div className="pop mt-3 rounded-xl bg-white/5 p-4 text-sm leading-relaxed hairline"><div className="eyebrow">Why</div><div className="mt-1 text-moon-100">{p.explanation}</div></div>}
      {best && <div className="pop mt-3 rounded-xl bg-white/5 p-4 text-sm leading-relaxed hairline"><div className="eyebrow">Best line</div>{p.bestLine ?? (p.kind === 'interactive' ? p.solution.map((s, i) => `${i + 1}. ${String(s.label).replace(/^\/|\/$/g, '')}${s.picks ? ` → ${s.picks.map((x) => Array.isArray(x) ? x.map(String).join(' + ') : String(x)).join(', ')}` : ''}`).join('\n') : p.kind === 'choice' ? p.options.filter((o) => o.grade === 'optimal').map((o) => o.text).join('; ') : '')}</div>}
      {p.kind === 'drill' && p.spec && <SpecDebrief spec={p.spec} matched={drillOutcome} />}
      <div className="mt-4 flex flex-wrap gap-2">
        {!props.embedded && <button className="btn-primary" onClick={next}>Next →</button>}
        <button className="btn-ghost" onClick={() => setWhy(!why)}>Why?</button>
        <button className="btn-ghost" onClick={() => setBest(!best)}>Show best line</button>
        <button className="btn-ghost" onClick={() => { setResult(null); setWhy(false); setBest(false); start.current = Date.now(); setAttempt((a) => a + 1); }}>Try again</button>
        <button className="btn-ghost" onClick={() => update((pr) => { if (pr.savedPuzzles.includes(p.id)) pr.savedPuzzles = pr.savedPuzzles.filter((x) => x !== p.id); else pr.savedPuzzles.push(p.id); })}>{saved ? '★ Saved' : '☆ Save puzzle'}</button>
      </div>
    </div>
  );
  return (
    <div className="space-y-3">
      {!props.embedded && <a href={props.setId ? href('daily') : href('gym')} className="text-xs text-luna-300">← {props.setId ? 'Session' : 'Gotcha Gym'}</a>}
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
    <div className="space-y-3">
      {state && <div><Playmat state={state} compact /><Hand state={state} player={0} size="md" /><div className="text-center text-sm text-moon-300">Board shown for context · Opponent's hand: {state.players[1].hand.length} · Your LP {state.players[0].lp} · Opp LP {state.players[1].lp}</div></div>}
      {p.showHand && <div className="panel flex flex-wrap justify-center gap-3 p-4"><div className="w-full text-center"><span className="eyebrow">Your hand</span></div>{p.showHand.map((id, i) => <div key={i} className="rise" style={{ ['--i' as string]: i }}><CardTile cardId={id} size="lg" /></div>)}</div>}
      <div className="panel p-5">
        <div className="font-display text-lg leading-snug text-moon-100">{p.prompt}</div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">{p.options.map((o, i) => <button key={i} disabled={props.done} onClick={() => toggle(i)} className={`rise flex items-center gap-3 rounded-2xl p-3 text-left text-sm transition-[background-color,box-shadow,transform] active:scale-[0.98] ${picked.includes(i) ? 'bg-luna-500/20 shadow-glow' : 'bg-white/[0.05] hover:bg-white/[0.09] hairline'} ${props.done ? (o.grade === 'optimal' ? '!bg-emerald-500/10 ring-1 ring-emerald-400/60' : o.grade === 'reasonable' ? 'ring-1 ring-sky-400/40' : '') : ''}`} style={{ ['--i' as string]: i }}>{o.cardId && <CardTile cardId={o.cardId} size="sm" static />}<span className="min-w-0"><span className="block font-medium leading-snug text-moon-100">{o.text}</span>{props.done && <span className="mt-1 block text-xs leading-snug text-moon-300"><span className={o.grade === 'optimal' ? 'text-emerald-300' : o.grade === 'reasonable' ? 'text-sky-300' : 'text-rose-300'}>{GRADE_LABEL[o.grade]}</span> — {o.why}</span>}</span></button>)}</div>
        {p.multi && !props.done && <div className="mt-4 flex items-center justify-between"><span className="text-sm text-moon-300">Pick {p.multi.pick}</span><button className="btn-primary" disabled={picked.length !== p.multi.pick} onClick={() => props.onAnswer(picked)}>Confirm</button></div>}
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
      <div className="flex flex-wrap gap-2 text-xs">
        {!props.done && <button className="btn-ghost !py-1" onClick={() => { setShowHint(true); setHints((h) => h + 1); }}>💡 Hint</button>}
        {!props.done && p.giveUp && <button className="btn-ghost !py-1" onClick={() => props.onFinish(game.state, game.actions, true, game.illegal, hints)}>{p.giveUp.text}</button>}
        {!props.done && !p.giveUp && <button className="btn-ghost !py-1" onClick={() => props.onFinish(game.state, game.actions, false, game.illegal, hints)}>I'm done</button>}
        {props.done && <button className="btn-ghost !py-1" onClick={playSolution}>Show solution on the board</button>}
        <button className="btn-ghost !py-1" onClick={() => { game.reset(scenario(p.scenario)); setShowingSolution(false); }}>Reset board</button>
        <span className="chip">actions {game.actions}{p.par ? ` / par ${p.par}` : ''}</span>
      </div>
      <GameTable state={game.state} onMove={(c) => !props.done && game.move(c)} onAnswer={game.answer} onCancelPrompt={game.cancel} coach={coach} onUndo={game.undo} canUndo={game.canUndo && !props.done} compact showAllMoves />
    </div>
  );
}
