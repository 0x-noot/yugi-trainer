# Card Implementation Plan

Three layers, deliberately separated:

1. **Card data** — `src/cards/data/*.ts`: official text, stats, `konamiId`, set codes, `sources`. Zod-validated.
2. **Executable effect logic** — `src/engine/effects/*.ts`: one module per card family, registered by `cardId`. Each `EffectDef` declares kind (ignition / trigger / quick / continuous / spell), location, OPT policy, tags (for Ash/Droll detection), and `canActivate`, `activate` (costs/targets), `resolve`.
3. **Tutorial content** — `src/cards/content/*.ts`: ROLE, WHAT IT WANTS, WHAT IT ENABLES, COMMON MISTAKE, IF INTERRUPTED, COMBINES WITH, beginner explanation.

`engineSupport: 'full' | 'partial' | 'data-only'` is computed from the registry and displayed in the library.

## Implementation order & status

| Tier | Cards | Status |
|---|---|---|
| T0 core | Gold Leo, Kaleido Chick, Black Sheep, Yellow Marten, Silver Hound, Emerald Bird, Tiger, Wolf, Masquerade, Luna Light Perfume, Polymerization | full |
| T1 payoffs | Perfume Dancer, Leo Dancer, Liger Dancer, Sabre Dancer, Cat Dancer, Panther Dancer, Tiger King, Fire Formation - Tenki, Cross-Sheep | full |
| T2 resilience | Scarlet Tiger, Lunalight Fusion, Heavy Polymerization, S:P Little Knight, Foolish Burial, Foolish Burial Goods, Fraktall | full |
| T3 interaction | Ash Blossom, Effect Veiler, Infinite Impermanence, Droll & Lock Bird, Nibiru, Mulcharmy Fuwalos/Purulia/Meowls, Called by the Grave, Crossout Designator, Ghost Ogre | full (opponent-side scripted) |
| T4 non-engine | Triple Tactics Talent, Triple Tactics Thrust, Pot of Prosperity, Time Thief Redoer, Salamangreat Almiraj, Serenade Dance | partial |
| T5 data-only | Outer Entity Nyarla (effects), The Black Goat Laughs, Number 41 Bagooska (summon only + Defense-Position lock), Number 60 Dugares (summon + effects), Pot of Sloth, Double Dragon Lords, Crimson Fox, Blue Cat, White Rabbit, Purple Butterfly, Reincarnation Dance | data-only / summon-only |

## Effect authoring checklist
- [ ] Copy official text (S1) into data; keep `konamiId`.
- [ ] Identify condition (`:`), activation (`;`) and resolution parts; costs go in `activate`.
- [ ] Choose OPT policy: `hard(name, effectIndex)` / `soft` / `none`.
- [ ] Tag: `search`, `ssFromDeck`, `sendFromDeckToGY` (Ash triggers), `addFromDeck` (Droll), `specialSummon`, `fusionSummon`, `negate`, `destroy`.
- [ ] Write at least one regression check in `src/engine/checks/` proving start → sequence → end state, plus negative cases (OPT, illegal activation).
- [ ] Add tutorial content.
