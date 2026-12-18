# Duel Practice

The phone bookmark opens the interactive Lunalight board. The old trainer and its notes remain at /study.html. First Duel lives at /learn/ and links to four guided family positions under /family/. Paris’s Melffy Garden replaces the Blue-Eyes entry. The old /blue-eyes/ bookmark forwards to /melffy/. The earlier family mini lessons and Blue-Eyes reference data remain available. Browser storage keeps separate board, family and workbook histories under `moon-board-v1`, `first-board-v1` and `duel-practice-v1`. Keep scenario IDs, action labels and paths stable when changing lessons.

## Lunalight Academy

The bookmark recommends one checkpoint at a time. The nine chapters at /#journey pair 55 board segments with 55 decision prompts. Adjacent segments retain the exact action prefix, including trigger order, selected instances and slots. Independent reviews use a changed question after a clean run. Use /#locals for nine match-day decisions and /#ambush for a hidden Ash or Imperm response. The seven original drill groups remain at /#path. No live opponent or exhaustive rules engine is implied.

The first updated Academy or Melffy visit in each browser resets both sets of training history once, keyed by academy-reset-constellation-1. Do not rotate this marker on ordinary deployments. Keep personal bookmarks, notes, drafts, settings and the separate shared collection.

## Melffy Garden

Paris’s Adventure at /melffy/ uses the shopping list at learn/melffy.json. It sequences 84 checkpoints in nine worlds and one optional world. The seven original chapters remain under Garden → More ways to practise. A checkpoint replays the shared board up to its start, coaches a small group of moves, then tests a decision independently. The end index in course-map.js is exclusive. Paused trips, XP and spaced skill checks share the original browser storage key. Older completed lessons count toward progress, without claiming independent mastery. To practise in person, open Garden → Play together after completing a world.

English card images from YGOPRODeck are stored under shared/cards by passcode. Card details link to the official database. Progress lives under melffy-garden-paris-v1. The shared board model moves individual cards through authored examples. Opening practice only offers a same-hand run when it can replay the entire line from the drawn hand. Run the garden tests as part of the build and mobile suites below.

## Learning paths

- Open /#path for the seven chapters. Watch pauses as Chains build. Predict records first attempts before revealing a coached move. Independent checks stay separate from guided and predicted answers.
- The free table matches shuffled hands against authored paths. Coached hand deliberately includes Gold or Tenki and Hound. The flexible route accounts for drawn Polymerization and Wolf, accepts different discards and only sets Imperm when available.
- /#match runs short, independent best-of-three decision scenarios. Each round starts from a fresh position. Sideboarding is unscored. The match score measures decisions and is separate from duel results.
- /learn/#table includes a two-player Sage and Ash exercise. The Melffy board uses the same scans as the card library. Browser histories remain device-local.

## Verification

Run `npm test`. For browser tests install Playwright locally with `npm install --no-save --package-lock=false playwright` and `npx playwright install webkit chromium`. Serve the build with `python3 -m http.server 8177 --directory dist` and run `npm run test:mobile` in another shell. Set URL to a deployed root with a trailing slash to test that build.

1. Chain basics — check both trigger orders, per-copy restrictions, undo, saved sessions and unassisted input.
2. Full turns — verify materials, Liger, Hound and Leo remaining in the Graveyard, and the Tenki start.
3. Other starters — exercise the Tiger reset, Link access, alternate starters and unavailable Deck targets. The experimental solo Gold route stays outside the curriculum and hand matcher until independently checked in a TCG simulator and on paper.
4. Responses — check interruption branches, turn changes, damage forks and equal side counts. Trickstar uses a reconstructed position.
5. Retention — test separate days, hints, missed decisions, changed hands, artwork recall and paper checkoffs.
6. Free table — deal 400 hands, verify card conservation and replay matched lines. Test bookmarks, playback and family lessons separately.

Only authored branches have guided scoring. Free moves are manual. A full engine would also require compatible card scripts and data, rights review, mobile performance testing and deterministic replay validation. Neither ocgcore-wasm nor ygopro-jstest supplies a verified setup for this project. Browser tests exercise the scripted outcomes and cannot certify external rulings.

Rules references include [Konami’s guide](https://www.yugioh-card.com/eu/legendary-arc-v-decks-2026-lunalight-guide/), [fast effect timing](https://www.yugioh-card.com/en/play/fast-effect-timing/) and [costs and effects](https://www.yugioh-card.com/en/play/psct/psct-3/).

# Your Deck Academies

The shared homepage at [yugi-trainer.vercel.app](https://yugi-trainer.vercel.app/) offers Lunalight and Blue-Eyes / Primite courses. Both contain explanations, worked examples, knowledge checks, a card map, decision questions and study notes. Deck imports are available for later practice. Progress uses a separate localStorage key for each deck; the existing Lunalight key is preserved.

In the Yu-Gi-Oh workspace, canonical curricula are `decks/lunalight/academy/curriculum.json` and `decks/blue-eyes-primite/academy/curriculum.json`. The canonical deck lists remain in their parent directories. Shared presentation code lives in `academy-site/shared/`.

Run `python3 academy-site/sync.py` from the workspace root to refresh both standalone local academies. To prepare the deployment repo, run `python3 academy-site/sync.py --repo /path/to/yugi-trainer`. This copies the current deck snapshots, curriculum and deployment wrapper into the repo without committing or publishing. In the deployment repo, `npm run build` validates both 40/15/15 lists and their exact YDK exports, then creates `dist/`. The current GitHub repo is `0x-noot/yugi-trainer`.

The local Nexus coach extension is separate from these study sites. Neither course installs or requires it.

Lunalight's optional **Deck fluency** section adds 25 recall prompts, nine full resource-tracked lines and 26 board decisions. The original 12 lessons, their indices and the `lunalight-academy-v2` progress/notes key remain intact. New study history uses stable content IDs under `lunalight-academy-v2-fluency-v1`. Correctly self-rated recall returns after 1/3/7 days; missed questions sort first. These are study records, not proficiency certification. Blue-Eyes has no fluency section yet and keeps its existing course.

The dated **From your games** page is based on a local review of six saved Lunalight sessions (October 25–26), with four explicit endings and two partial logs. Public content contains generalized observations and study examples, without usernames, room URLs or raw logs. This does not implement automatic Nexus-account access or future syncing. Private exports remain in the workspace's `output/nexus-review-2026-10-29/`, outside this deployment repo. Audit metadata and the reproducible analysis script are in `research/lunalight-fluency-2026-10-29/`. Event-log actions must remain separate from coach recommendations and hypothetical alternatives.

The build validates new content IDs, exact-deck card references, related-line links and review links. Browser regressions live in the workspace's `trainer/e2e/academyFluency.spec.ts`, alongside `academySite.spec.ts` and the legacy-worker migration regression. Use `playwright.extension.config.ts` with `ACADEMY_SITE_DIST` or `ACADEMY_SITE_URL`.

Keep the root `sw.js` retirement worker in every deployment. The former Temple Lab PWA precached its HTML and served it for every navigation, including new academy paths. Removing the old worker file alone leaves installed copies active. The retirement worker replaces that controller, removes only the known legacy network caches, unregisters itself and refreshes open pages. Academy progress and notes in localStorage are preserved.

Small card scans are served with the site. `python3 academy-site/cache_card_images.py` refreshes missing scans from the existing local cache or the YGOPRODeck image CDN; this maintenance script uses Pillow. Card explanations link to the official database. Content review notes are in `CONTENT_REVIEW.md` in the workspace source.

## Full Lunalight course — November 1, 2026

Lunalight now opens a 24-chapter course in six stages, with 48 coached checks and 43 card guides. Each chapter separates teaching, worked examples, supported practice and review. The older 12 foundations remain at `#lessons`/`#lesson-N`; their order and storage are preserved. New course URLs are `#course`, `#chapter-<stable-id>` and `#guide-<card-slug>`. Advanced activities have specific teaching links; revealing a board model does not grade the independent decision history.

Workbook data uses `lunalight-academy-v2-course-v1`, separately from legacy progress and recall history. It records studied chapters, current chapter steps, reviewed checks, assisted/unaided choice attempts and optional written drafts. Self-assessed/model-reviewed work is explicitly supported study. The hero now counts full-course chapters; the Quick intro navigation retains the old 12-lesson count. Blue-Eyes keeps its prior curriculum and progress.

`sync.py` and `build.mjs` validate exact deck coverage by guides and chapters, all teaching destinations, chapter IDs and exercise structure. `trainer/e2e/academyCourse.spec.ts` exercises supported completion, drafts, separate legacy state, all chapters/guides, remediation links and responsive layouts. Primary snapshots and the reproducible fetch/expansion scripts are in `research/lunalight-course-2026-11-01/` in the workspace. These are educational worked examples, not game-engine simulations.

**Card Sprint** sits between the full course and Deck fluency at `#arcade`. Its 86 reviewed multiple-choice questions cover a job and a condition for each of the 43 distinct deck cards. Ordinary rounds draw one prompt per selected card, with missed/new prompts prioritized and shuffled answer positions. Choose 5/10/20/all cards, engine/Main/Extra/Side/full-deck filters, job/condition/mixed focus, and relaxed/30s/20s pace. Explanations, optional card guides and mistake-only replay follow each round. The timer pauses when leaving the active game view; an expiry records one miss. Points are session quiz scores, not proficiency estimates. History uses a separate `lunalight-academy-v2-sprint-v1` key. `academySprint.spec.ts` covers both complete 43-card banks, filters, results, scoring, mistake replay, timeout/pause and mobile layout.

To reproduce the additive content expansion from the canonical file, run the dated `expand_course.py`, `add_card_sprint.py`, then `deepen_course.py` in that order, followed by `academy-site/sync.py`. They preserve the old foundation indices and existing fluent-study IDs; no deck/inventory edits or duel-engine simulations are involved.
