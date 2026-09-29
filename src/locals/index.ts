/**
 * Locals Simulator (docs/PRIMITE_PLAN.md §4.8) — 5-round Swiss vs the meta, best-of-3 with side decking, top cut,
 * review. See README.md. Your matches reuse Duel Mode (src/duel).
 */
import './routes';
export { LocalsScreen } from './ui/LocalsScreen';
export {
  createTournament, startRound, finishUserMatch, updateUserMatch, simulateUserMatch, autopilotUserMatch, expectedEvent, simulateRest, startTopCut, skipTopCut, currentStandings, finalPlacements, tournamentReview, drawDeck, cutSize,
  USER_ID, type Tournament, type UserResult, type LocalsReview, type ExpectedEvent,
} from './tournament';
export { pairRound, standings, bracketSeeds, mulberry, type SwissPlayer, type SwissMatch, type Standing } from './swiss';
export { simulateMatch, gameWinP, matchWinP, DECK_POWER, PRIMITE_GAME_WIN, USER_DECK } from './sim';
export { useLocals, type PastEvent } from './store';
