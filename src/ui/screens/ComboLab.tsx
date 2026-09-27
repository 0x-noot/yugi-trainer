import { CardArt, CardTile } from '../components/CardTile';
import { navigate } from '../router';

/**
 * PLACEHOLDER (Stage 1). The V2 Combo Lab replayed the previous deck's combo and was removed with it.
 * The Core Lines Lab for Primite Odion (guided deterministic lines with fading assistance, docs/ODION_PLAN.md §4.3)
 * is built by Stage 2 (content in src/tutorials) and Stage 3 (screen).
 */
export default function ComboLab(props: { level: number }) {
  void props;
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <section className="panel-strong relative overflow-hidden rise">
        <CardArt cardId="treasures-of-the-kings" className="absolute inset-y-0 right-0 h-full w-1/2" opacity={0.45} fade />
        <div className="absolute inset-0 bg-gradient-to-r from-night-900 via-night-900/85 to-transparent" />
        <div className="relative p-6">
          <div className="eyebrow">Core Lines Lab</div>
          <h1 className="mt-1 font-display text-3xl">Being rebuilt for Primite Odion</h1>
          <p className="mt-2 max-w-lg text-base text-moon-200">The guided lines (going first: Treasures of the Kings → Apophis → The Man with the Mark; going second: hand traps and Drillbeam) arrive in the next update. The rules engine and every Odion card already work in the Sandbox.</p>
          <div className="mt-3 flex flex-wrap gap-2"><button className="btn-primary" onClick={() => navigate('sandbox')}>Open the Sandbox</button><button className="btn-ghost" onClick={() => navigate('library')}>Card Library</button></div>
        </div>
      </section>
      <div className="flex flex-wrap gap-3">{['treasures-of-the-kings', 'apophis-the-serpent', 'the-man-with-the-mark', 'verdict-of-anubis'].map((id) => <CardTile key={id} cardId={id} size="md" static />)}</div>
    </div>
  );
}
