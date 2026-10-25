# Blue-Eyes / Primite study academy

Open the [published Blue-Eyes Academy](https://yugi-trainer.vercel.app/blue-eyes/) or the [local academy](index.html). It assumes you know Yu-Gi-Oh rules and are learning this deck for the first time.

Start with Sage and Blue-Eyes White Dragon. The 16 short lessons then explain Maiden and True Light, the Link Spirit and Mausoleum, the Sage and Wishes routes, Beryl and Lode, restrictions, interaction, recovery and sideboarding. Each lesson has a worked example and one knowledge check. The decision lab contains 14 questions. Review & notes holds your own explanations and questions. There are no required duel tasks.

This uses the current committed [40/15/15 deck](deck-list.md), including **3 Maiden of White, 2 Wishes for Eyes of Blue and 2 Beryl**. The [Nexus import](dueling-nexus.ydk) is available for your own practice afterwards. All 70 slots are physically covered and the audit passes the [October 19, 2026 TCG limits](https://www.yugioh-card.com/en/limited/list_2026-10-19/). Physical assembly and exact-list match testing have not been confirmed.

Three names to keep separate:

- **Spirit with Eyes of Blue** is the Link-1 bridge. While face-up, it permits only Dragon Special Summons. Remove it before Special Summoning Maiden, a Spellcaster.
- **Blue-Eyes Spirit Dragon** is the Level 9 Synchro. Its negate responds to a Graveyard activation.
- **Blue-Eyes Ultimate Spirit Dragon** is the Level 12 Synchro. Its negate responds to an activation on the field.

Lode’s activation search is separate from its summon effect. After the summon effect resolves, Special Summoned monsters cannot activate effects on the field that turn. Graveyard effects are a different location. The [official OCG database clarification](https://www.db.yugioh-card.com/yugiohdb/faq_search.action?ope=4&cid=20534&request_locale=ja) confirms the restriction starts after resolution and permits earlier monster-effect activations.

Progress and notes are separate from Lunalight and stored in this browser. For the local copy, run `decks/blue-eyes-primite/Launch Blue-Eyes Academy.command`. After a deck or presentation change, run the deck audit and `python3 academy-site/sync.py` from the workspace root. See `academy-site/README.md` for publishing.
