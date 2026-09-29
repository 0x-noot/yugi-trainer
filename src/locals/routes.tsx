/** Route registration for the Locals Simulator (#/locals) — imported by ./index.ts (App.tsx imports it eagerly). */
import { registerRoute } from '../ui/routes';
import { LocalsScreen } from './ui/LocalsScreen';

registerRoute({
  path: 'locals',
  title: 'Locals Simulator',
  render: (params) => <LocalsScreen params={params} />,
  nav: { label: 'Locals Simulator', desc: 'Friday night locals: 5 rounds of Swiss vs the meta, best-of-3 with side decking, top cut.', icon: 'trophy', art: 'number-41-bagooska-the-terribly-tired-tapir', section: 'play' },
  tab: 'labs',
});
