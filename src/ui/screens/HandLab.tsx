import { useMemo, useState } from 'react';
import { useStore } from '../store';
import { expandDeck } from '../../cards/decks';
import { createGame } from '../../engine/state';
import { useGame } from '../useGame';
import { GameTable, type CoachMessage } from '../components/GameTable';
import { CardTile } from '../components/CardTile';
import { getCard } from '../../cards';
import { rolesFor } from '../../cards/content';
import { seedFromString } from '../../engine/rng';
import { navigate } from '../router';
import { fieldMonsters } from '../../engine/state';

type Role = 'starter' | 'extender' | 'interaction' | 'resource' | 'brick';
const ROLE_OF = (id: string): Role => { const r = rolesFor(id); if (r.includes('starter')) return 'starter'; if (r.includes('extender') || r.includes('fusion-enabler')) return 'extender'; if (r.includes('interaction') || r.includes('non-engine')) return 'interaction'; if (r.includes('wants-gy') || r.includes('pendulum-utility') || r.includes('recursion') || r.includes('searcher')) return 'resource'; return 'brick'; };
/** Reference lines for Primite Odion (player guide, deliverables/odion/LEARN_THIS_FIRST.md §2). Stage 2 extends this. */
const LINES: { when: (ids: string[]) => boolean; text: string }[] = [
  { when: (h) => h.includes('treasures-of-the-kings') || h.includes('terraforming'), text: 'Treasures line: activate Treasures of the Kings (Terraforming fetches it) → Set Apophis the Serpent from the Deck → Set a card from your hand (2 Set cards) → Treasures searches The Man with the Mark → Normal Summon it → take Verdict of Anubis → Set your Traps and pass.' },
  { when: (h) => h.includes('the-man-with-the-mark'), text: 'The Man with the Mark line: Normal Summon it → take Treasures of the Kings → activate it → Set an Apophis Trap → Set the rest and pass. Temple + The Man with the Mark make your Apophis monsters indestructible.' },
  { when: (h) => h.includes('primite-dragon-ether-beryl'), text: 'Primite line: Normal Summon Primite Dragon Ether Beryl → Set Primite Lordly Lode (or Drillbeam for next turn) → Lordly Lode searches another Primite card and Special Summons Angel Trumpeter.' },
  { when: (h) => h.includes('primite-lordly-lode'), text: 'Lordly Lode line: activate it → add Primite Dragon Ether Beryl → Normal Summon it → Set a Primite card; declare Angel Trumpeter with Lordly Lode last (it stops your Special Summoned monsters\' effects this turn).' },
];

export default function HandLab(props: { seed?: string }) {
  const deck = useStore((s) => s.deck);
  const bump = useStore((s) => s.bumpStat);
  const update = useStore((s) => s.update);
  const [seed, setSeed] = useState(props.seed ?? String(Date.now() % 100000));
  const build = () => createGame({ seed: seedFromString(seed), decks: [{ main: expandDeck(deck.main), extra: expandDeck(deck.extra) }, { main: [], extra: [] }], draw: 5, first: 0 });
  const game = useGame(build);
  const [phase, setPhase] = useState<'classify' | 'play' | 'review'>('classify');
  const [answers, setAnswers] = useState<Record<string, Role>>({});
  const [checked, setChecked] = useState(false);
  const [reveal, setReveal] = useState(false);
  const hand = game.state.players[0].hand;
  const ids = hand.map((u) => game.state.cards[u].cardId);
  const truth = useMemo(() => Object.fromEntries(hand.map((u) => [u, ROLE_OF(game.state.cards[u].cardId)])), [hand, game.state.cards]);
  const hasStarter = ids.some((i) => ROLE_OF(i) === 'starter');
  const lines = LINES.filter((l) => l.when(ids));
  const newHand = () => { const s2 = String(Math.floor(Math.random() * 1e6)); setSeed(s2); game.reset(createGame({ seed: seedFromString(s2), decks: [{ main: expandDeck(deck.main), extra: expandDeck(deck.extra) }, { main: [], extra: [] }], draw: 5, first: 0 })); setPhase('classify'); setAnswers({}); setChecked(false); setReveal(false); navigate('hands', { seed: s2 }); };
  const check = () => { setChecked(true); const correct = hand.filter((u) => answers[u] === truth[u]).length; update((p) => { p.stats.handsPracticed++; p.stats.startsTotal += hand.length; p.stats.startsCorrect += correct; for (const u of hand) if (answers[u] !== truth[u]) p.stats.cardMisplays[game.state.cards[u].cardId] = (p.stats.cardMisplays[game.state.cards[u].cardId] ?? 0) + 1; }); };
  const coach: CoachMessage[] = [];
  if (game.state.lastError) coach.push({ category: 'LEGALITY', title: 'Not allowed', body: game.state.lastError });
  if (phase === 'play') coach.push({ category: 'OBJECTIVE', title: 'Find the line', body: hasStarter ? 'Play the hand out: Treasures of the Kings (Temple) on the field, Traps Set, The Man with the Mark if you can. Press "Evaluate" when done.' : 'This hand has no clean starter. Set your interaction and pass — Odion wins on the opponent\'s turn.' });
  if (phase === 'review') { const setCards = game.state.players[0].stz.filter((u) => u && !game.state.cards[u].faceUp).length; const temple = !!game.state.players[0].field; coach.push({ category: temple ? 'FOLLOW-UP' : 'STRATEGY', title: `Board: ${temple ? 'Temple of the Kings, ' : ''}${setCards} Set card(s)${fieldMonsters(game.state, 0).length ? `, ${fieldMonsters(game.state, 0).map((m) => getCard(m.cardId).name).join(', ')}` : ''}`, body: temple && setCards >= 3 ? 'A full Odion board: Temple up and 3+ Set cards (Verdict of Anubis is live).' : hasStarter ? 'A starter was in the hand. Compare with the reference line.' : 'No starter: Set everything and pass is fine.' }); }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><div className="eyebrow">Opening Hand Lab</div><h1 className="font-display text-2xl">Random hand → find the line</h1></div><div className="flex gap-2 text-xs"><span className="chip">seed {seed}</span><button className="btn-ghost !py-1" onClick={newHand}>New hand</button></div></div>
      {phase === 'classify' && (
        <div className="panel p-4">
          <div className="font-display text-xl">Classify your hand</div>
          <div className="text-base text-moon-200">Which cards are starters, extenders, interaction, engine resources, or bricks?</div>
          <div className="mt-3 grid gap-3 sm:grid-cols-5">{hand.map((u) => { const id = game.state.cards[u].cardId; return (
            <div key={u} className="flex flex-col items-center gap-2"><CardTile cardId={id} size="lg" static /><select className={`w-full rounded-lg bg-night-700 px-2 py-2 text-sm ${checked ? (answers[u] === truth[u] ? 'ring-1 ring-emerald-400' : 'ring-1 ring-rose-400') : ''}`} value={answers[u] ?? ''} onChange={(e) => setAnswers({ ...answers, [u]: e.target.value as Role })} disabled={checked}><option value="">—</option><option value="starter">Starter</option><option value="extender">Extender</option><option value="interaction">Interaction</option><option value="resource">Resource</option><option value="brick">Brick</option></select>{checked && answers[u] !== truth[u] && <div className="text-[10px] text-rose-300">→ {truth[u]}</div>}</div>); })}</div>
          <div className="mt-3 flex flex-wrap gap-2">{!checked ? <button className="btn-primary" disabled={hand.some((u) => !answers[u])} onClick={check}>Check</button> : <><span className="text-sm text-moon-200">{hand.filter((u) => answers[u] === truth[u]).length}/{hand.length} correct. {hasStarter ? 'There is a line.' : 'No clean starter.'}</span><button className="btn-primary" onClick={() => setPhase('play')}>Play the hand →</button></>}</div>
        </div>
      )}
      {phase !== 'classify' && (
        <>
          <div className="flex flex-wrap gap-2 text-xs">{phase === 'play' && <button className="btn-primary !py-1" onClick={() => { setPhase('review'); bump('combosAttempted'); if (game.state.players[0].field) bump('combosDone'); }}>Evaluate my board</button>}<button className="btn-ghost !py-1" onClick={() => setReveal(!reveal)}>{reveal ? 'Hide' : 'Reveal'} best line</button><button className="btn-ghost !py-1" onClick={() => { game.reset(build()); setPhase('play'); }}>Replay same hand</button></div>
          {reveal && <div className="panel p-3 text-sm"><div className="mb-1 text-[10px] font-bold uppercase tracking-widest text-luna-300">Line library</div>{lines.length ? lines.map((l, i) => <p key={i} className="mb-1 text-moon-100">{l.text}</p>) : <p className="text-moon-300">No known line for this hand. Reasonable: Set your Traps (Dominus, Solemn Warning, Imperm) and pass.</p>}<p className="mt-1 text-xs text-moon-400">Lines are references, not the only correct answers.</p></div>}
          <GameTable state={game.state} onMove={(c) => game.move(c)} onAnswer={game.answer} onCancelPrompt={game.cancel} coach={coach} onUndo={game.undo} canUndo={game.canUndo} showAllMoves />
        </>
      )}
    </div>
  );
}
