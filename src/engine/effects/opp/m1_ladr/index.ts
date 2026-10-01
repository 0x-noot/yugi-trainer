/**
 * M1 — Light and Darkness Ritual (Full fidelity). Every card the verified map's lines, going-second plan and side
 * plan use is implemented here; generic staples (Ash, Droll, Mulcharmys, Called by the Grave, Dominus Impulse,
 * Solemns, Harpie's, Evenly Matched, Ghost Ogre/Belle, Triple Tactics Talent, S:P Little Knight, Cross-Sheep, Ra)
 * are registered by src/engine/effects/generic and odion. Summary: src/opponents/m1_ladr/README.md.
 */
import './ritual';
import './spoils';
import './magician';
import './links';

export { ID as M1_IDS, E as M1_EFFECTS, T as M1_TITLES } from './common';
export { ladrCanSummon, ladrOptions, msReturnable } from './ritual';
