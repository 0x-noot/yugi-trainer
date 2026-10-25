# Lunalight: first duel to tournament practice

This is the owned 40 Main / 15 Extra / 15 Side candidate saved on October 23, 2026. The [Dueling Nexus import](dueling-nexus.ydk) uses that exact list. The [readable list](deck-list.md) and [academy](index.html) match it. You can use the academy at [yugi-trainer.vercel.app](https://yugi-trainer.vercel.app/) or run `decks/lunalight/Launch Lunalight Academy.command` to open the local copy.

If the active list changes, rerun `python3 decks/lunalight/sync_academy.py` from the workspace root before opening the local academy; it refreshes the academy's isolated copies of the list and import. The published site needs a separate deployment after that sync.

## First session

1. Open Lesson 1, **Your first five minutes**. Learn only Gold Leo and Perfume Dancer, then answer its one question.
2. Import the YDK in Dueling Nexus Deck Editor and confirm **40 / 15 / 15**. Nexus uses the Side Deck for matches.
3. Reload the unpacked extension from `trainer/nexus-extension/` at `brave://extensions`. In a duel, cycle the deck button to **Lunalight Coach**.
4. Open **First bot duel** in the Academy and keep it beside Nexus. Play one bot duel, follow its checklist, and record what happened. An awkward opening hand is useful practice.
5. For your next two duels, work through Lessons 2–3 and focus on reading your hand and Gold Leo's add/discard. Add Masquerade, Silver Hound and your first Fusion in later lessons. The Academy has 12 lessons and an 11-decision lab; move to timed best-of-three practice after those basics feel natural.

## Five rules to keep beside Nexus

- Gold Leo adds a different Lunalight monster and **then discards**. Plan both cards.
- Masquerade can send one Lunalight monster from Deck to GY during your Main Phase **on the turn it was activated**.
- Silver Hound sent to GY by card effect can summon a different Lunalight from Deck. While you control that face-up summoned monster, you can Special Summon **only Lunalights from Extra Deck**.
- Perfume Dancer needs two Lunalights and searches **Luna Light Perfume** when Fusion Summoned. The spell revives a Lunalight from GY; its GY effect banishes itself and discards to search.
- Heavy Polymerization needs three or more materials. Lunalight Fusion's Deck/Extra material option needs an opponent's monster that was Special Summoned from Extra Deck. Liger Dancer specifically needs Leo Dancer plus three Lunalights.

The exact list was audited against `inventory/owned.json` and the [October 19, 2026 TCG Advanced list](https://www.yugioh-card.com/en/limited/list_2026-10-19/): 70/70 slots owned, no missing cards, and no limit violations. It has **not** been physically assembled or validated in real matches. The Side Deck is provisional. Recheck the event's current list before sanctioned play.

Official card text: [Gold Leo](https://www.db.yugioh-card.com/yugiohdb/card_search.action?cid=21416&ope=2&request_locale=en), [Silver Hound](https://www.db.yugioh-card.com/yugiohdb/card_search.action?cid=21417&ope=2&request_locale=en), [Masquerade](https://www.db.yugioh-card.com/yugiohdb/card_search.action?cid=21464&ope=2&request_locale=en), [Perfume Dancer](https://www.db.yugioh-card.com/yugiohdb/card_search.action?cid=21442&ope=2&request_locale=en), [Liger Dancer](https://www.db.yugioh-card.com/yugiohdb/card_search.action?cid=21441&ope=2&request_locale=en).
