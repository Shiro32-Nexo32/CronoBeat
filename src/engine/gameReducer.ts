import {
  AudioEngineType,
  GameState,
  MatchConfig,
  Participant,
  Song,
} from '../types/game';
import {
  applyTitleArtistBonus,
  canPlaceBet,
  insertIntoTimeline,
  resolveTurnOutcome,
} from './rules';
import { pickPrimaryTagForHistory, selectNextSong } from './songSelector';

export interface CreateMatchParams {
  config: MatchConfig;
  participants: Omit<Participant, 'timeline' | 'tokens' | 'recentTags'>[];
  catalog: Song[];
  audioEngine?: AudioEngineType;
  rng?: () => number;
}

export function createInitialGameState(params: CreateMatchParams): GameState {
  const { config, participants, catalog, audioEngine, rng = Math.random } = params;

  const usedSongIds: string[] = [];
  const initialized: Participant[] = participants.map((p) => {
    const tempParticipant: Participant = {
      ...p,
      timeline: [],
      tokens: config.initialTokens,
      recentTags: [],
      memberCursor: 0,
      lossStreak: 0,
    };

    for (let i = 0; i < config.initialCards; i++) {
      const starter = selectNextSong({
        catalog,
        usedSongIds,
        participant: tempParticipant,
        mode: 'mix',
        audioEngine,
        rng,
      });
      if (starter) {
        usedSongIds.push(starter.id);
        tempParticipant.timeline = insertIntoTimeline(
          tempParticipant.timeline,
          starter
        );
      }
    }

    return tempParticipant;
  });

  return {
    config,
    participants: initialized,
    activeIndex: 0,
    phase: 'TURN_INTRO',
    usedSongIds,
    currentSong: null,
    listensUsed: 0,
    activeGapIndex: null,
    bets: [],
    bettingQueue: [],
    bettingCursor: 0,
    bettingPickingGap: false,
    resolution: null,
    titleArtistBonusAwarded: false,
    matchWinnerId: null,
    turnNumber: 1,
  };
}

export type GameAction =
  | {
      type: 'START_LISTENING';
      catalog: Song[];
      audioEngine?: AudioEngineType;
      rng?: () => number;
    }
  | { type: 'INCREMENT_LISTEN' }
  | {
      type: 'SKIP_SONG_WITH_TOKEN';
      catalog: Song[];
      audioEngine?: AudioEngineType;
      rng?: () => number;
    }
  | {
      type: 'SKIP_SONG_FREE';
      catalog: Song[];
      audioEngine?: AudioEngineType;
      rng?: () => number;
    }
  | {
      type: 'BUY_FREE_CARD';
      catalog: Song[];
      audioEngine?: AudioEngineType;
      rng?: () => number;
    }
  | { type: 'GO_TO_GUESS_CHECK' }
  | { type: 'CONFIRM_SONG_GUESSED'; bonusBoth: boolean }
  | { type: 'FAIL_SONG_GUESS' }
  | { type: 'SELECT_ACTIVE_GAP'; gapIndex: number }
  | { type: 'CONFIRM_PLACEMENT' }
  | { type: 'BETTING_CHOOSE_YES' }
  | { type: 'BETTING_CHOOSE_NO' }
  | { type: 'PLACE_BET'; challengerId: string; gapIndex: number }
  | { type: 'REVEAL_CARD' }
  | { type: 'NEXT_TURN' };

function buildBettingQueue(participants: Participant[], activeIndex: number): string[] {
  const queue: string[] = [];
  const total = participants.length;
  for (let offset = 1; offset < total; offset++) {
    const idx = (activeIndex + offset) % total;
    if (participants[idx].tokens >= 1) {
      queue.push(participants[idx].id);
    }
  }
  return queue;
}

function advanceBettingOrReveal(state: GameState): GameState {
  const nextCursor = state.bettingCursor + 1;
  if (nextCursor >= state.bettingQueue.length) {
    return gameReducer(
      { ...state, bettingCursor: nextCursor, bettingPickingGap: false },
      { type: 'REVEAL_CARD' }
    );
  }
  return {
    ...state,
    bettingCursor: nextCursor,
    bettingPickingGap: false,
  };
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  const active = state.participants[state.activeIndex];

  switch (action.type) {
    case 'BUY_FREE_CARD': {
      if (state.phase !== 'TURN_INTRO' || active.tokens < 3) return state;
      const freeSong = selectNextSong({
        catalog: action.catalog,
        usedSongIds: state.usedSongIds,
        participant: active,
        mode: state.config.selectionMode,
        affinityRatio: state.config.affinityRatio,
        audioEngine: action.audioEngine,
        rng: action.rng,
      });
      if (!freeSong) return state;

      const updatedTimeline = insertIntoTimeline(active.timeline, freeSong);
      const updatedParticipants = state.participants.map((p, idx) =>
        idx === state.activeIndex
          ? { ...p, tokens: p.tokens - 3, timeline: updatedTimeline }
          : p
      );
      const won = updatedTimeline.length >= state.config.cardsToWin;

      return {
        ...state,
        participants: updatedParticipants,
        usedSongIds: [...state.usedSongIds, freeSong.id],
        phase: won ? 'VICTORY' : state.phase,
        matchWinnerId: won ? active.id : state.matchWinnerId,
      };
    }

    case 'START_LISTENING': {
      if (state.phase !== 'TURN_INTRO') return state;
      const song = selectNextSong({
        catalog: action.catalog,
        usedSongIds: state.usedSongIds,
        participant: active,
        mode: state.config.selectionMode,
        affinityRatio: state.config.affinityRatio,
        audioEngine: action.audioEngine,
        rng: action.rng,
      });
      if (!song) return state;

      const tag = pickPrimaryTagForHistory(song, active);
      const updatedParticipants = state.participants.map((p, idx) =>
        idx === state.activeIndex
          ? {
              ...p,
              recentTags: tag ? [...p.recentTags.slice(-3), tag] : p.recentTags,
              memberCursor:
                p.members.length > 1
                  ? ((p.memberCursor ?? 0) + 1) % p.members.length
                  : 0,
            }
          : p
      );

      return {
        ...state,
        participants: updatedParticipants,
        usedSongIds: [...state.usedSongIds, song.id],
        currentSong: song,
        listensUsed: 0,
        activeGapIndex: null,
        bets: [],
        bettingQueue: [],
        bettingCursor: 0,
        bettingPickingGap: false,
        resolution: null,
        titleArtistBonusAwarded: false,
        phase: 'LISTENING',
      };
    }

    case 'INCREMENT_LISTEN': {
      if (state.phase !== 'LISTENING') return state;
      if (state.listensUsed >= state.config.maxListens) return state;
      return {
        ...state,
        listensUsed: state.listensUsed + 1,
      };
    }

    case 'SKIP_SONG_WITH_TOKEN': {
      if (state.phase !== 'LISTENING' || active.tokens < 1) return state;
      const replacement = selectNextSong({
        catalog: action.catalog,
        usedSongIds: state.usedSongIds,
        participant: active,
        mode: state.config.selectionMode,
        affinityRatio: state.config.affinityRatio,
        audioEngine: action.audioEngine,
        rng: action.rng,
      });
      if (!replacement) return state;

      const updatedParticipants = state.participants.map((p, idx) =>
        idx === state.activeIndex ? { ...p, tokens: p.tokens - 1 } : p
      );

      return {
        ...state,
        participants: updatedParticipants,
        usedSongIds: [...state.usedSongIds, replacement.id],
        currentSong: replacement,
        listensUsed: 0,
      };
    }

    case 'GO_TO_GUESS_CHECK': {
      if (state.phase !== 'LISTENING') return state;
      return { ...state, phase: 'GUESS_CHECK' };
    }

    case 'CONFIRM_SONG_GUESSED': {
      if (state.phase !== 'GUESS_CHECK') return state;
      const updatedParticipants = action.bonusBoth
        ? state.participants.map((p, idx) =>
            idx === state.activeIndex
              ? {
                  ...p,
                  tokens: applyTitleArtistBonus(p.tokens, state.config.maxTokens),
                }
              : p
          )
        : state.participants;

      return {
        ...state,
        participants: updatedParticipants,
        titleArtistBonusAwarded: action.bonusBoth,
        phase: 'TIMELINE_PLACEMENT',
      };
    }

    case 'SKIP_SONG_FREE': {
      if (state.phase !== 'LISTENING') return state;
      const replacement = selectNextSong({
        catalog: action.catalog,
        usedSongIds: state.usedSongIds,
        participant: active,
        mode: state.config.selectionMode,
        affinityRatio: state.config.affinityRatio,
        audioEngine: action.audioEngine,
        rng: action.rng,
      });
      if (!replacement) return state;

      return {
        ...state,
        usedSongIds: [...state.usedSongIds, replacement.id],
        currentSong: replacement,
        listensUsed: 0,
      };
    }

    case 'FAIL_SONG_GUESS': {
      if (state.phase !== 'GUESS_CHECK' || !state.currentSong) return state;
      const updatedParticipants = state.participants.map((p, idx) =>
        idx === state.activeIndex
          ? { ...p, lossStreak: (p.lossStreak ?? 0) + 1 }
          : p
      );
      return {
        ...state,
        participants: updatedParticipants,
        resolution: {
          activeCorrect: false,
          winnerId: null,
          stolenByChallenger: false,
          insertedAtGap: null,
          failedGuess: true,
          song: state.currentSong,
        },
        phase: 'REVEAL',
      };
    }

    case 'SELECT_ACTIVE_GAP': {
      if (state.phase !== 'TIMELINE_PLACEMENT') return state;
      return { ...state, activeGapIndex: action.gapIndex };
    }

    case 'CONFIRM_PLACEMENT': {
      if (
        state.phase !== 'TIMELINE_PLACEMENT' ||
        state.activeGapIndex === null
      ) {
        return state;
      }
      const queue = buildBettingQueue(state.participants, state.activeIndex);
      if (queue.length === 0) {
        return gameReducer(
          { ...state, phase: 'BETTING', bettingQueue: [], bettingCursor: 0 },
          { type: 'REVEAL_CARD' }
        );
      }
      return {
        ...state,
        phase: 'BETTING',
        bettingQueue: queue,
        bettingCursor: 0,
        bettingPickingGap: false,
      };
    }

    case 'BETTING_CHOOSE_YES': {
      if (state.phase !== 'BETTING') return state;
      return { ...state, bettingPickingGap: true };
    }

    case 'BETTING_CHOOSE_NO': {
      if (state.phase !== 'BETTING') return state;
      return advanceBettingOrReveal(state);
    }

    case 'PLACE_BET': {
      if (state.phase !== 'BETTING' || state.activeGapIndex === null) return state;
      const challenger = state.participants.find(
        (p) => p.id === action.challengerId
      );
      if (!challenger) return state;

      const check = canPlaceBet({
        activeParticipantId: active.id,
        challenger,
        activeGapIndex: state.activeGapIndex,
        existingBets: state.bets,
        desiredGapIndex: action.gapIndex,
        timelineLength: active.timeline.length,
      });
      if (!check.ok) return state;

      const updatedParticipants = state.participants.map((p) =>
        p.id === challenger.id ? { ...p, tokens: p.tokens - 1 } : p
      );

      const nextState: GameState = {
        ...state,
        participants: updatedParticipants,
        bets: [
          ...state.bets,
          { challengerId: challenger.id, gapIndex: action.gapIndex },
        ],
      };

      return advanceBettingOrReveal(nextState);
    }

    case 'REVEAL_CARD': {
      if (
        state.phase !== 'BETTING' ||
        !state.currentSong ||
        state.activeGapIndex === null
      ) {
        return state;
      }

      const resolution = resolveTurnOutcome({
        activeParticipant: active,
        activeGapIndex: state.activeGapIndex,
        bets: state.bets,
        song: state.currentSong,
      });

      const updatedParticipants = state.participants.map((p, idx) => {
        const isActive = idx === state.activeIndex;
        const nextLossStreak = isActive
          ? resolution.activeCorrect
            ? 0
            : (p.lossStreak ?? 0) + 1
          : p.lossStreak ?? 0;

        if (p.id !== resolution.winnerId) {
          return isActive ? { ...p, lossStreak: nextLossStreak } : p;
        }
        return {
          ...p,
          lossStreak: isActive ? 0 : p.lossStreak ?? 0,
          timeline: insertIntoTimeline(
            p.timeline,
            resolution.song,
            resolution.stolenByChallenger
              ? undefined
              : resolution.insertedAtGap ?? undefined
          ),
        };
      });

      const winner = updatedParticipants.find(
        (p) => p.timeline.length >= state.config.cardsToWin
      );

      return {
        ...state,
        participants: updatedParticipants,
        resolution,
        phase: 'REVEAL',
        matchWinnerId: winner ? winner.id : null,
      };
    }

    case 'NEXT_TURN': {
      if (state.phase !== 'REVEAL') return state;
      if (state.matchWinnerId) {
        return { ...state, phase: 'VICTORY' };
      }

      return {
        ...state,
        activeIndex: (state.activeIndex + 1) % state.participants.length,
        phase: 'TURN_INTRO',
        currentSong: null,
        listensUsed: 0,
        activeGapIndex: null,
        bets: [],
        bettingQueue: [],
        bettingCursor: 0,
        bettingPickingGap: false,
        resolution: null,
        titleArtistBonusAwarded: false,
        turnNumber: state.turnNumber + 1,
      };
    }

    default:
      return state;
  }
}
