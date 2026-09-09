import { CheckError } from './harness';
import { comboChecks } from './combo';
import { interactionChecks } from './interactions';

export interface Check { id: string; name: string; group: string; run: () => void; source?: string }
export const CHECKS: Check[] = [...comboChecks, ...interactionChecks];
export interface CheckResult { id: string; ok: boolean; error?: string; ms: number }
export function runCheck(c: Check): CheckResult {
  const t = performance.now();
  try { c.run(); return { id: c.id, ok: true, ms: performance.now() - t }; }
  catch (e) { return { id: c.id, ok: false, error: e instanceof CheckError ? e.message : (e as Error).stack ?? String(e), ms: performance.now() - t }; }
}
export function runAll(): CheckResult[] { return CHECKS.map(runCheck); }
