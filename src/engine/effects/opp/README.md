# Opponent deck modules (Stage 2)

One folder per meta deck: `src/engine/effects/opp/<deck>/index.ts` (e.g. `m1-ladr/index.ts`). Any `index.ts` in a
direct sub-folder is imported automatically by `src/engine/effects/index.ts` (Vite `import.meta.glob`), so you never edit
a shared file. See `docs/STAGE1_HANDOFF.md` for the card-effect API.
