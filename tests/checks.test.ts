import { describe, it } from 'vitest';
import { CHECKS } from '../src/engine/checks';
const groups = [...new Set(CHECKS.map((c) => c.group))];
for (const g of groups) describe(g, () => { for (const c of CHECKS.filter((x) => x.group === g)) it(c.name, () => c.run()); });
