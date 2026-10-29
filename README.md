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
