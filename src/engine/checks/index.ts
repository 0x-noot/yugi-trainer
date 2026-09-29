import { CheckError } from './harness';
import { primiteChecks } from './primite';
import { rulingChecks } from './rulings';
import { engineChecks } from './engine';
import { genericChecks } from './generic';
import { requestChecks } from './requests';

export interface Check { id: string; name: string; group: string; run: () => void; source?: string }

/** Stage 2 opponent checks: src/engine/checks/opp/<deck>*.ts exporting `checks: Check[]` (picked up automatically). */
const oppModules = import.meta.glob<{ checks?: Check[] }>('./opp/*.ts', { eager: true });
const oppChecks: Check[] = Object.values(oppModules).flatMap((m) => m.checks ?? []);

export const CHECKS: Check[] = [...rulingChecks, ...primiteChecks, ...engineChecks, ...genericChecks, ...requestChecks, ...oppChecks];
export interface CheckResult { id: string; ok: boolean; error?: string; ms: number }
export function runCheck(c: Check): CheckResult {
  const t = performance.now();
  try { c.run(); return { id: c.id, ok: true, ms: performance.now() - t }; }
  catch (e) { return { id: c.id, ok: false, error: e instanceof CheckError ? e.message : (e as Error).stack ?? String(e), ms: performance.now() - t }; }
}
export function runAll(): CheckResult[] { return CHECKS.map(runCheck); }
