# Sources of Truth

Every authoritative source consulted while building Duel Flight School. Card behavior in the
engine is implemented **only** from the official texts recorded here. Nothing is inferred from
memory. Where a ruling could not be confirmed from an official source it is flagged in
`RULES_SCOPE.md` as **unsupported / needs verification**.

Research date: **2026-09-09**.

## 1. Official Konami sources (primary)

| # | Source | URL | Used for |
|---|--------|-----|----------|
| S1 | Yu-Gi-Oh! TCG Card Database (Neuron) — per-card pages | `https://www.db.yugioh-card.com/yugiohdb/card_search.action?ope=2&cid=<konami_id>&request_locale=en` | **Official card text** for every card in the engine. Each card in `src/cards/data/` stores its `konamiId` and the text was pulled from this page on the research date. |
| S2 | Forbidden & Limited List, effective May 18, 2026 | https://www.yugioh-card.com/en/limited/list_2026-05-18/ and https://www.db.yugioh-card.com/yugiohdb/forbidden_limited.action?request_locale=en | Deck legality. Copied statuses: Foolish Burial (Limited), Called by the Grave (Limited), Crossout Designator (Limited), Triple Tactics Talent (Limited), Pot of Prosperity (Limited), Droll & Lock Bird (Semi-Limited), Harpie's Feather Duster (Limited), Instant Fusion (Limited), Solemn Judgment (Limited), Skill Drain (Limited), Predaplant Verte Anaconda (Forbidden), Maxx "C" (Forbidden). No "Lunalight" card is restricted. Polymerization, Fire Formation - Tenki, Ash Blossom, Infinite Impermanence, Nibiru, Mulcharmy Fuwalos/Purulia/Meowls, S:P Little Knight, Number 41 Bagooska, Number 60 Dugares, Heavy Polymerization, Foolish Burial Goods, Lunalight Fusion: unrestricted. |
| S3 | Legendary ARC-V Decks product page | https://www.yugioh-card.com/en/products/lavd/ (redirects to `/en/products/others/legendary-arc-v-decks`) | Release Aug 5 (OTS) / Aug 7, 2026 (general, tournament-legal). Each of the 3 decks = 40-card Main Deck + 15-card Extra Deck, 6 Ultra Rares + 1 Secret Rare per deck + 1 bonus Secret Rare. Used to validate the reconstructed decklist (see S6). |
| S4 | Official 2026 Lunalight strategy guide (EU) | https://www.yugioh-card.com/eu/legendary-arc-v-decks-2026-lunalight-guide/ | The **29-step Gold Leo one-card combo** (Stage 4), going-second notes (Lunalight Fusion, Heavy Polymerization), Scarlet Tiger explanation, upgrade suggestions (Number 41: Bagooska, Pot of Sloth). The combo is stored verbatim-in-structure in `src/tutorials/goldLeoCombo.ts`. |
| S5 | Same article, North America blog mirror (Aug 5, 2026) | https://yugiohblog.konami.com/2026/news-updates/legendary-arc-v-decks-lunalight/ | Identical content; used to confirm S4. |
| S7 | Understanding Card Text (Problem-Solving Card Text), Parts 1–7 | https://www.yugioh-card.com/eu/play/understanding-card-text/ (Part 3: `.../part-3-conditions-activations-and-effects/`) | Stage 1 PSCT lessons. Definitions used: **CONDITIONS : ACTIVATION ; RESOLUTION**; a colon follows conditions; a semicolon separates what happens at activation (costs, targets) from what happens at resolution. |
| S8 | Fast Effect Timing | https://www.yugioh-card.com/eu/play/fast-effect-timing/ | Response-window model (who "goes next"), "open game state", which actions require an open state. |
| S9 | Damage Step Rules | https://www.yugioh-card.com/eu/play/damage-step-rules/ | Battle/damage step ordering for Stage 8/9 (only the simplified subset is implemented). |
| S10 | Official TCG Rulebook v9 (PDF) + 2021 Rules Update | https://www.yugioh-card.com/eu/play/tcg-rulebook/ → `/eu/wp-content/uploads/2022/07/Rulebook_v9_en.pdf`; https://www.yugioh-card.com/eu/play/2021-rules-update/ | Stage 0 (zones, phases, 8000 LP, opening hand, Extra Deck), Pendulum Zone location and Extra Monster Zone rules (2021 update; the v9 rulebook itself notes it predates Link/Pendulum zone changes). |
| S13 | 2021 Rules Update (official) | https://www.yugioh-card.com/eu/play/2021-rules-update/ | Engine rules: Fusion/Synchro/Xyz may be Summoned to ANY Main Monster Zone; Link and Pendulum (from Extra Deck) need the EMZ or a linked zone; a monster that becomes Xyz Material is not treated as leaving the field; "cannot Summon the turn you activate" only counts successful Summons. |
| S11 | Neuron card database set listing for LEGENDARY ARC-V DECKS | https://www.db.yugioh-card.com/yugiohdb/card_search.action?ope=1&pid=2000001679000&rp=99999&request_locale=en | Confirms which cards are in the product (set codes LAVD-ENL01…ENL41 for the Lunalight deck are shown on each card's page). |

## 2. Secondary sources (used only for structure/quantities, never for rulings)

| # | Source | URL | Used for |
|---|--------|-----|----------|
| S6 | Yugipedia set card list (community) | https://yugipedia.com/wiki/Set_Card_Lists:Legendary_Arc-V_Decks_(TCG-EN) | **Per-card quantities** for the Lunalight deck. Konami's product page does not publish counts. The reconstructed 40/15 list matches S3 exactly (40 Main, 15 Extra, 6 Ultra Rares, 1 Secret Rare). Treat as *high confidence, verify against your physical box* in the Deck Editor. |
| S12 | YGOPRODeck API (community mirror) | https://db.ygoprodeck.com/api/v7/cardinfo.php | Stats scaffolding (ATK/DEF/Level/Attribute/Type/Link arrows/Pendulum scale) and Konami IDs. **Every text was diffed against S1**; differences were only "Graveyard" vs "GY" and bullet formatting; the S1 text is what ships. |

## 3. Card text provenance table

All cards in `src/cards/data/*.ts` carry `sources: ['S1']` plus `konamiId`. Pendulum monsters (Wolf, Tiger) carry both the Pendulum Effect and Monster Effect text as printed.

## 4. Things deliberately NOT sourced

- No artwork is used or bundled (see `PRODUCT_SPEC.md` §Image provider).
- No third-party rulings databases were used for engine behavior. Where the official text is ambiguous for the simulator, the behavior is flagged in `RULES_SCOPE.md`.
