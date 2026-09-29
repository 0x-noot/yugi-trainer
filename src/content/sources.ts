// Source helpers: keep citations short and consistent across the content files.
import type { CardName, Source } from './types';

/** Official card text (quote = exact words from tagged.json). */
export const cardText = (card: CardName, quote?: string): Source => ({ kind: 'card-text', ref: card, quote });

/** Official Rulebook v10 section. */
export const rulebook = (section: string, quote?: string): Source => ({ kind: 'rulebook', ref: `Rulebook v10: ${section}`, quote });

/** data/rules_digest.md section. */
export const digest = (section: string, quote?: string): Source => ({ kind: 'rules-digest', ref: `rules_digest.md: ${section}`, quote });

/** Verified meta map (work/meta/M#_map.md). */
export const metaMap = (ref: string, quote?: string): Source => ({ kind: 'meta-map', ref, quote });

/** Konami FAQ id as cited in the research. */
export const faq = (id: string, where: string, quote?: string): Source => ({ kind: 'konami-faq', ref: `FAQ ${id} (cited in ${where})`, quote });

/** Konami official card database note for a card (e.g. the OCG database's 補足情報 supplementary rulings), with its date. */
export const konamiDb = (card: CardName, note: string, quote?: string): Source => ({ kind: 'konami-faq', ref: `Konami card database: ${card}, ${note}`, quote });

/** Konami Q&A id as cited in the research. */
export const qa = (id: string, where: string, quote?: string): Source => ({ kind: 'konami-qa', ref: `QA ${id} (cited in ${where})`, quote });

/** Player guide ygo-meta-breaker/deliverables/collection_deck/PRIMITE_TRAPS.md (section heading). */
export const guide = (section: string, quote?: string): Source => ({ kind: 'player-guide', ref: `PRIMITE_TRAPS.md: ${section}`, quote });

/** The engine's rules scope (RULES_SCOPE.md), e.g. the judge calls it picked a reading for. */
export const scope = (section: string, quote?: string): Source => ({ kind: 'research', ref: `RULES_SCOPE.md ${section}`, quote });

/** Orchestrator-verified research (triage / red-team / meta_field.json). */
export const research = (ref: string, quote?: string): Source => ({ kind: 'research', ref, quote });

/** Konami card-text (PSCT) convention. */
export const psct = (rule: string): Source => ({ kind: 'psct', ref: rule });

/** Number 41: Bagooska's Standby Phase detach is not an effect (Konami OCG database, supplementary ruling of 2021-04-28). */
export const BAGOOSKA_UPKEEP: Source = konamiDb('Number 41: Bagooska the Terribly Tired Tapir', '補足情報 2021-04-28', '効果として扱いません。このモンスターをフィールドに維持するための条件です (not treated as an effect: a condition for keeping this monster on the field; no Chain Block is made)');
