/**
 * Route registration for Duel Mode (#/duel) — imported by ./index.ts, which App.tsx imports eagerly (so the Checkride
 * Bo3 hook is registered before the Checkride screen renders).
 */
import { registerRoute } from '../ui/routes';
import { DuelScreen } from './ui/DuelScreen';

registerRoute({
  path: 'duel',
  title: 'Duel Mode',
  // Remount per mode / preselected opponent so a free duel, a Bo3 and the Checkride never share screen state.
  render: (params) => <DuelScreen key={`${params.mode ?? 'free'}:${params.opp ?? ''}`} params={params} />,
  nav: { label: 'Duel Mode', desc: 'Full duels vs the eight meta decks: coach hints, undo in practice, post-game review, Bo3 with siding.', icon: 'swords', art: 'divine-serpent-apophis', section: 'play' },
  tab: 'labs',
});
