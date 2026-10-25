# Lunalight Academy site

This is the small deployment wrapper for the Lunalight Academy at [yugi-trainer.vercel.app](https://yugi-trainer.vercel.app/). The academy itself is in `academy/`; the build copies its 10 files to `dist/` and verifies that the saved deck remains 40/15/15. There is no duel simulator or JavaScript dependency tree.

The source of truth in the Yu-Gi-Oh workspace is `decks/lunalight/academy/`. Run `python3 decks/lunalight/sync_academy.py` there after changing the deck, then copy that directory into this site's `academy/` and deploy. The published academy is a snapshot; local study progress and notes stay in each browser's storage and do not sync between the local launcher and this site.

The Dueling Nexus coach remains a separate unpacked browser extension in the Yu-Gi-Oh workspace at `trainer/nexus-extension/`. This site does not host or install it.
