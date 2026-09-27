/**
 * Dev-only preview of Duel Mode and the Locals Simulator before the orchestrator wires their routes in App.tsx.
 * Open http://localhost:5173/src/duel/dev/preview.html#/duel (or #/locals) with `yarn dev`. Not part of the build.
 */
import React from 'react';
import ReactDOM from 'react-dom/client';
import '../../ui/index.css';
import '../../engine';
import { useRoute } from '../../ui/router';
import { useHydrated } from '../../ui/store';
import { DuelScreen } from '..';
import { LocalsScreen } from '../../locals';

function Preview() {
  const route = useRoute();
  const hydrated = useHydrated();
  if (!hydrated) return null;
  return (
    <div className="min-h-full">
      <header className="flex gap-3 px-4 py-3 text-sm"><a className="text-lapis-200" href="#/duel">Duel</a><a className="text-lapis-200" href="#/duel?mode=bo3">Bo3</a><a className="text-lapis-200" href="#/duel?mode=checkride">Checkride</a><a className="text-lapis-200" href="#/locals">Locals</a></header>
      <main className="mx-auto max-w-7xl px-3 py-4 pb-24 sm:px-6">{route.path === 'locals' ? <LocalsScreen params={route.params} /> : <DuelScreen key={route.params.mode ?? 'free'} params={route.params} />}</main>
    </div>
  );
}
ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><Preview /></React.StrictMode>);
