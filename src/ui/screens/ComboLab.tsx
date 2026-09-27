import { useEffect, useMemo, useRef, useState } from 'react';
import { CORE_LINES, LEVELS, coreLine, currentStep, type CoreLine } from '../../tutorials/coreLines';
import { useDrill } from './DrillView';
import { GameTable, type CoachMessage, type Hint } from '../components/GameTable';
import { useStore } from '../store';
import { navigate, href } from '../router';
import { CardArt } from '../components/CardTile';
import { play } from '../sound';

const LINE_ART: Record<string, string> = { first: 'treasures-of-the-kings', serpent: 'apophis-the-serpent', second: 'primite-drillbeam' };

/** Core Lines Lab: the three Odion core lines with fading assistance (levels 1–4) and Explain Why at every step. */
export default function ComboLab(props: { line?: string; level: number }) {
  const line = coreLine(props.line ?? 'first') ?? CORE_LINES[0];
  const level = Math.min(4, Math.max(1, props.level || 1)) as 1 | 2 | 3 | 4;
  const done = useStore((s) => s.progress.curriculum.coreLines);
  return (
    <div className="space-y-4">
      <section className="panel-strong relative overflow-hidden rise">
        <CardArt cardId={LINE_ART[line.id]} className="absolute inset-y-0 right-0 h-full w-1/2" opacity={0.4} fade />
        <div className="absolute inset-0 bg-gradient-to-r from-night-900 via-night-900/85 to-transparent" />
        <div className="relative p-5">
          <div className="eyebrow">Core Lines Lab · {line.when}</div>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl">{line.title}</h1>
          <p className="mt-2 max-w-2xl text-sm text-moon-200">{line.summary}</p>
          <div className="mt-3 flex flex-wrap gap-2">{CORE_LINES.map((l) => <button key={l.id} className={l.id === line.id ? 'chip-luna' : 'chip hover:bg-white/10'} onClick={() => navigate('combo', { line: l.id, level: String(level) })}>{l.title.split(':')[0]}{[1, 2, 3, 4].every((n) => done.includes(`${l.id}:${n}`)) ? ' ✓' : ''}</button>)}</div>
          <div className="mt-2 flex flex-wrap gap-2">{LEVELS.map((lv) => <button key={lv.n} title={lv.desc} className={lv.n === level ? 'chip-gold' : 'chip hover:bg-white/10'} onClick={() => navigate('combo', { line: line.id, level: String(lv.n) })}>{done.includes(`${line.id}:${lv.n}`) ? '✓ ' : `${lv.n}. `}{lv.title}</button>)}</div>
        </div>
      </section>
      <LineRunner key={`${line.id}:${level}`} line={line} level={level} />
      <div className="text-sm text-moon-400">Also: <a className="text-luna-300 underline" href={href('hands')}>Opening Hand Lab</a> (what to Set / hold / play) · <a className="text-luna-300 underline" href={href('academy')}>Academy</a></div>
    </div>
  );
}

function LineRunner(props: { line: CoreLine; level: 1 | 2 | 3 | 4 }) {
  const { line, level } = props;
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
    if (level === 1 || (level === 4 && hintOpen)) return { moveLabel: cur.move, text: s.pending && cur.pickHint ? cur.pickHint : cur.what };
    return null;
  }, [cur, reached, level, hintOpen, s.pending]);
  const coach: CoachMessage[] = [];
  if (reached) coach.push({ category: 'CHECKPOINT', title: passed ? 'Line complete' : 'End board reached', body: passed ? line.goalText : `${line.goalText}\nLevel 4 needs at most 1 hint and no illegal attempts (hints ${hints}, illegal ${g.illegal}).` });
  else if (cur) {
    if (level === 1) coach.push({ category: 'STRATEGY', title: cur.what, body: cur.why });
    if (level === 2) coach.push({ category: 'OBJECTIVE', title: cur.objective, body: `Checkpoint: ${cur.checkpoint}` });
    if (level === 3) coach.push({ category: 'CHECKPOINT', title: cur.checkpoint, body: `Goal: ${line.goalText}` });
    if (level === 4) coach.push({ category: 'OBJECTIVE', title: 'No hints', body: `Goal: ${line.goalText}` });
    if (level === 4 && hintOpen) coach.push({ category: 'STRATEGY', title: 'Hint', body: cur.objective });
  }
  if (s.lastError) coach.push({ category: 'LEGALITY', title: 'Not allowed', body: s.lastError });
  const doneSteps = line.steps.slice(0, cur ? line.steps.indexOf(cur) : line.steps.length);
  const explain = why && (
    <div className="panel p-4 text-sm leading-relaxed">
      <div className="eyebrow">Explain why</div>
      {cur && <div className="mt-1"><div className="font-display text-base text-moon-100">Now: {cur.what}</div><div className="mt-1 text-moon-200"><b>Why:</b> {cur.why}</div>{cur.rule && <div className="mt-1 text-sky-200"><b>Rule:</b> {cur.rule}</div>}{cur.ifInterrupted && <div className="mt-1 text-amber-200"><b>If interrupted:</b> {cur.ifInterrupted}</div>}</div>}
      {doneSteps.length > 0 && <ol className="mt-3 list-decimal space-y-1 pl-5 text-moon-300">{doneSteps.map((st) => <li key={st.id}><span className="text-moon-100">{st.what}</span> — {st.why}</li>)}</ol>}
    </div>
  );
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <button className="btn-ghost !py-1" onClick={() => setWhy(!why)}>{why ? 'Hide' : 'Explain why'}</button>
        {level === 4 && !reached && <button className="btn-ghost !py-1" onClick={() => { if (!hintOpen) setHints((h) => h + 1); setHintOpen(true); }}>💡 Hint ({hints})</button>}
        {level >= 2 && !reached && <button className="btn-ghost !py-1" onClick={() => { setHints((h) => h + 1); navigate('combo', { line: line.id, level: String(level - 1) }); }}>Easier level</button>}
        <button className="btn-ghost !py-1" onClick={() => { g.reset(); recorded.current = false; setHints(0); setHintOpen(false); }}>Restart</button>
        <span className="chip">step {cur ? line.steps.indexOf(cur) + 1 : line.steps.length}/{line.steps.length}</span>
        {g.illegal > 0 && <span className="chip">illegal {g.illegal}</span>}
        {reached && level < 4 && <button className="btn-primary !py-1" onClick={() => navigate('combo', { line: line.id, level: String(level + 1) })}>Next level →</button>}
      </div>
      {explain}
      <GameTable state={s} onMove={(c) => !reached && g.move(c)} onAnswer={g.answer} onCancelPrompt={g.cancel} hint={hint} coach={coach} onUndo={g.undo} canUndo={g.canUndo && !reached} compact showAllMoves={level <= 2} />
    </div>
  );
}
