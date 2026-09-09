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
const LINES: { when: (ids: string[]) => boolean; text: string }[] = [
  { when: (h) => h.includes('lunalight-gold-leo'), text: 'Gold Leo line: NS Gold Leo → search Yellow Marten, discard it → Masquerade → send Silver Hound → Kaleido Chick → Chick sends Tiger (cost) → Gold Leo returns Tiger → Marten bounces Chick → Tiger King (Marten + Gold Leo) → Tenki → Black Sheep → Polymerization → … two Liger Dancers (see Combo Lab).' },
  { when: (h) => h.includes('lunalight-masquerade'), text: 'Masquerade line: activate → send Silver Hound → Kaleido Chick from Deck → Chick sends Tiger/Leo Dancer (cost) → with a second Lunalight in hand + Polymerization (Black Sheep) → Perfume Dancer → Perfume → rebuild.' },
  { when: (h) => h.includes('fire-formation-tenki'), text: 'Tenki line: search Gold Leo (if no Normal Summon used) or Black Sheep; then the Gold Leo line.' },
  { when: (h) => h.includes('tri-brigade-fraktall'), text: 'Fraktall line: send Fraktall → Silver Hound to GY → Kaleido Chick from Deck without using your Normal Summon; keep the Normal Summon for Gold Leo/Chick #2.' },
  { when: (h) => h.includes('foolish-burial-goods'), text: 'FBG line: send Luna Light Perfume → banish + discard a dead card → search Gold Leo → Gold Leo line.' },
  { when: (h) => h.includes('foolish-burial'), text: 'Foolish Burial line: send Silver Hound → Kaleido Chick; or send Yellow Marten → Masquerade.' },
  { when: (h) => h.filter((x) => getCard(x).archetype === 'Lunalight' && getCard(x).cardType === 'monster').length >= 2 && h.includes('polymerization'), text: 'Two Lunalight bodies + Polymerization: Normal Summon one, fuse into Perfume Dancer (materials sent by effect trigger Hound/Chick/Black Sheep), search Perfume, keep going.' },
  { when: (h) => h.includes('lunalight-kaleido-chick'), text: 'Chick line: Normal Summon Chick, send Tiger/Wolf (cost) to set up the GY; weak alone — look for Polymerization access.' },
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
  const hasStarter = ids.some((i) => ROLE_OF(i) === 'starter') || (ids.filter((i) => getCard(i).archetype === 'Lunalight' && getCard(i).cardType === 'monster').length >= 2 && ids.includes('polymerization'));
  const lines = LINES.filter((l) => l.when(ids));
  const newHand = () => { const s2 = String(Math.floor(Math.random() * 1e6)); setSeed(s2); game.reset(createGame({ seed: seedFromString(s2), decks: [{ main: expandDeck(deck.main), extra: expandDeck(deck.extra) }, { main: [], extra: [] }], draw: 5, first: 0 })); setPhase('classify'); setAnswers({}); setChecked(false); setReveal(false); navigate('hands', { seed: s2 }); };
  const check = () => { setChecked(true); const correct = hand.filter((u) => answers[u] === truth[u]).length; update((p) => { p.stats.handsPracticed++; p.stats.startsTotal += hand.length; p.stats.startsCorrect += correct; for (const u of hand) if (answers[u] !== truth[u]) p.stats.cardMisplays[game.state.cards[u].cardId] = (p.stats.cardMisplays[game.state.cards[u].cardId] ?? 0) + 1; }); };
  const coach: CoachMessage[] = [];
  if (game.state.lastError) coach.push({ category: 'LEGALITY', title: 'Not allowed', body: game.state.lastError });
  if (phase === 'play') coach.push({ category: 'OBJECTIVE', title: 'Find the line', body: hasStarter ? 'Play the hand out. Aim for at least Perfume Dancer; two Liger Dancers is the dream. Press "Evaluate" when done.' : 'This hand has no clean starter. Decide: is there any play, or do you Set interaction and pass?' });
  if (phase === 'review') { const names = fieldMonsters(game.state, 0).map((m) => getCard(m.cardId).name); const ligers = names.filter((n) => n === 'Lunalight Liger Dancer').length; coach.push({ category: ligers >= 1 ? 'FOLLOW-UP' : 'STRATEGY', title: `Board: ${names.join(', ') || 'nothing'}`, body: ligers >= 2 ? 'Full combo. Excellent.' : ligers === 1 ? 'One Liger Dancer — solid. Was a second one available through Wolf?' : hasStarter ? 'A starter was in the hand. Compare with the best line.' : 'Dead-ish hand; preserving interaction was reasonable.' }); }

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
          <div className="flex flex-wrap gap-2 text-xs">{phase === 'play' && <button className="btn-primary !py-1" onClick={() => { setPhase('review'); bump('combosAttempted'); if (fieldMonsters(game.state, 0).some((m) => m.cardId === 'lunalight-liger-dancer')) bump('combosDone'); }}>Evaluate my board</button>}<button className="btn-ghost !py-1" onClick={() => setReveal(!reveal)}>{reveal ? 'Hide' : 'Reveal'} best line</button><button className="btn-ghost !py-1" onClick={() => { game.reset(build()); setPhase('play'); }}>Replay same hand</button></div>
          {reveal && <div className="panel p-3 text-sm"><div className="mb-1 text-[10px] font-bold uppercase tracking-widest text-luna-300">Line library</div>{lines.length ? lines.map((l, i) => <p key={i} className="mb-1 text-moon-100">{l.text}</p>) : <p className="text-moon-300">No known line for this hand. Reasonable: Normal Summon your best Lunalight body, Set interaction, pass.</p>}<p className="mt-1 text-xs text-moon-400">Lines are references, not the only correct answers.</p></div>}
          <GameTable state={game.state} onMove={(c) => game.move(c)} onAnswer={game.answer} onCancelPrompt={game.cancel} coach={coach} onUndo={game.undo} canUndo={game.canUndo} showAllMoves />
        </>
      )}
    </div>
  );
}
