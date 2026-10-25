# Lunalight study academy

Open the [published Lunalight Academy](https://yugi-trainer.vercel.app/lunalight/) or the [local academy](index.html). It assumes you know Yu-Gi-Oh rules and have never learned Lunalight. It starts with Gold Leo and Perfume Dancer, then introduces other cards through 12 short lessons, worked examples and knowledge checks.

The decision lab contains 11 study questions. The card map explains each card’s job and links to official card text. Review & notes is a place for your own explanations and questions. There are no required duel tasks; use your own games for practice after studying.

The [exact list](deck-list.md) and [Nexus import](dueling-nexus.ydk) are the saved owned 40 Main / 15 Extra / 15 Side candidate. All 70 slots are covered by physical inventory and the list was audited against the [October 19, 2026 TCG limits](https://www.yugioh-card.com/en/limited/list_2026-10-19/). The exact list and Side Deck still need match testing.

Progress and notes are stored in this browser. Hosted and localhost copies do not automatically sync; the existing hosted Lunalight progress key is preserved.

For a local copy, run `decks/lunalight/Launch Lunalight Academy.command`. After a deck or shared presentation change, run `python3 academy-site/sync.py` from the workspace root. See `academy-site/README.md` for publishing.
