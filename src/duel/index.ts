/**
 * Duel Mode (docs/PRIMITE_PLAN.md §4.7) — full duels vs M1–M8, Bo3 with side decking, coach, review. See README.md.
 * Importing this module registers the Checkride Bo3 hook with the curriculum.
 */
import { registerDuelHooks } from './checkride';
import './routes';

export { DuelScreen } from './ui/DuelScreen';
export { MatchView } from './ui/MatchView';
export { DuelView } from './ui/DuelView';
export { ReviewPanel, LpChart } from './ui/ReviewPanel';
export { SideDeckEditor } from './ui/SideDeckEditor';
export { startCheckrideBo3, runCheckrideBo3, reportCheckride, registerDuelHooks, type CheckrideResult } from './checkride';
export { createDuel, advance, stepAI, userCommand, userAnswer, undo, concede, replayDuel, needsUser, autoUserCommand, type DuelConfig, type DuelSession, type AutoPass } from './session';
export { startMatch, chooseTurnOrder, confirmSide, beginGame, recordGame, nextGameConfig, playHeadless, playMatchHeadless, score, wins, type MatchState, type MatchGame } from './match';
export { suggestedSide, sideErrors, sideWarnings, applyPlan, type SidePlanIds } from './sides';
export { reviewDuel, lpTimeline, replayLog, type DuelReview } from './review';
export { answersFor, coachHint, turnHints, relevance } from './answers';
export { primitePilot } from './pilot';
export { matchupKnow } from './knowledge';
export { opponentInfo, allOpponents, type OppInfo } from './opponents';

registerDuelHooks();
