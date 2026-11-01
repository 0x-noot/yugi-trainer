# Lunalight study academy

Open the [full guided Lunalight course](https://yugi-trainer.vercel.app/lunalight/#course) or the [local academy](index.html). It assumes you know the Yu-Gi-Oh rules but teaches this deck from the beginning. The full course is now the main entry point, including for someone who completed the older 12 short lessons.

There are **24 chapters in six stages**, covering the engine plan, card locations, costs versus effects, Gold and Hound, the first Fusion, both Perfumes, Chick’s named materials, four Fusion routes, complete openings, Tiger/Marten, the other extenders, Masquerade, opponent-turn interaction, response windows, interruptions, going second, later turns, battle damage, generic Extra Deck options, sideboarding and coached capstones.

Each chapter has four steps: **Understand → Worked example → Coached practice → Review & next**. The 48 exercises include hints, model answers and optional written explanations saved in this browser. Comparing your answer with the model is a valid way to study. A chapter’s “studied” record is not a mastery certificate. The app remembers your current chapter step, so you can look up a card and return.

The card map has a plain-language guide for **all 43 distinct Main, Extra and Side cards**, with effect explanations, common mistakes, examples and official card-text links. Official English text was checked November 1, 2026. The older 12-lesson introduction and 11-decision lab remain available with their original progress and notes intact.

Between the full course and advanced practice, play [Card Sprint](https://yugi-trainer.vercel.app/lunalight/#arcade): 86 questions across all 43 cards, with short rounds, streaks, explanations and mistake replay. Choose no timer, 30 seconds or 20 seconds; relaxed play is the default. You can filter the full deck, engine, Main, Extra or Side. Quiz history is separate from course progress.

When ready after Card Sprint, [Deck fluency](https://yugi-trainer.vercel.app/lunalight/#fluency) provides 25 recall prompts, nine resource-tracked full lines and 26 board decisions. Every activity links back to a specific teaching chapter. Board decisions can reveal a model answer without recording a correct independent attempt. Use these as optional transfer practice after supported study, not an entrance exam.

[From your games](https://yugi-trainer.vercel.app/lunalight/#game-review) uses six locally saved October 25–26 sessions reviewed on October 29. It distinguishes event-log observations, coach errors, and newly proposed alternatives. Start with your recorded Gold + Fraktall five-card hand, the premature Fuwalos coach suggestion, and the Cat/Gamma response window. This is a dated review, not automatic account-history syncing. Raw logs and usernames are not published.

For a focused study session: read one chapter, follow its worked example, then use its two coached checks. Revisit later without help before adding a short fluency review. Before a play, name its goal, effects already used, resources spent, next-turn plan and damage. Completing checks records study history; it does not certify mastery.

The [exact list](deck-list.md) and [Nexus import](dueling-nexus.ydk) are the saved owned 40 Main / 15 Extra / 15 Side candidate. All 70 slots are covered by physical inventory and the list was audited against the [October 19, 2026 TCG limits](https://www.yugioh-card.com/en/limited/list_2026-10-19/). The exact list and Side Deck still need match testing.

Progress and notes are stored in this browser. Hosted and localhost copies do not automatically sync; the existing hosted Lunalight progress key is preserved. Full-course records and drafts use `lunalight-academy-v2-course-v1`; recall/decision history uses its existing separate key. Completed foundation lessons stay completed. Nothing automatically syncs across browsers or devices.

For a local copy, run `decks/lunalight/Launch Lunalight Academy.command`. After a deck or shared presentation change, run `python3 academy-site/sync.py` from the workspace root. See `academy-site/README.md` for publishing.
