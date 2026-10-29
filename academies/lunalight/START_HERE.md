# Lunalight study academy

Open the [published Lunalight Academy](https://yugi-trainer.vercel.app/lunalight/) or the [local academy](index.html). It assumes you know Yu-Gi-Oh rules and have never learned Lunalight. It starts with Gold Leo and Perfume Dancer, then introduces other cards through 12 short lessons, worked examples and knowledge checks.

The decision lab contains 11 study questions. The card map explains each card’s job and links to official card text. Review & notes is a place for your own explanations and questions. There are no required duel tasks; use your own games for practice after studying.

After the foundations, open [Deck fluency](https://yugi-trainer.vercel.app/lunalight/#fluency). It adds 25 card-recall prompts with a self-rated 1/3/7-day review schedule, nine complete worked lines with resource checks, and 26 board decisions. Missed decisions return to the front of your review list. The lines include interrupted searches, material preservation, Masquerade on later turns, and opponent-turn interaction into a winning Battle Phase.

[From your games](https://yugi-trainer.vercel.app/lunalight/#game-review) uses six locally saved October 25–26 sessions reviewed on October 29. It distinguishes event-log observations, coach errors, and newly proposed alternatives. Start with your recorded Gold + Fraktall five-card hand, the premature Fuwalos coach suggestion, and the Cat/Gamma response window. This is a dated review, not automatic account-history syncing. Raw logs and usernames are not published.

For a focused 15-minute study session: explain five cards before revealing their answers; predict one worked line a step at a time; then explain one board decision. Before a play, name its goal, effects already used, resources spent, next-turn plan and damage. Completing checks records study history; it does not certify mastery.

The [exact list](deck-list.md) and [Nexus import](dueling-nexus.ydk) are the saved owned 40 Main / 15 Extra / 15 Side candidate. All 70 slots are covered by physical inventory and the list was audited against the [October 19, 2026 TCG limits](https://www.yugioh-card.com/en/limited/list_2026-10-19/). The exact list and Side Deck still need match testing.

Progress and notes are stored in this browser. Hosted and localhost copies do not automatically sync; the existing hosted Lunalight progress key is preserved. The new recall/decision history is separate, so completed foundation lessons stay completed.

For a local copy, run `decks/lunalight/Launch Lunalight Academy.command`. After a deck or shared presentation change, run `python3 academy-site/sync.py` from the workspace root. See `academy-site/README.md` for publishing.
