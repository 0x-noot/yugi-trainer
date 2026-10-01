import { defineConfig } from 'vitest/config';
export default defineConfig({
  // The Kewl Tune planner has an intentional wall-clock guard. Running it beside
  // the fuzz suite creates machine-load flakes, so keep the deterministic engine
  // suite serial; Playwright still uses two workers for UI coverage.
  test: { environment: 'node', include: ['src/**/*.test.ts', 'tests/**/*.test.ts'], minWorkers: 1, maxWorkers: 1 },
});
