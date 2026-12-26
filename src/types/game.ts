export type MusicTag =
  | 'peques'
  | 'rock'
  | 'espanolitos'
  | 'melendi'
  | 'hippies'
  | 'rac105'
  | 'moderna'
  | 'clasicos_70_80'
  | 'pop_90_00'
  | 'internacional';

export const MUSIC_TAG_LABELS: Record<MusicTag, string> = {
  peques: 'Peques y Disney',
  rock: 'Rock',
  espanolitos: 'Españolas',
  melendi: 'Pop Español / Melendi',
  hippies: 'Clásicos 60s-70s / Hippies',
  rac105: 'RAC105 / Català y Radio',
  moderna: 'Actual (2015+)',
  clasicos_70_80: 'Clásicos 70s-80s',
  pop_90_00: 'Pop 90s-00s',
  internacional: 'Hits Internacionales',
};

export const ALL_MUSIC_TAGS = Object.keys(MUSIC_TAG_LABELS) as MusicTag[];

export const DECADES = [1960, 1970, 1980, 1990, 2000, 2010, 2020] as const;

export interface Song {
  id: string;
  title: string;
  artist: string;
  year: number;
  tags: MusicTag[];
  spotifyId?: string;
  youtubeId?: string;
}

export interface PlayerProfile {
  id: string;
  name: string;
  favoriteTags: MusicTag[];
  favoriteDecades: number[];
}

export interface Participant {
  id: string;
  name: string;
  members: PlayerProfile[];
  timeline: Song[];
  tokens: number;
  /** Últimas etiquetas jugadas por este participante/equipo (para rotación anti-repetición). */
  recentTags: MusicTag[];
  /** Índice del próximo miembro del equipo que recibe protagonismo en el turno (rotación justa). */
  memberCursor?: number;
  /** Rondas seguidas falladas (si >= 2, la siguiente canción será 100% de los gustos del equipo). */
  lossStreak?: number;
}

export type SelectionMode = 'fair' | 'mix' | 'troll';
export type AudioEngineType = 'youtube' | 'spotify' | 'demo';

export interface AppSettings {
  audioEngine: AudioEngineType;
  spotifyClientId: string;
  useFaceDownSensor: boolean;
  maxListens: number;
  clipDurationSec: number; // 0 = completa, 30, 45
}

export const DEFAULT_SETTINGS: AppSettings = {
  audioEngine: 'youtube',
  spotifyClientId: '',
  useFaceDownSensor: false,
  maxListens: 2,
  clipDurationSec: 45,
};

export interface MatchConfig {
  cardsToWin: number;
  initialCards: number;
  initialTokens: number;
  maxTokens: number;
  selectionMode: SelectionMode;
  affinityRatio: number; // 0.7 = 70/30
  maxListens: number;
  clipDurationSec: number;
  useFaceDownSensor: boolean;
}

export const DEFAULT_MATCH_CONFIG: MatchConfig = {
  cardsToWin: 10,
  initialCards: 1,
  initialTokens: 3,
  maxTokens: 5,
  selectionMode: 'fair',
  affinityRatio: 0.7,
  maxListens: 2,
  clipDurationSec: 45,
  useFaceDownSensor: false,
};

export interface Bet {
  challengerId: string;
  gapIndex: number;
}

export type TurnPhase =
  | 'TURN_INTRO'
  | 'LISTENING'
  | 'GUESS_CHECK'
  | 'TIMELINE_PLACEMENT'
  | 'BETTING'
  | 'REVEAL'
  | 'VICTORY';

export interface TurnResolution {
  activeCorrect: boolean;
  winnerId: string | null; // null si nadie acertó y se descarta
  stolenByChallenger: boolean;
  insertedAtGap: number | null;
  failedGuess?: boolean;
  song: Song;
}

export interface GameState {
  config: MatchConfig;
  participants: Participant[];
  activeIndex: number;
  phase: TurnPhase;
  usedSongIds: string[];
  currentSong: Song | null;
  listensUsed: number;
  activeGapIndex: number | null;
  bets: Bet[];
  /** Cola ordenada de IDs de grupos/jugadores elegibles para responder SÍ/NO en BETTING. */
  bettingQueue: string[];
  /** Índice actual dentro de bettingQueue. */
  bettingCursor: number;
  /** Si el grupo actual de bettingQueue ha pulsado "SÍ, quiero apostar" y está eligiendo hueco. */
  bettingPickingGap: boolean;
  resolution: TurnResolution | null;
  titleArtistBonusAwarded: boolean;
  matchWinnerId: string | null;
  turnNumber: number;
}
