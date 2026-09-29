import { useMemo, useState } from 'react';
import type { DuelSession } from '../session';
import { reviewDuel, type LpPoint, type ReviewItem } from '../review';
import { narration } from '../narrate';
import { opponentInfo } from '../opponents';

const YOU = 'rgb(var(--arcane-400))';
const OPP = 'rgb(var(--rose-500))';

/** LP over the duel: two step lines (you / opponent), turn gridlines, hover crosshair + tooltip, table view. */
export function LpChart(props: { points: LpPoint[] }) {
  const pts = props.points;
  const [hover, setHover] = useState<number | null>(null);
  const W = 640, H = 200, L = 44, R = 70, T = 12, B = 26;
  const n = Math.max(pts.length - 1, 1);
  const maxLp = Math.max(8000, ...pts.map((p) => Math.max(p.you, p.opp)));
  const x = (i: number) => L + (i / n) * (W - L - R);
  const y = (v: number) => T + (1 - v / maxLp) * (H - T - B);
  const step = (key: 'you' | 'opp') => pts.map((p, i) => (i === 0 ? `M${x(0)},${y(p[key])}` : `H${x(i)}V${y(p[key])}`)).join('');
  const turns: { i: number; turn: number }[] = [];
  pts.forEach((p, i) => { if (!turns.length || turns[turns.length - 1].turn !== p.turn) turns.push({ i, turn: p.turn }); });
  const last = pts[pts.length - 1];
  const h = hover !== null ? pts[hover] : null;
  return (
    <figure className="m-0">
      <div className="mb-2 flex items-center gap-4 text-sm text-ink-300">
        <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 rounded-full" style={{ background: YOU }} />You</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 rounded-full" style={{ background: OPP }} />Opponent</span>
      </div>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Life Points over the duel: you end on ${last.you}, the opponent on ${last.opp}`}
          onMouseLeave={() => setHover(null)}
          onMouseMove={(e) => { const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect(); const px = ((e.clientX - r.left) / r.width) * W; const i = Math.round(((px - L) / (W - L - R)) * n); setHover(Math.max(0, Math.min(pts.length - 1, i))); }}>
          {[0, 4000, 8000].filter((v) => v <= maxLp).map((v) => (
            <g key={v}>
              <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="currentColor" className="text-ink-500" strokeOpacity={0.25} strokeWidth={1} />
              <text x={L - 6} y={y(v) + 4} textAnchor="end" className="fill-ink-400 text-[11px] tabular-nums">{v}</text>
            </g>
          ))}
          {turns.map((t) => (
            <g key={t.i}>
              <line x1={x(t.i)} x2={x(t.i)} y1={T} y2={H - B} stroke="currentColor" className="text-ink-500" strokeOpacity={0.15} />
              {turns.length <= 24 && <text x={x(t.i) + 3} y={H - 8} className="fill-ink-400 text-[10px]">T{t.turn}</text>}
            </g>
          ))}
          <path d={step('opp')} fill="none" stroke={OPP} strokeWidth={2} strokeLinejoin="round" />
          <path d={step('you')} fill="none" stroke={YOU} strokeWidth={2} strokeLinejoin="round" />
          <text x={W - R + 6} y={y(last.you) + 4} className="fill-ink-200 text-[11px] tabular-nums">You {last.you}</text>
          <text x={W - R + 6} y={y(last.opp) + (Math.abs(y(last.opp) - y(last.you)) < 12 ? 16 : 4)} className="fill-ink-200 text-[11px] tabular-nums">Opp {last.opp}</text>
          {h && hover !== null && (
            <g>
              <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} stroke="currentColor" className="text-ink-300" strokeOpacity={0.6} />
              <circle cx={x(hover)} cy={y(h.you)} r={4} fill={YOU} stroke="rgb(var(--base-800))" strokeWidth={2} />
              <circle cx={x(hover)} cy={y(h.opp)} r={4} fill={OPP} stroke="rgb(var(--base-800))" strokeWidth={2} />
            </g>
          )}
        </svg>
        {h && hover !== null && (
          <div className="pointer-events-none absolute top-0 rounded-lg bg-base-800/95 px-2.5 py-1.5 text-xs text-ink-100 shadow-lg hairline" style={{ left: `${Math.min(70, (x(hover) / W) * 100)}%` }}>
            <div className="font-semibold">Turn {h.turn}</div>
            <div className="tabular-nums">You {h.you} · Opp {h.opp}</div>
            <div className="max-w-[14rem] truncate text-ink-400">{h.reason}</div>
          </div>
        )}
      </div>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-ink-400">Table view</summary>
        <table className="mt-2 w-full text-left text-xs tabular-nums">
          <thead className="text-ink-400"><tr><th className="py-1">Turn</th><th>You</th><th>Opponent</th><th>Why</th></tr></thead>
          <tbody>{pts.map((p) => <tr key={p.i} className="border-t border-white/5"><td className="py-1">{p.turn}</td><td>{p.you}</td><td>{p.opp}</td><td className="text-ink-300">{p.reason}</td></tr>)}</tbody>
        </table>
      </details>
    </figure>
  );
}

function Items(props: { title: string; items: ReviewItem[]; empty: string; tone: 'bad' | 'warn' | 'good' }) {
  const ring = props.tone === 'bad' ? 'ring-rose-400/40 bg-rose-500/[0.07]' : props.tone === 'warn' ? 'ring-amber-400/40 bg-amber-500/[0.07]' : 'ring-emerald-400/40 bg-emerald-500/[0.07]';
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between"><div className="label">{props.title}</div><span className="chip-sm chip">{props.items.length}</span></div>
      {props.items.length === 0 ? <div className="text-sm text-ink-400">{props.empty}</div> : (
        <ul className="space-y-1.5">{props.items.map((it, i) => <li key={i} className={`rounded-xl px-3 py-2 text-sm ring-1 ${ring}`}><div className="font-semibold text-ink-100">T{it.turn} · {it.title}</div><div className="text-ink-300">{it.body}</div></li>)}</ul>
      )}
    </div>
  );
}

/** Post-game review: result, missed interrupts, questionable plays, good plays, rules gotchas, LP timeline, replay log. */
export function ReviewPanel(props: { sess: DuelSession; actions?: React.ReactNode }) {
  const rv = useMemo(() => reviewDuel(props.sess), [props.sess]);
  const log = useMemo(() => narration(props.sess.state), [props.sess]);
  const [showLog, setShowLog] = useState(false);
  const opp = opponentInfo(props.sess.config.opponent);
  const won = rv.result?.winner === 0, lost = rv.result?.winner === 1;
  return (
    <div className="space-y-4">
      <section className="panel-strong p-5 rise">
        <div className="eyebrow">Post-game review · vs {opp.name}{opp.fidelity === 'lite' ? ' (Lite)' : ''}</div>
        <h2 className={`mt-1 font-display text-3xl ${won ? 'text-emerald-200' : lost ? 'text-rose-200' : 'text-ink-100'}`}>{won ? 'Victory' : lost ? 'Defeat' : 'Draw'}</h2>
        <p className="mt-1 text-ink-300">{rv.result?.reason ?? 'unfinished'} · {rv.turns} turns · you went {rv.first === 0 ? 'first' : 'second'}</p>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[['Missed interrupts', rv.missed.length], ['Questionable plays', rv.wasted.length], ['Good plays', rv.good.length], ['Their activations', rv.stats.theirActivations]].map(([k, v]) => (
            <div key={k as string} className="rounded-xl bg-white/[0.04] p-3 hairline"><div className="text-xs text-ink-400">{k}</div><div className="font-num text-2xl text-ink-100">{v}</div></div>
          ))}
        </div>
        {props.actions && <div className="mt-4 flex flex-wrap gap-2">{props.actions}</div>}
      </section>
      <section className="panel p-4"><div className="label mb-2">Life Points</div><LpChart points={rv.lp} /></section>
      <section className="panel grid gap-4 p-4 md:grid-cols-2">
        <Items title="Missed interrupts" items={rv.missed} tone="bad" empty="None: when their boss landed, attacked or searched, you answered it (or you had nothing)." />
        <Items title="Questionable plays" items={rv.wasted} tone="warn" empty="None: your Traps, removal and hand traps hit the cards that mattered." />
        <Items title="Good plays" items={rv.good} tone="good" empty="No interrupt or removal used this game." />
        <Items title="Rules that came up" items={rv.rules} tone="warn" empty="No rules gotcha this game (Pendulum to the Extra Deck, Lode's restriction, the Bagooska lock)." />
      </section>
      <section className="panel p-4">
        <button className="btn-ghost btn-sm" onClick={() => setShowLog(!showLog)}>{showLog ? 'Hide' : 'Show'} the replay log ({log.length} lines)</button>
        {showLog && <ol className="mt-3 max-h-96 space-y-0.5 overflow-y-auto text-sm leading-snug text-ink-300">{log.map((l, i) => <li key={i} className={l.startsWith('—') ? 'pt-1 font-semibold text-arcane-200' : l.startsWith('⊘') ? 'text-rose-200' : ''}>{l}</li>)}</ol>}
      </section>
    </div>
  );
}
