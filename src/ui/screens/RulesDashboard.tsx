import { useState } from 'react';
import { CHECKS, runCheck, type CheckResult } from '../../engine/checks';
export default function RulesDashboard() {
  const [results, setResults] = useState<Record<string, CheckResult>>({});
  const [running, setRunning] = useState(false);
  const run = async () => { setRunning(true); const out: Record<string, CheckResult> = {}; for (const c of CHECKS) { out[c.id] = runCheck(c); setResults({ ...out }); await new Promise((r) => setTimeout(r, 0)); } setRunning(false); };
  const groups = [...new Set(CHECKS.map((c) => c.group))];
  const passed = Object.values(results).filter((r) => r.ok).length;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><h1 className="font-display text-2xl">Rules Test Dashboard</h1><p className="text-sm text-moon-300">The same deterministic regression scenarios that run in Vitest, executed in your browser against the live engine.</p></div>
        <div className="flex items-center gap-2"><span className="chip">{passed}/{CHECKS.length} passed</span><button className="btn-primary" onClick={run} disabled={running}>{running ? 'Running…' : 'Run all checks'}</button></div>
      </div>
      {groups.map((g) => (
        <div key={g} className="panel p-3">
          <div className="mb-2 font-display text-sm uppercase tracking-widest text-luna-300">{g}</div>
          {CHECKS.filter((c) => c.group === g).map((c) => { const r = results[c.id]; return (
            <div key={c.id} className="border-t border-white/5 py-2 text-sm first:border-t-0">
              <div className="flex items-start gap-2"><span className={`mt-0.5 w-5 text-center ${!r ? 'text-moon-500' : r.ok ? 'text-emerald-300' : 'text-rose-300'}`}>{!r ? '○' : r.ok ? '✓' : '✗'}</span><div className="flex-1"><div>{c.name}{c.source && <span className="ml-2 chip">{c.source}</span>}</div>{r && !r.ok && <pre className="mt-1 whitespace-pre-wrap rounded bg-rose-500/10 p-2 text-xs text-rose-200">{r.error}</pre>}</div>{r && <span className="text-xs text-moon-500">{r.ms.toFixed(0)} ms</span>}</div>
            </div>); })}
        </div>
      ))}
    </div>
  );
}
