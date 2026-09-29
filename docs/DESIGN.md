# Duel Flight School — design system (V4: Primite Traps)

The look and feel contract for `src/ui/**` and for every feature folder that renders UI (`src/duel`, `src/locals`).
Source of truth for values: `src/ui/index.css` (tokens + component classes) and `tailwind.config.js` (token → class
mapping). This document explains the intent and the APIs.

## 1. Identity

- **A modern, legible training app first; the deck's colors second.** V4 retired the V3 Egyptian-temple theme
  (sandstone, lapis, gold, the winged sun, "Temple" copy). The base is neutral and quiet (a cool slate at night, cool
  stone by day) and the deck re-accents it in four restrained places, one role each:
  - **arcane** violet (Dark Magician): the accent, interactive things and "you";
  - **ore** (warm molten gold, the Primite ore): highlights, hints, achievements, Chain Link numbers and the one main
    call to action per screen (`.btn-ore`);
  - **crystal** jade (the Primite crystal, Odd-Eyes' green eye): eyebrows and tile icons;
  - **rival** red (Odd-Eyes' red eye): the opponent.
- **Mark:** a faceted Primite crystal between two wings (flight). `<Mark />` in `components/Icon.tsx`,
  `public/favicon.svg`, the card back (violet field, ore frame) and the center medallion of the duel mat all use the
  same drawing.
- **Type:** Marcellus (display: titles, card names, big moments) + IBM Plex Sans (everything else; has true tabular
  figures). Numbers that change (LP, ratings, counters) use `font-num` (Plex, tabular, semibold) — never Marcellus,
  whose zero reads as an O.
- **Card art is the illustration system.** No stock illustrations: heroes and tiles use the cropped art in
  `public/art` (via `CardArt`), cards use the scans in `public/cards` (via `CardTile`). Heroes use this deck's cards
  (Odd-Eyes Arc Pendulum Dragon, Dark Magician, Lordly Lode, Bagooska, the Traps); opponent art only on matchup screens.
- **Copy is honest.** Home and Welcome say what the deck is: a casual homebrew built from cards the player owns, for
  learning and locals, that will lose often to the top decks.

## 2. Tokens

All colors are CSS variables holding `R G B` channels, redefined per theme on `<html data-theme="dark|light">`, and
exposed as Tailwind scales so opacity modifiers work (`bg-arcane-500/15`). **Scales are named by role, not by
lightness**: `ink-100` is always the primary text color and `base-800` always the panel surface, in both themes.

| Scale | Role | Notes |
|---|---|---|
| `base-950 … 500` | surfaces | 950 page · 900 inset fields · 800 panel · 700 raised (dialogs, heroes) · 600 chips/tracks · 500 strong fill |
| `ink-50 … 500` | text | 100 primary · 200 body · 300 secondary · 400 meta (≥ 4.5:1 on panels) · 500 muted (≥ 4.5:1 on panels, avoid on raised) |
| `arcane-50 … 700` | accent, "you" (violet) | text uses 200/300, fills use 500, focus ring = `--focus` |
| `ore-100 … 600` | highlight (warm gold) | hints, streaks, the ore CTA, grade "optimal", Chain Link numbers |
| `crystal-100 … 600` | Primite glint (jade) | eyebrows (`--eyebrow`), icons on tiles, the mat medallion's crystal |
| `rival-100 … 600` | the opponent (red) | their LP bar, their Chain Links, their activation banners |
| `emerald / rose / sky / amber` (100–600) | status | good / bad / rule-info / warning; 100–300 invert per theme so `text-emerald-200` is legible on both |
| `white` | overlay ink | **not** literal white: white on dark, violet-black ink on light — use for washes and hairlines (`bg-white/[0.05]`) |
| `on-accent` | text on filled arcane/rose/emerald | always white |

Measured contrast (WCAG, on `base-800`, dark / light): ink-100 15.5 / 17.3, ink-300 8.4 / 8.9, ink-400 5.9 / 7.2,
ink-500 4.9 / 5.6, arcane-300 7.9 / 8.7, ore-300 11.0 / 6.9, crystal-400 (eyebrow) 7.8 / 5.6, rival-300 7.9 / 7.6,
status-200 ≥ 7.4 in both themes; white on arcane-500 5.1 / 6.4.

Other tokens (CSS variables): `--hairline`, `--hairline-strong` (1px separators as box-shadow), `--shadow-1/2/3`,
`--shadow-card`, `--scrim`, `--focus`, `--img-outline` (1px image outline: pure black/white at 10%), `--mat-*` and
`--zone-*` (the duel mat).

### Typography scale
| Class | Size | Use |
|---|---|---|
| `font-display text-[2.5rem]` / `text-3xl` | 40 / 30 | page titles (PageHeader) |
| `font-display text-2xl` / `text-xl` | 24 / 20 | section titles, dialog titles, question prompts |
| `font-display text-lg` | 18 | card names, tile titles |
| `text-base` | **17** | body, lesson prose (`leading-[1.7]`), options, card text in the reader |
| `text-sm` | 15 | secondary copy, action rows |
| `text-xs` / `text-2xs` | 13 / 12 | meta only |
| `.eyebrow` | 12, caps, 0.16em | kicker above titles (crystal) |
| `.label` | 13, caps, 0.12em | form / group labels |

Headings use `text-wrap: balance`, paragraphs `pretty`; the root has font smoothing and tabular numbers.

### Spacing, radii, elevation (by role)
- Spacing: 4px grid. Page sections `space-y-6/8`; panels `p-4 → p-6`; dense rows `p-2.5–3`.
- Radii: `tile` 4px (field cards) · card tiles 5px · `rounded-lg` 8 (small buttons) · `rounded-xl` 12 (buttons,
  inputs, rows) · `rounded-2xl` 16 (panels, tiles) · `rounded-3xl` 24 (dialogs, the mat). Nested surfaces keep outer =
  inner + padding where they sit tight (tab strips, segmented controls).
- Elevation: page → `.panel` (`--shadow-2`) → `.panel-strong` (`--shadow-3`: heroes, dialogs, sticky bars). Borders are
  hairline box-shadows, never solid borders.

### Motion
- Curves: `--ease-out` (0.23,1,0.32,1) for anything entering or responding, `--ease-in-out` for on-screen movement,
  `--ease-drawer` for sheets. Tailwind `ease-out` / `ease-in-out` map to them.
- UI durations ≤ 300 ms (press 150, pop 200, sheet 320). Press feedback: `scale(0.96)` on buttons, `0.97` on cards.
- Duel effects are scaled by `--fx` (Settings → Animations: Normal 1 · Fast 0.7 · Off = `anim-off`, no motion at all).
- `prefers-reduced-motion`: movement becomes fades, pulses stop, ghosts fade out; the LP counter jumps.
- Enter animations: `.rise` staggered with `--i` (50 ms steps); exits are short fades.

### Z-index
nav/header 30–40 · duel phone action bar 30 · sheets 55 · dialogs 60 · prompts 65 · card reader / confirms 70 ·
skip-link 80.

## 3. Theming
`settings.theme` = `system | light | dark` (Settings → Appearance). `useThemeSync` (in `App`) applies it to
`<html data-theme>`, follows the OS while on `system`, updates `<meta name=theme-color>` and mirrors the choice to
`localStorage['dfs-theme']`, which an inline script in `index.html` reads before first paint (no flash).
`useResolvedTheme()` gives the theme shown; `prefersReducedMotion()` for JS-driven motion.

Fonts come from Google Fonts (`index.html`); the service worker caches the CSS (stale-while-revalidate) and the font
files (cache-first), plus every card image once seen (`vite.config.ts` → `workbox.runtimeCaching`), so the app keeps
its look offline. Fallbacks: Georgia/serif for Marcellus, system-ui for Plex.

## 4. Component classes (`index.css`, `@layer components`)
Utilities always win over these (they live in the components layer).

| Class | What |
|---|---|
| `.panel`, `.panel-strong`, `.panel-inset` | surfaces |
| `.btn-primary` (arcane), `.btn-ore` (one per screen), `.btn-ghost`, `.btn-quiet`, `.btn-danger`; `.btn-sm`, `.btn-icon` | buttons, ≥ 40px tall |
| `.chip`, `.chip-sm`, `.chip-arcane`, `.chip-ore`, `.chip-crystal`, `.chip-good`, `.chip-bad`, `.chip-warn`, `.chip-opp` | tags / status |
| `.option`, `.option-selected`, `.option-right`, `.option-right-soft`, `.option-wrong` | answer rows |
| `.tile` | pressable card surface with hover lift (pointer devices only) and press |
| `.input`, `.select`, `.track`, `.link`, `.eyebrow`, `.label`, `.kbd`, `.divider`, `.hairline` | forms and text |
| `.hero-scrim`, `.tile-scrim`, `.art-fade` | legibility over card art |
| `.sticky-foot`, `.pb-nav`, `.safe-bottom` | phone layout helpers (above the tab bar / safe area) |
| `.mat`, `.mat-half`, `.mat-field`, `.zone*`, `.zone-pend-up`, `.pile-count`, `.pile-up` | the duel mat |
| `.card-tile`, `.card-back`, `.card-*` frames, `.stat-plate`, `.card-selected/-hint/-actionable/-respond/-negated/-trapmon/-summoning` | cards |
| `.fx-*` | duel effects (see §6) |

## 5. React components

### Primitives — `src/ui/components/ui.tsx`
- `PageHeader({ eyebrow, title, subtitle?, art?, actions?, compact?, children? })` — every screen starts with it; with
  `art` (a card id) it becomes a hero with the artwork fading in on the right.
- `Section({ eyebrow?, title?, action?, children })`.
- `ArtTile({ title, sub?, art?, href? | onClick?, badge?, meta?, i? })` — navigation / mode tiles.
- `EmptyState({ icon?, title, body?, action? })`, `LoadingState`, `Spinner`, `ErrorState`, `ErrorBoundary` (App wraps
  every screen; resets on route change).
- `Segmented({ value, options: [{ value, label, count?, title? }], onChange, tone?: 'arcane'|'ore', size?, scroll? })` —
  filters, tabs, choices (radio semantics).
- `Toggle({ checked, onChange, label, description? })` — switch rows.
- `Track({ value 0..1, tone? })`, `Ring({ value, children })`, `Stat({ label, value, hint?, tone? })`.
- `BackLink({ to, params?, label, onClick? })`.
- `Dialog({ title?, eyebrow?, onClose?, footer?, size?, dismissable?, z? })` — centered on tablet/desktop, bottom sheet
  on phones; portal, Escape, scrim click, focus in/out, scroll lock. `ConfirmDialog({ title, confirmLabel, tone,
  onConfirm, onCancel, children })`. Never use `window.alert/confirm/prompt`.
- `Icon({ name, size?, label? })` — the only icon source (no emoji in chrome); `Mark` — the logo.

### Cards — `src/ui/components/CardTile.tsx`
`CardTile` (all old props kept: `cardId | inst, faceDown, size xs|sm|md|lg|xl, fill, selected, hint, onClick,
static, badge, title, className`) plus:
- `variant: 'full' | 'field'` — full scan (hand, lists, dialogs) or artwork in a frame of the card's color with a
  **stat plate** (the mat). Use `field` on anything smaller than ~70px.
- `stats: { atk, def, baseAtk?, baseDef? }` — plate turns green / red when modified; Defense Position shows DEF.
- `actionable: 'act' | 'respond'` (arcane / ore glow), `chainLink` (ore CL badge), `summoning` (materializing pulse
  during a Summon-negation window), `setThisTurn` (hourglass: a Set Trap that cannot be activated yet), `peek` (your
  own face-down card shows its art through the back), `ariaLabel`, `children` (overlays).
- Automatic: face-down back, Defense rotation, negated band, Trap Monster frame + "TRAP" badge, Xyz material and
  counter badges, "treated as" band (a card whose current name differs from its printed one). Opponent face-down cards never leak their name.
- `CardArt({ cardId, opacity?, fade? })`, `cardClass`, `shortName`, `statLine`, `typeLine`.

### Duel table — `src/ui/components/GameTable.tsx` (+ `components/duel/*`)
`GameTable` props are backward compatible: `state, onMove, onAnswer, onCancelPrompt, hint?, showAllMoves?, coach?,
onUndo?, canUndo?, hideOppHand?, compact?, extraPanel?, title?` — plus **new**:
- `autoPass?: { value, onChange }` — shows "Auto-pass open windows" in quick windows (free play only).
- `opponentName?`, `playerName?` — player strip labels (e.g. the meta deck's name).

What it renders: player strips (name, hand size, Deck count, restriction chips, animated LP), the mat, the phase bar,
your hand (glowing cards have legal actions), the **ResponseDock** whenever you hold priority, the **ChainStack**,
"since your last action" feed, coach/hint, Actions and Log tabs, pile viewers, the card reader, the prompt dialog and
drawback confirmations. Phone: sticky action bar above the tab bar ("Respond" / "Pass" in windows), sheets for card
actions, responses and the log.

Reusable pieces (import them for Duel / Locals screens):

| Export | From | Use |
|---|---|---|
| `Playmat({ state, selected?, hintUids?, onSelect?, onOpenPile?, compact?, actionable?, fx? })`, `Hand(...)` | `components/Playmat` | the field alone (review screens, replays) |
| `LifePoints({ lp, side: 'you'\|'opp', size?, start? })` | `components/duel/LifePoints` | animated LP with floating delta |
| `PhaseBar({ state, compact? })` | `components/duel/PhaseBar` | DP SP M1 BP M2 EP |
| `ChainStack({ state, fx?, onInspect?, compact?, showEmpty? })` | `components/duel/ChainStack` | the Chain, with resolution animation |
| `ResponseDock({ state, moves, onMove, hintLabel?, onInspect?, autoPass? })`, `ResponseOption`, `DrawbackConfirm` | `components/duel/ResponseDock` | "Opponent activated X — respond?" |
| `describeWindow(s)`, `handTrapDrawback(s, move)`, `restrictionsOf(s, p)`, `lpCostOf(label)` | `components/duel/info` | words for engine state |
| `useBoardFx(state)` → `FxFrame`, `computeFx(prev, next)`, `slotsOf(s)` | `components/duel/fx` | board effects from state diffs |
| `InspectModal({ s?, uid?, cardId?, onClose, footer? })`, `LogView({ s, limit?, since? })`, `CoachPanel`, `ChainView` | `components/GameTable` | card reader, log, coach |
| `PromptModal({ prompt, state, error?, onAnswer, onCancel? })` | `components/PromptModal` | engine decisions |
| `eventLines(s, from?, to?)`, `eventText`, `phaseName`, `PHASES` | `eventText` | readable log with correct CL numbers |

### State and sound
- `useGame(initial, policy?, { allowAutoPass? })` — `allowAutoPass: true` makes the driver honor
  `settings.autoPassQuick` (free play). Drills (`useDrill`) never auto-pass.
- `settings`: `theme`, `animSpeed`, `autoPassQuick`, `autoSingleChoice`, `showRuleHints`, `sound`, `volume`, `imageTemplate`.
- `sound.ts`: `play(cue)`, `playEvents(events)`, `cuesForEvents`, `configureSound`, `unlockAudio`. Cues: `select,
  summon, summon-extra, search, draw, set, flip, activate, resolve, chain, gy, destroy, banish, negate, attack, damage,
  lp-gain, phase, turn, respond, good, bad, great, win, lose, complete, ui`. GameTable plays event cues itself, an
  attention cue when a response window opens for you, and win/lose.

### Routes for feature folders — `src/ui/routes.ts`
`App.tsx` imports `src/duel` and `src/locals` statically (so the Checkride Bo3 hook is registered before any screen
renders); each folder registers its route in its own `routes.tsx`:

```tsx
import { registerRoute } from '../ui/routes';
registerRoute({ path: 'duel', title: 'Duel Mode', render: (params) => <DuelScreen key={params.mode ?? 'free'} params={params} />,
  nav: { label: 'Duel Mode', desc: 'Full duels vs the eight meta decks.', art: 'odd-eyes-absolute-dragon', section: 'play' }, tab: 'labs' });
```
A registered route with `nav` appears on Labs (section "Play"); Home shows Duel Mode and the Locals Simulator among the
training modes, and the flight plan's "Duel & Locals" step opens them. The Checkride Bo3 hook stays
`registerCheckrideDuel` (`src/progression/checkride.ts`).

## 6. Duel patterns

- **Field layout** (7 columns, same on phone and desktop): opponent Deck · S/T ×5 · Extra / GY · MMZ ×5 · Field;
  center row: opponent banished · EMZ L · medallion · EMZ R · your banished; then your Field · MMZ ×5 · GY / Extra ·
  S/T ×5 · Deck. The leftmost / rightmost S/T zones are also the Pendulum Zones (teal outline). Piles open viewers.
- **Field Spells:** when a player's Field Zone holds a face-up Field Spell, its art fills that half of the mat
  (`.mat-field`, a faint violet rim).
- **Face-up Extra Deck (the Pendulum rule):** Odd-Eyes Arc Pendulum Dragon / Odd-Eyes Rebellion Dragon that leave the
  field go face-up to the Extra Deck. The Extra pile shows the count in a teal badge (`.pile-up`, from
  `faceUpExtraCount`) with a teal outline (`.zone-pend-up`); tapping it opens the pile viewer, which explains the rule
  and marks each face-up card.
- **Trap Monsters** (opponent decks): magenta frame, "TRAP" badge, stat plate; the reader and selection panel say
  "still a Trap Card".
- **Glow language:** arcane = has a legal action now; ore = can respond in this window, or the coach's hint (pulsing).
- **Response windows:** only legal responses are offered (`legalMoves`); each shows where it comes from (Set / from
  hand / GY), LP costs and a drawback flag. Summon-negation windows show the monster "materializing" and explain that
  only Summon-negation cards apply (Primite Traps has none: the window tells the player to let the Summon succeed and
  answer with Torrential Tribute / Bottomless Trap Hole). A Trap with a hand-activation drawback goes through
  `DrawbackConfirm`, which lists the lock and the monsters of *your* deck it shuts off.
- **Chain:** newest link on top; CL badges on field cards; negated links are struck through with a stamp; after
  resolution the links stay briefly as "Resolved" / "Resolved — negated" and slide out in resolution order.
- **Effects** (`fx-*`, from `useBoardFx`): summon (flash + ore ring; bigger for Extra Deck summons), Set (drop in),
  flip (Y-rotation), activation (ore pulse + cut-in banner), attack (lunge toward the other side) and hit (shake),
  destroy / banish / leave (a ghost of the card plays out in its old zone), draw (slide in), LP (count + floating
  delta + shake on damage), direct hit (strip shake).
- **Restrictions** are always visible as chips (Lordly Lode, Droll, Called by the Grave, Crossout, an opponent's
  attribute lock) with the full explanation on tap.

## 7. Screen anatomy and states
PageHeader → (filters: Segmented) → content sections → sticky footer when the screen has a primary step action
(`.sticky-foot`). Toolbars are rows of `btn-ghost btn-sm` with icons (`role="toolbar"`). Every list has an
`EmptyState`; lazy/async content uses `LoadingState`; screens are wrapped in `ErrorBoundary`. Grades use `GradeCard`
(`screens/DrillView.tsx`): the grade in its color, what happened, why.

Phone is first-class: bottom tab bar (Home · Learn · Gym · Labs · More sheet), 44px+ targets, card text ≥ 15px in the
reader, sheets instead of popovers, the duel action bar in thumb reach.

## 8. Accessibility checklist
Visible `:focus-visible` ring everywhere (`--focus`); skip link; landmarks (`main`, `nav`, `aside`, regions for the
Chain / response window); icon-only buttons have `aria-label`; card buttons are labeled (face-down opponent cards as
"Face-down card"); radio / switch semantics for Segmented / Toggle; dialogs are modal with focus management and
Escape; LP changes are announced (`aria-live`); contrast per §2; motion per §2 (Settings + OS).

## 9. Legacy
The V3 temple names are gone from `src/ui`. Two aliases remain **only** so `src/duel` and `src/locals` keep rendering
until they switch (then delete them): the Tailwind scales `lapis` (= `arcane`) and `gold` (= `ore`) in
`tailwind.config.js`, the CSS variables `--lapis-*` / `--gold-*` and the classes `.chip-lapis`, `.chip-gold`,
`.btn-gold` in `index.css`. New code uses `arcane`, `ore`, `crystal`, `rival`.

## 10. Stage 4 additions
- `ArtTile({ selected })` — a choice tile (arcane ring + check badge, `aria-pressed`); the Duel Mode opponent picker uses it.
- `PromptModal({ hint })` / `Hint.pickLabel` — guided drills highlight the recommended answer(s) of a prompt (ore ring +
  star, "recommended" in the accessible name). The Core Lines Lab (level 1, and level 4 after "Hint") and the first-action
  widget use it.
- `numerals(title)` — `PageHeader` and `Section` titles render their digits in Plex (`font-num`): Marcellus draws "1" like
  "I" and "0" like "O".
- Arbitrary box-shadows that end in a CSS variable must be written as `[box-shadow:…]`: Tailwind reads
  `shadow-[…,var(--shadow-2)]` as a shadow *color* and drops it (`tests/hygiene.test.ts` guards this).

## 11. V4 additions (Primite Traps)
- Collection awareness: `OwnedBadge({ id, used? })` (`screens/Library.tsx`) shows "owned: N" from `COLLECTION`
  (`src/cards/decks.ts`) and turns amber when the list uses more; Library ("My collection" filter) and Deck Editor
  (card pool "My collection" / "All known cards") warn with `overOwned()`. `SupportBadge` labels data-only cards
  "data only" (from `cardSupport`); the card page says what is not simulated.
- Gym badges: optimal on Hand Traps / Summon Traps / Attack Traps / Bagooska Lock / Lethal puzzles
  (`BOOK_BADGE` in `PuzzleRunner.tsx`, listed in `Progress.tsx`). Unknown (V3) badge ids and card ids in saved progress
  are ignored; profile avatars that no longer exist fall back to Dark Magician.
