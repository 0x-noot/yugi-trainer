import { useEffect, useMemo, useRef, useState } from 'react';
import { GOLD_LEO_COMBO, CHECKPOINTS, goldLeoStart, goldLeoStartWithHand, type ComboStep } from '../../tutorials/goldLeoCombo';
import { useGame } from '../useGame';
import { GameTable, type CoachMessage, type Hint } from '../components/GameTable';
import { legalMoves } from '../../engine/legal';
import { fieldMonsters } from '../../engine/state';
import { getCard } from '../../cards';
import { useStore } from '../store';
import { navigate, href } from '../router';
import { step as engineStep, answer as engineAnswer } from '../../engine/driver';
import type { GameState } from '../../engine/types';
import { play } from '../sound';

function matchesStep(label: string, st: ComboStep): boolean { return typeof st.move.label === 'string' ? label.includes(st.move.label) : st.move.label.test(label); }
function pickOption(prompt: { options: { label: string; value: unknown; group?: string }[] }, pick: string | RegExp | (string | RegExp)[]): unknown {
  const full = (o: { label: string; group?: string }) => (o.group ? `${o.label} [${o.group}]` : o.label);
  const one = (p: string | RegExp) => prompt.options.find((o) => (typeof p === 'string' ? full(o) === p || o.label === p : p.test(full(o))))?.value;
  return Array.isArray(pick) ? pick.map(one) : one(pick);
}
function endBoardOk(s: GameState): { ligers: number; ok: boolean } {
  const names = fieldMonsters(s, 0).map((m) => getCard(m.cardId).name);
  const ligers = names.filter((n) => n === 'Lunalight Liger Dancer').length;
  return { ligers, ok: ligers >= 2 };
}

export default function ComboLab(props: { level: number }) {
  const level = Math.min(4, Math.max(1, props.level));
  const game = useGame(() => (level === 4 ? goldLeoStartWithHand() : goldLeoStart()));
  const [stepIdx, setStepIdx] = useState(0);
  const [offTrack, setOffTrack] = useState(false);
  const [explain, setExplain] = useState(false);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [finished, setFinished] = useState(false);
  const [watching, setWatching] = useState(false);
  const update = useStore((s) => s.update);
  const bump = useStore((s) => s.bumpStat);
  const st = GOLD_LEO_COMBO[stepIdx];
  const moves = useMemo(() => legalMoves(game.state, 0), [game.state]);
  const passMove = moves.find((m) => m.kind === 'pass');
  const inResponse = !!game.state.window && game.state.window.kind !== 'trigger' && game.state.window.player === 0;
  const expectedRaw = st ? moves.find((m) => matchesStep(m.label, st)) : undefined;
  // When the user holds priority in a response window (e.g. Liger's Quick Effect is available) the guided move is to pass.
  const expected = expectedRaw ?? (inResponse && st ? passMove : undefined);
  useEffect(() => { game.reset(level === 4 ? goldLeoStartWithHand() : goldLeoStart()); setStepIdx(0); setOffTrack(false); setFinished(false); setHintsUsed(0); setShowHint(false); /* eslint-disable-next-line */ }, [level]);

  // Detect step progress: when the expected move disappears (was taken) advance.
  const onMove = (cmd: import('../../engine/types').Command, mv?: { label: string; kind?: string }) => {
    if (st && mv && matchesStep(mv.label, st)) { setStepIdx((i) => i + 1); setOffTrack(false); }
    else if (mv?.kind === 'pass' && (inResponse || game.state.window?.kind === 'attack')) { /* resolving a chain: not a deviation */ }
    else if (st && level <= 2) setOffTrack(true);
    game.move(cmd);
  };
  const onAnswer = (v: unknown) => { game.answer(v); };
  useEffect(() => { if (!finished && !game.state.pending && stepIdx >= GOLD_LEO_COMBO.length) { setFinished(true); const r = endBoardOk(game.state); play(r.ok ? 'complete' : 'bad'); update((p) => { if (r.ok && !p.comboLevelsDone.includes(level)) p.comboLevelsDone.push(level); if (level === 4 && r.ok && hintsUsed <= 1 && game.illegal === 0 && !p.checkrides.includes('gold-leo')) p.checkrides.push('gold-leo'); p.stats.combosAttempted++; if (r.ok) p.stats.combosDone++; p.stats.hintsUsed += hintsUsed; p.stats.illegalAttempts += game.illegal; }); } }, [stepIdx, finished, game.state, level, hintsUsed, game.illegal, update]);
  const finishFree = () => { const r = endBoardOk(game.state); setFinished(true); play(r.ok ? 'complete' : 'bad'); update((p) => { if (r.ok && !p.comboLevelsDone.includes(level)) p.comboLevelsDone.push(level); if (level === 4 && r.ok && hintsUsed <= 1 && game.illegal === 0 && !p.checkrides.includes('gold-leo')) p.checkrides.push('gold-leo'); p.stats.combosAttempted++; if (r.ok) p.stats.combosDone++; p.stats.hintsUsed += hintsUsed; p.stats.illegalAttempts += game.illegal; }); };

  // Watch Me: a self-scheduling loop that reads the latest state through refs (no render-timing races).
  const stateRef = useRef(game.state); stateRef.current = game.state;
  const stepRef = useRef(stepIdx); stepRef.current = stepIdx;
  const watchingRef = useRef(false);
  const lastToggle = useRef(0);
  const runStep = (): boolean => {
    const cur = GOLD_LEO_COMBO[stepRef.current];
    if (!cur) return false;
    let base = stateRef.current;
    if (base.pending) { console.debug('[watch] pending prompt blocks auto-play', base.pending.prompt.title); return false; }
    if (base.window && base.window.player === 0 && base.window.kind !== 'trigger' && !legalMoves(base, 0).some((m) => matchesStep(m.label, cur))) base = engineStep(base, { type: 'pass' });
    const mv = legalMoves(base, 0).find((m) => matchesStep(m.label, cur));
    if (!mv) { console.debug('[watch] expected move not legal', String(cur.move.label), legalMoves(base, 0).map((m) => m.label)); setOffTrack(true); return false; }
    let s = engineStep(base, mv.cmd);
    for (const pick of cur.move.picks ?? []) { if (!s.pending && s.window && s.window.player === 0) s = engineStep(s, { type: 'pass' }); if (!s.pending) break; s = engineAnswer(s, pickOption(s.pending.prompt, pick)); }
    if (s.pending?.error || s.lastError) { console.debug('[watch] engine rejected step', cur.n, s.pending?.error ?? s.lastError); setOffTrack(true); return false; }
    if (!s.pending && s.window && s.window.player === 0 && s.window.kind !== 'trigger') s = engineStep(s, { type: 'pass' });
    stateRef.current = s; stepRef.current += 1;
    game.reset(s); setStepIdx(stepRef.current);
    return true;
  };
  const watchStep = () => { runStep(); };
  const runStepRef = useRef(runStep); runStepRef.current = runStep;
  useEffect(() => {
    watchingRef.current = watching;
    if (!watching) return;
    const id = setInterval(() => {
      let ok = false;
      try { ok = runStepRef.current(); } catch (e) { console.error('[watch] loop error', e); setOffTrack(true); }
      if (!ok || stepRef.current >= GOLD_LEO_COMBO.length) { clearInterval(id); watchingRef.current = false; setWatching(false); }
    }, 700);
    return () => clearInterval(id);
  }, [watching]);

  const coach: CoachMessage[] = [];
  if (st) {
    if (level === 1) coach.push({ category: 'OBJECTIVE', title: `Step ${st.n}/${GOLD_LEO_COMBO.length}: ${st.title}`, body: st.what });
    if (level === 2) coach.push({ category: 'OBJECTIVE', title: `Objective ${st.n}`, body: `Your objective is: ${st.objective}` });
    if (level === 3) coach.push({ category: 'CHECKPOINT', title: `Checkpoint: ${CHECKPOINTS[st.checkpoint]}`, body: CHECKPOINTS.map((c, i) => `${i < st.checkpoint ? '✓' : i === st.checkpoint ? '▶' : '○'} ${c}`).join('\n') });
    if (level === 4 && stepIdx === 0) coach.push({ category: 'OBJECTIVE', title: 'Gold Leo Checkride', body: 'You have Gold Leo and four non-engine cards. Build the strongest board you can. No hints unless you ask (each hint counts).' });
  }
  if (offTrack && level <= 2) coach.push({ category: 'STRATEGY', title: 'Off the guided line', body: 'That action is legal, but it is not the official line. Use Undo to get back on track, or keep going and compare your end board.' });
  if (game.state.lastError) coach.push({ category: 'LEGALITY', title: 'Not allowed', body: game.state.lastError });
  if (finished) { const r = endBoardOk(game.state); coach.push({ category: r.ok ? 'FOLLOW-UP' : 'STRATEGY', title: r.ok ? 'Combo complete' : 'Not the full board', body: r.ok ? `Two Liger Dancers on board. Hints used: ${hintsUsed}, illegal attempts: ${game.illegal}.${level === 4 && hintsUsed <= 1 && game.illegal === 0 ? ' Gold Leo Checkride PASSED.' : ''}` : `You ended with ${r.ligers} Liger Dancer(s). Review the Explain Why on the steps you skipped.` }); }
  const hint: Hint | null = st && (level === 1 || showHint) && expected ? { moveLabel: expected.label, uids: expected.uid ? [expected.uid] : [], text: expected === passMove && !expectedRaw ? 'Nothing to chain — say "no response" so the Chain resolves.' : level === 1 ? `${st.title} — ${expected.label}` : st.what } : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><a href={href('academy')} className="text-sm text-luna-200">← Academy</a><h1 className="font-display text-2xl">Combo Lab · Gold Leo line</h1></div>
        <div className="flex items-center gap-1 overflow-x-auto scrollbar-thin">
          {[1, 2, 3, 4].map((lv) => <button key={lv} className={lv === level ? 'chip-luna' : 'chip hover:bg-white/10'} onClick={() => navigate('combo', { level: String(lv) })}>L{lv} · {['Watch / Do', 'Objectives', 'Checkpoints', 'No hints'][lv - 1]}</button>)}
        </div>
      </div>
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-thin">
        <span className="chip-gold shrink-0">Step {Math.min(stepIdx, GOLD_LEO_COMBO.length)}/{GOLD_LEO_COMBO.length}</span>
        <span className="hidden h-2 w-40 overflow-hidden rounded-full bg-white/10 sm:block"><span className="block h-full rounded-full bg-gradient-to-r from-gold-500 to-gold-300 transition-[width] duration-500" style={{ width: `${(Math.min(stepIdx, GOLD_LEO_COMBO.length) / GOLD_LEO_COMBO.length) * 100}%` }} /></span>
        {level === 1 && <button className={`btn-ghost shrink-0 !py-1 ${watching ? '!border-luna-400' : ''}`} onClick={() => { const now = Date.now(); if (now - lastToggle.current < 400) return; lastToggle.current = now; setWatching(!watching); }}>{watching ? '⏸ Pause' : '▶ Watch me'}</button>}
        {level === 1 && !watching && <button className="btn-ghost shrink-0 !py-1" onClick={watchStep} disabled={!st}>Step ⏭</button>}
        {level >= 2 && st && <button className="btn-ghost shrink-0 !py-1" onClick={() => { setShowHint(true); setHintsUsed((h) => h + 1); bump('hintsUsed'); }}>💡 Hint ({hintsUsed})</button>}
        {st && <button className="btn-ghost shrink-0 !py-1" onClick={() => setExplain(true)}>Explain why</button>}
        {level >= 3 && !finished && <button className="btn-primary shrink-0 !py-1" onClick={finishFree}>I'm done — evaluate</button>}
        <button className="btn-ghost shrink-0 !py-1" onClick={() => { game.reset(level === 4 ? goldLeoStartWithHand() : goldLeoStart()); setStepIdx(0); setFinished(false); setOffTrack(false); setShowHint(false); }}>Restart</button>
      </div>
      <GameTable state={game.state} onMove={onMove} onAnswer={onAnswer} onCancelPrompt={game.cancel} hint={hint} showAllMoves={level === 1} coach={coach} onUndo={() => { game.undo(); setStepIdx((i) => Math.max(0, i - 1)); setOffTrack(false); }} canUndo={game.canUndo} title={`Level ${level}`} />
      {explain && st && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3" onClick={() => setExplain(false)}>
          <div className="panel-strong pop max-h-[85vh] w-full max-w-2xl overflow-y-auto p-6" onClick={(e) => e.stopPropagation()}>
            <div className="eyebrow">Explain why · step {st.n}</div>
            <h3 className="mt-1 font-display text-2xl">{st.title}</h3>
            {[['What am I doing?', st.what], ['Why?', st.why], ['Resource', st.resource], ['If the opponent interrupts here', st.interrupted], ['Other line', st.alternative], ['Rule', st.rule]].map(([k, v], i) => <div key={k} className="rise mt-4" style={{ ['--i' as string]: i }}><div className="label">{k}</div><div className="mt-1 text-base leading-relaxed text-moon-100">{v}</div></div>)}
            <div className="mt-4 text-right"><button className="btn-primary" onClick={() => setExplain(false)}>Got it</button></div>
          </div>
        </div>
      )}
    </div>
  );
}
