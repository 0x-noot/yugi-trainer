import { useEffect, useMemo, useRef, useState } from 'react';
import { CORE_LINES, LEVELS, coreLine, currentStep, type CoreLine } from '../../tutorials/coreLines';
import { useDrill } from './DrillView';
import { GameTable, type CoachMessage, type Hint } from '../components/GameTable';
import { useStore } from '../store';
import { navigate, href } from '../router';
import { Icon } from '../components/Icon';
import { PageHeader, Segmented, Track } from '../components/ui';
import { play } from '../sound';
import { legalMoves } from '../../engine/legal';

const LINE_ART: Record<CoreLine['id'], string> = { first: 'number-41-bagooska-the-terribly-tired-tapir', second: 'odd-eyes-absolute-dragon', eldlich: 'eldlich-the-golden-lord' };

/** Core Lines Lab: the three Primite Traps core lines (first / second / eldlich) with fading assistance (levels 1–4) and Explain Why at every step. */
export default function ComboLab(props: { line?: string; level: number }) {
  const line = coreLine(props.line ?? 'first') ?? CORE_LINES[0];
  const level = Math.min(4, Math.max(1, props.level || 1)) as 1 | 2 | 3 | 4;
  const done = useStore((s) => s.progress.curriculum.coreLines);
  return (
    <div className="space-y-5">
      <PageHeader eyebrow={`Core Lines Lab · ${line.when}`} title={line.title} art={LINE_ART[line.id]} compact subtitle={line.summary}>
        <div className="mt-4 space-y-2">
          <Segmented label="Line" value={line.id} onChange={(v) => navigate('combo', { line: v, level: String(level) })} options={CORE_LINES.map((l) => ({ value: l.id, label: <>{l.title.split(':')[0]}{[1, 2, 3, 4].every((n) => done.includes(`${l.id}:${n}`)) && <Icon name="check" size={14} className="text-emerald-300" />}</> }))} />
          <Segmented label="Assistance level" tone="ore" size="sm" scroll value={level} onChange={(v) => navigate('combo', { line: line.id, level: String(v) })} options={LEVELS.map((lv) => ({ value: lv.n, title: lv.desc, label: <>{done.includes(`${line.id}:${lv.n}`) ? <Icon name="check" size={13} /> : <span className="tabular-nums">{lv.n}.</span>}{lv.title}</> }))} />
        </div>
      </PageHeader>
      <LineRunner key={`${line.id}:${level}`} line={line} level={level} />
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-400">Also: <a className="link" href={href('hands')}>Opening Hand Lab</a><a className="link" href={href('academy')}>Academy</a></div>
    </div>
  );
}

function LineRunner(props: { line: CoreLine; level: 1 | 2 | 3 | 4 }) {
  const { line, level } = props;
  const done = useStore((st) => st.progress.curriculum.coreLines);
  const g = useDrill(line.drill);
  const update = useStore((s) => s.update);
  const awardBadge = useStore((s) => s.awardBadge);
  const [hints, setHints] = useState(0);
  const [hintOpen, setHintOpen] = useState(false);
  const [why, setWhy] = useState(false);
  const recorded = useRef(false);
  const s = g.state;
  const cur = currentStep(line, s);
  const reached = line.goal(s);
  const passed = reached && (level < 4 || (hints <= 1 && g.illegal === 0));
  useEffect(() => {
    if (!reached || recorded.current) return;
    recorded.current = true;
    update((p) => {
      p.stats.combosAttempted++;
      if (passed) {
        p.stats.combosDone++;
        const key = `${line.id}:${level}`;
        if (!p.curriculum.coreLines.includes(key)) p.curriculum.coreLines.push(key);
        if (line.id === 'first' && !p.comboLevelsDone.includes(level)) p.comboLevelsDone.push(level);
        p.stats.hintsUsed += hints;
      }
    });
    const all = CORE_LINES.every((l) => useStore.getState().progress.curriculum.coreLines.includes(`${l.id}:4`));
    if (all) awardBadge('core-lines');
    play(passed ? 'complete' : 'good');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reached]);
  const hint: Hint | null = useMemo(() => {
    if (!cur || reached) return null;
    if (level === 1 || (level === 4 && hintOpen)) {
      // The recommended answer to the prompt in progress (the step's picks are consumed in order).
      const pick = s.pending ? cur.picks?.[s.pending.cmd.choices?.length ?? 0] : undefined;
      const pickLabel = pick === undefined ? undefined : Array.isArray(pick) ? pick.filter((x): x is string | RegExp => typeof x === 'string' || x instanceof RegExp) : pick;
      // Your own effect is on the Chain and you hold priority (you could chain Ash to it): the step is to let it resolve.
      const moves = !s.pending && s.window?.player === 0 ? legalMoves(s, 0) : [];
      const stepLegal = moves.some((m) => (typeof cur.move === 'string' ? m.label.includes(cur.move) : cur.move.test(m.label)));
      const pass = moves.find((m) => m.kind === 'pass');
      const top = s.chain[s.chain.length - 1];
      if (pass && !stepLegal && top?.controller === 0) return { moveLabel: pass.label, text: `Nothing to add: pass ("${pass.label}") so your ${top.label.split(':')[0]} resolves.` };
      return { moveLabel: cur.move, pickLabel, text: s.pending && cur.pickHint ? cur.pickHint : cur.what };
    }
    return null;
  }, [cur, reached, level, hintOpen, s.pending, s.window, s.chain]); // eslint-disable-line react-hooks/exhaustive-deps
  // Off the line (a different answer used up an effect the next step needs): say so instead of hinting a dead move.
  const offLine = !!cur && !reached && !s.pending && !s.window && s.turnPlayer === 0 && level <= 2 && !legalMoves(s, 0).some((m) => (typeof cur.move === 'string' ? m.label.includes(cur.move) : cur.move.test(m.label)));
  const coach: CoachMessage[] = [];
  if (reached) coach.push({ category: 'CHECKPOINT', title: passed ? 'Line complete' : 'End board reached', body: passed ? line.goalText : `${line.goalText}\nLevel 4 needs at most 1 hint and no illegal attempts (hints ${hints}, illegal ${g.illegal}).` });
  else if (cur) {
    if (level === 1) coach.push({ category: 'STRATEGY', title: cur.what, body: cur.why });
    if (level === 2) coach.push({ category: 'OBJECTIVE', title: cur.objective, body: `Checkpoint: ${cur.checkpoint}` });
    if (level === 3) coach.push({ category: 'CHECKPOINT', title: cur.checkpoint, body: `Goal: ${line.goalText}` });
    if (level === 4) coach.push({ category: 'OBJECTIVE', title: 'No hints', body: `Goal: ${line.goalText}` });
    if (level === 4 && hintOpen) coach.push({ category: 'STRATEGY', title: 'Hint', body: cur.objective });
  }
  if (offLine) coach.unshift({ category: 'LEGALITY', title: 'Off the line', body: 'The next step of this line is no longer possible from here (an earlier choice used up what it needs). Undo your last action, or Restart.' });
  if (s.lastError) coach.push({ category: 'LEGALITY', title: 'Not allowed', body: s.lastError });
  const doneSteps = line.steps.slice(0, cur ? line.steps.indexOf(cur) : line.steps.length);
  const explain = why && (
    <div className="panel pop p-5 text-sm leading-relaxed">
      <div className="eyebrow">Explain why</div>
      {cur && <div className="mt-2"><div className="font-display text-lg text-ink-100">Now: {cur.what}</div><div className="mt-1.5 text-base text-ink-200"><b className="text-ink-100">Why:</b> {cur.why}</div>{cur.rule && <div className="mt-2 flex gap-2 rounded-xl bg-sky-500/10 px-3 py-2 text-sky-100"><Icon name="book" size={16} className="mt-0.5 text-sky-300" /><span><b>Rule:</b> {cur.rule}</span></div>}{cur.ifInterrupted && <div className="mt-2 flex gap-2 rounded-xl bg-amber-500/10 px-3 py-2 text-amber-100"><Icon name="alert" size={16} className="mt-0.5 text-amber-300" /><span><b>If interrupted:</b> {cur.ifInterrupted}</span></div>}</div>}
      {doneSteps.length > 0 && <><div className="label mt-4">Done so far</div><ol className="mt-1.5 space-y-1.5 text-ink-300">{doneSteps.map((st, i) => <li key={st.id} className="flex gap-2"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-[0.625rem] font-bold text-emerald-200">{i + 1}</span><span><span className="text-ink-100">{st.what}</span> — {st.why}</span></li>)}</ol></>}
    </div>
  );
  const stepNo = cur ? line.steps.indexOf(cur) + 1 : line.steps.length;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2" role="toolbar" aria-label="Line controls">
        <button className="btn-ghost btn-sm" aria-pressed={why} onClick={() => setWhy(!why)}><Icon name="info" size={15} />{why ? 'Hide explanation' : 'Explain why'}</button>
        {level === 4 && !reached && <button className="btn-ghost btn-sm" onClick={() => { if (!hintOpen) setHints((h) => h + 1); setHintOpen(true); }}><Icon name="bulb" size={15} />Hint <span className="tabular-nums text-ink-400">({hints})</span></button>}
        {level >= 2 && !reached && <button className="btn-quiet btn-sm" onClick={() => { setHints((h) => h + 1); navigate('combo', { line: line.id, level: String(level - 1) }); }}>Easier level</button>}
        <button className="btn-ghost btn-sm" onClick={() => { g.reset(); recorded.current = false; setHints(0); setHintOpen(false); }}><Icon name="refresh" size={15} />Restart</button>
        <span className="ml-auto flex items-center gap-2 text-xs text-ink-400"><Track value={stepNo / line.steps.length} className="w-24" tone={reached ? 'good' : 'arcane'} label="Line progress" /><span className="tabular-nums">step {stepNo}/{line.steps.length}</span></span>
        {g.illegal > 0 && <span className="chip-bad chip-sm tabular-nums">illegal {g.illegal}</span>}
        {reached && level < 4 && <button className="btn-ore btn-sm" onClick={() => navigate('combo', { line: line.id, level: String(level + 1) })}>Next level<Icon name="arrow-right" size={15} /></button>}
      </div>
      {explain}
      <GameTable state={s} onMove={(c) => !reached && g.move(c)} onAnswer={g.answer} onCancelPrompt={g.cancel} hint={hint} coach={coach} onUndo={g.undo} canUndo={g.canUndo && !reached} compact showAllMoves={level <= 2}
        extraPanel={reached ? (
          <div className="panel flex flex-wrap gap-2 p-3">
            {level < 4 && <button className="btn-ore btn-sm" onClick={() => navigate('combo', { line: line.id, level: String(level + 1) })}>Level {level + 1}<Icon name="arrow-right" size={15} /></button>}
            {level === 4 && !passed && <button className="btn-primary btn-sm" onClick={() => { g.reset(); recorded.current = false; setHints(0); setHintOpen(false); }}>Try level 4 again</button>}
            {level === 4 && passed && CORE_LINES.find((l) => l.id !== line.id && !done.includes(`${l.id}:4`)) && <button className="btn-ore btn-sm" onClick={() => navigate('combo', { line: CORE_LINES.find((l) => l.id !== line.id && !done.includes(`${l.id}:4`))!.id, level: '1' })}>Next line<Icon name="arrow-right" size={15} /></button>}
            <button className="btn-ghost btn-sm" onClick={() => { g.reset(); recorded.current = false; setHints(0); setHintOpen(false); }}><Icon name="refresh" size={15} />Play it again</button>
          </div>
        ) : undefined} />
    </div>
  );
}
