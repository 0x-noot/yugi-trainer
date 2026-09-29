import { useState } from 'react';
import { CHECKS, runCheck, type CheckResult } from '../../engine/checks';
import { Icon } from '../components/Icon';
import { PageHeader, Spinner, Track } from '../components/ui';

export default function RulesDashboard() {
  const [results, setResults] = useState<Record<string, CheckResult>>({});
  const [running, setRunning] = useState(false);
  const run = async () => { setRunning(true); const out: Record<string, CheckResult> = {}; for (const c of CHECKS) { out[c.id] = runCheck(c); setResults({ ...out }); await new Promise((r) => setTimeout(r, 0)); } setRunning(false); };
  const groups = [...new Set(CHECKS.map((c) => c.group))];
  const passed = Object.values(results).filter((r) => r.ok).length;
  const failed = Object.values(results).filter((r) => !r.ok).length;
  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Developer" title="Rules Test Dashboard" subtitle="The same deterministic regression scenarios that run in Vitest, executed in your browser against the live engine."
        actions={<><span className={`chip tabular-nums ${failed ? '!text-rose-200' : passed ? '!text-emerald-200' : ''}`}>{passed}/{CHECKS.length} passed</span><button className="btn-primary" onClick={run} disabled={running}>{running ? <><Spinner size={16} />Running…</> : <><Icon name="play" size={14} />Run all checks</>}</button></>} />
      {Object.keys(results).length > 0 && <Track value={Object.keys(results).length / CHECKS.length} tone={failed ? 'arcane' : 'good'} label="Checks run" />}
      {groups.map((g) => (
        <section key={g} className="panel p-2 sm:p-3" aria-label={g}>
          <h2 className="px-2 pb-1 pt-1 text-[0.6875rem] font-bold uppercase tracking-[0.16em] text-crystal-400">{g}</h2>
          <ul className="divide-y divide-white/[0.06]">
            {CHECKS.filter((c) => c.group === g).map((c) => { const r = results[c.id]; return (
              <li key={c.id} className="flex items-start gap-2.5 px-2 py-2.5 text-sm">
                <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${!r ? 'text-ink-500' : r.ok ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'}`}>{!r ? <span className="h-1.5 w-1.5 rounded-full bg-current" /> : <Icon name={r.ok ? 'check' : 'x'} size={13} strokeWidth={2.6} />}</span>
                <div className="min-w-0 flex-1"><div className="text-ink-100">{c.name}{c.source && <span className="chip chip-sm ml-2">{c.source}</span>}</div>{r && !r.ok && <pre className="mt-1.5 whitespace-pre-wrap rounded-lg bg-rose-500/10 p-2 text-xs text-rose-200">{r.error}</pre>}</div>
                {r && <span className="shrink-0 text-xs tabular-nums text-ink-500">{r.ms.toFixed(0)} ms</span>}
              </li>); })}
          </ul>
        </section>
      ))}
    </div>
  );
}
