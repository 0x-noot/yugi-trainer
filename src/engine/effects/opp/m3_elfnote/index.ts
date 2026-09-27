/**
 * M3 Elfnote (Power Patron Synchro engine) — card effects. Imported automatically by src/engine/effects/index.ts.
 * Deck: META_DECKS M3 (src/cards/decks.ts). Map: /Users/noot/ygo-meta-breaker/work/meta/M3_map.md.
 * See src/opponents/m3_elfnote/README.md for what is implemented, partial, and why.
 */
import './monsters';
import './spelltrap';
import './extra';
import { registerAnchors, ID } from './util';

// Rule housekeeping (pending Summon windows, attack locks, "Synchro only" locks) anchored on this deck's own cards.
registerAnchors([ID.lucina, ID.tinia, ID.regina, ID.fortuna, ID.epp, ID.medius, ID.welcome, ID.rhapsodia, ID.june, ID.strelitzia]);

export { ID as M3_IDS } from './util';
