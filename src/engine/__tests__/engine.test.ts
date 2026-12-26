import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MATCH_CONFIG,
  Participant,
  PlayerProfile,
  Song,
} from '../../types/game';
import { computeSongWeight, selectNextSong } from '../songSelector';
import {
  applyTitleArtistBonus,
  canPlaceBet,
  insertIntoTimeline,
  isPlacementValid,
  resolveTurnOutcome,
} from '../rules';
import { createInitialGameState, gameReducer } from '../gameReducer';
import { parseImportedSongs } from '../catalogImport';
import { STARTER_CATALOG } from '../../data/starterCatalog';
import { sampleChorusStartSecond } from '../../audio/youtubeProvider';
import { isVersionNewer } from '../../services/updater';

const mockCatalog: Song[] = [
  { id: '1', title: 'Rock 1', artist: 'A', year: 1985, tags: ['rock'], spotifyId: 'sp1', youtubeId: 'yt1' },
  { id: '2', title: 'Rock 2', artist: 'B', year: 1991, tags: ['rock'], spotifyId: 'sp2', youtubeId: 'yt2' },
  { id: '3', title: 'Moderna 1', artist: 'C', year: 2022, tags: ['moderna'], spotifyId: 'sp3', youtubeId: 'yt3' },
  { id: '4', title: 'Moderna 2', artist: 'D', year: 2023, tags: ['moderna'], spotifyId: 'sp4', youtubeId: 'yt4' },
  { id: '5', title: 'Hippie 1', artist: 'E', year: 1969, tags: ['hippies'], spotifyId: 'sp5', youtubeId: 'yt5' },
  { id: '6', title: 'Hippie 2', artist: 'F', year: 1971, tags: ['hippies'], spotifyId: 'sp6', youtubeId: 'yt6' },
  { id: '7', title: 'Peque 1', artist: 'G', year: 2013, tags: ['peques'], spotifyId: 'sp7', youtubeId: 'yt7' },
  { id: '8', title: 'RAC 1', artist: 'H', year: 2008, tags: ['rac105'], spotifyId: 'sp8', youtubeId: 'yt8' },
];

const manolo: PlayerProfile = {
  id: 'm1',
  name: 'Manolo',
  favoriteTags: ['hippies'],
  favoriteDecades: [1960, 1970],
};

const joven: PlayerProfile = {
  id: 'j1',
  name: 'Laura',
  favoriteTags: ['moderna'],
  favoriteDecades: [2020],
};

const rockero: PlayerProfile = {
  id: 'r1',
  name: 'Alex',
  favoriteTags: ['rock'],
  favoriteDecades: [1980, 1990],
};

describe('songSelector — 70/30, modo troleo y rotación de equipo', () => {
  it('respeta la regla 70/30 en modo fair', () => {
    const p: Participant = {
      id: 'p1',
      name: 'Manolo',
      members: [manolo],
      timeline: [],
      tokens: 3,
      recentTags: [],
    };

    // rng < 0.7 -> afinidad (hippies)
    const affinitySong = selectNextSong({
      catalog: mockCatalog,
      usedSongIds: [],
      participant: p,
      mode: 'fair',
      affinityRatio: 0.7,
      rng: () => 0.1,
    });
    expect(affinitySong?.tags).toContain('hippies');

    // rng >= 0.7 -> fuera de afinidad
    const surpriseSong = selectNextSong({
      catalog: mockCatalog,
      usedSongIds: [],
      participant: p,
      mode: 'fair',
      affinityRatio: 0.7,
      rng: () => 0.75,
    });
    expect(surpriseSong?.tags).not.toContain('hippies');
  });

  it('invierte la afinidad en modo troll', () => {
    const p: Participant = {
      id: 'p1',
      name: 'Manolo',
      members: [manolo],
      timeline: [],
      tokens: 3,
      recentTags: [],
    };

    const trolledSong = selectNextSong({
      catalog: mockCatalog,
      usedSongIds: [],
      participant: p,
      mode: 'troll',
      affinityRatio: 0.7,
      rng: () => 0.1,
    });
    expect(trolledSong?.tags).not.toContain('hippies');
  });

  it('penaliza fuertemente el estilo recién jugado en un equipo para rotar entre miembros', () => {
    const team: Participant = {
      id: 't1',
      name: 'Equipo Mix',
      members: [rockero, joven],
      timeline: [],
      tokens: 3,
      recentTags: ['rock'],
    };

    const rockWeight = computeSongWeight(mockCatalog[0], team);
    const modernaWeight = computeSongWeight(mockCatalog[2], team);
    expect(modernaWeight).toBeGreaterThan(rockWeight * 5);
  });

  it('rota por miembro del equipo aunque un estilo tenga muchas más canciones que otro', () => {
    const bigCatalog: Song[] = [
      { id: 'pq1', title: 'Frozen', artist: 'Disney', year: 2013, tags: ['peques'] },
      ...Array.from({ length: 40 }, (_, i) => ({
        id: `mel-${i}`,
        title: `Melendi ${i}`,
        artist: 'Melendi',
        year: 2005,
        tags: ['melendi', 'espanolitos'] as Song['tags'],
      })),
    ];

    const peque: PlayerProfile = {
      id: 'pq',
      name: 'Leo',
      favoriteTags: ['peques'],
      favoriteDecades: [],
    };
    const melendier: PlayerProfile = {
      id: 'ml',
      name: 'Juan',
      favoriteTags: ['melendi', 'espanolitos'],
      favoriteDecades: [],
    };

    // Turno con memberCursor = 0 -> toca Leo (peques) pese a que Melendi tiene 40x más canciones
    const turn1 = selectNextSong({
      catalog: bigCatalog,
      usedSongIds: [],
      participant: {
        id: 'team1',
        name: 'Equipo',
        members: [peque, melendier],
        timeline: [],
        tokens: 3,
        recentTags: [],
        memberCursor: 0,
      },
      mode: 'fair',
      affinityRatio: 0.7,
      rng: () => 0.1,
    });
    expect(turn1?.tags).toContain('peques');

    // Turno con memberCursor = 1 -> toca Juan (melendi/espanolitos)
    const turn2 = selectNextSong({
      catalog: bigCatalog,
      usedSongIds: ['pq1'],
      participant: {
        id: 'team1',
        name: 'Equipo',
        members: [peque, melendier],
        timeline: [],
        tokens: 3,
        recentTags: ['peques'],
        memberCursor: 1,
      },
      mode: 'fair',
      affinityRatio: 0.7,
      rng: () => 0.1,
    });
    expect(turn2?.tags).toContain('melendi');
  });

  it('nunca devuelve una canción ya usada', () => {
    const p: Participant = {
      id: 'p1',
      name: 'Manolo',
      members: [manolo],
      timeline: [],
      tokens: 3,
      recentTags: [],
    };
    const used = mockCatalog.slice(0, 7).map((s) => s.id);
    const last = selectNextSong({
      catalog: mockCatalog,
      usedSongIds: used,
      participant: p,
      mode: 'fair',
    });
    expect(last?.id).toBe('8');
  });
});

describe('rules — timeline, empates de año, apuestas y robo de cartas', () => {
  const timeline: Song[] = [
    { id: 'a', title: 'T1', artist: 'A', year: 1980, tags: ['rock'] },
    { id: 'b', title: 'T2', artist: 'B', year: 2000, tags: ['rock'] },
  ];

  it('valida colocación antes, en medio, después y empates de año en ambos lados', () => {
    expect(isPlacementValid(timeline, 0, 1975)).toBe(true);
    expect(isPlacementValid(timeline, 0, 1980)).toBe(true);
    expect(isPlacementValid(timeline, 1, 1980)).toBe(true);
    expect(isPlacementValid(timeline, 1, 1990)).toBe(true);
    expect(isPlacementValid(timeline, 1, 2000)).toBe(true);
    expect(isPlacementValid(timeline, 2, 2000)).toBe(true);
    expect(isPlacementValid(timeline, 2, 2015)).toBe(true);
    expect(isPlacementValid(timeline, 0, 1995)).toBe(false);
    expect(isPlacementValid(timeline, 2, 1995)).toBe(false);
  });

  it('bloquea apuestas en hueco activo, hueco repetido o sin fichas', () => {
    const challenger: Participant = {
      id: 'c1',
      name: 'Retador',
      members: [joven],
      timeline: [],
      tokens: 1,
      recentTags: [],
    };

    expect(
      canPlaceBet({
        activeParticipantId: 'p1',
        challenger,
        activeGapIndex: 1,
        existingBets: [],
        desiredGapIndex: 1,
        timelineLength: 2,
      }).ok
    ).toBe(false);

    expect(
      canPlaceBet({
        activeParticipantId: 'p1',
        challenger,
        activeGapIndex: 1,
        existingBets: [{ challengerId: 'c2', gapIndex: 0 }],
        desiredGapIndex: 0,
        timelineLength: 2,
      }).ok
    ).toBe(false);

    expect(
      canPlaceBet({
        activeParticipantId: 'p1',
        challenger: { ...challenger, tokens: 0 },
        activeGapIndex: 1,
        existingBets: [],
        desiredGapIndex: 2,
        timelineLength: 2,
      }).ok
    ).toBe(false);

    expect(
      canPlaceBet({
        activeParticipantId: 'p1',
        challenger,
        activeGapIndex: 1,
        existingBets: [],
        desiredGapIndex: 2,
        timelineLength: 2,
      }).ok
    ).toBe(true);
  });

  it('permite robar la carta si el jugador activo falla y un apostante acierta', () => {
    const active: Participant = {
      id: 'p1',
      name: 'Activo',
      members: [manolo],
      timeline,
      tokens: 3,
      recentTags: [],
    };
    const song2015: Song = { id: 'x', title: 'Hit', artist: 'Z', year: 2015, tags: ['moderna'] };

    const outcome = resolveTurnOutcome({
      activeParticipant: active,
      activeGapIndex: 0,
      bets: [
        { challengerId: 'c1', gapIndex: 1 },
        { challengerId: 'c2', gapIndex: 2 },
      ],
      song: song2015,
    });

    expect(outcome.activeCorrect).toBe(false);
    expect(outcome.stolenByChallenger).toBe(true);
    expect(outcome.winnerId).toBe('c2');
  });

  it('respeta el tope máximo de 5 fichas con el bonus de título y artista', () => {
    expect(applyTitleArtistBonus(4, 5)).toBe(5);
    expect(applyTitleArtistBonus(5, 5)).toBe(5);
  });

  it('mantiene la timeline ordenada al insertar', () => {
    const res = insertIntoTimeline(timeline, {
      id: 'mid',
      title: 'M',
      artist: 'A',
      year: 1995,
      tags: ['rock'],
    });
    expect(res.map((s) => s.year)).toEqual([1980, 1995, 2000]);
  });
});

describe('gameReducer — nuevo flujo GuessCheck -> Timeline -> Apuestas grupo a grupo', () => {
  it('inicia con 3 fichas, permite comprobar canción con bonus +1 ficha y apostar grupo a grupo', () => {
    let state = createInitialGameState({
      config: { ...DEFAULT_MATCH_CONFIG, cardsToWin: 3, initialCards: 1 },
      participants: [
        { id: 'p1', name: 'Manolo', members: [manolo] },
        { id: 'p2', name: 'Laura', members: [joven] },
      ],
      catalog: mockCatalog,
      rng: () => 0.1,
    });

    expect(state.participants[0].tokens).toBe(3);
    expect(state.config.affinityRatio).toBe(0.7);

    state = gameReducer(state, { type: 'START_LISTENING', catalog: mockCatalog, rng: () => 0.2 });
    expect(state.phase).toBe('LISTENING');

    state = gameReducer(state, { type: 'GO_TO_GUESS_CHECK' });
    expect(state.phase).toBe('GUESS_CHECK');

    // Acierta título + artista -> +1 ficha y entra a TIMELINE_PLACEMENT
    state = gameReducer(state, { type: 'CONFIRM_SONG_GUESSED', bonusBoth: true });
    expect(state.phase).toBe('TIMELINE_PLACEMENT');
    expect(state.participants[0].tokens).toBe(4);

    state = gameReducer(state, { type: 'SELECT_ACTIVE_GAP', gapIndex: 0 });
    state = gameReducer(state, { type: 'CONFIRM_PLACEMENT' });
    expect(state.phase).toBe('BETTING');
    expect(state.bettingQueue).toEqual(['p2']);

    // Laura dice SÍ y coloca su ficha en el hueco 1 -> gasta 1 ficha y revela automáticamente
    state = gameReducer(state, { type: 'BETTING_CHOOSE_YES' });
    expect(state.bettingPickingGap).toBe(true);

    state = gameReducer(state, { type: 'PLACE_BET', challengerId: 'p2', gapIndex: 1 });
    expect(state.participants[1].tokens).toBe(2);
    expect(state.phase).toBe('REVEAL');
    expect(state.resolution).not.toBeNull();
  });

  it('si pulsa "¡Esta no me la sabía!" descarta la carta sin pasar por la línea temporal', () => {
    let state = createInitialGameState({
      config: DEFAULT_MATCH_CONFIG,
      participants: [
        { id: 'p1', name: 'Manolo', members: [manolo] },
        { id: 'p2', name: 'Laura', members: [joven] },
      ],
      catalog: mockCatalog,
    });

    state = gameReducer(state, { type: 'START_LISTENING', catalog: mockCatalog });
    state = gameReducer(state, { type: 'GO_TO_GUESS_CHECK' });
    state = gameReducer(state, { type: 'FAIL_SONG_GUESS' });
    expect(state.phase).toBe('REVEAL');
    expect(state.resolution?.failedGuess).toBe(true);
    expect(state.resolution?.winnerId).toBeNull();
  });

  it('permite comprar carta gratis gastando 3 fichas', () => {
    let state = createInitialGameState({
      config: { ...DEFAULT_MATCH_CONFIG, cardsToWin: 10, initialCards: 1, initialTokens: 3 },
      participants: [{ id: 'p1', name: 'Manolo', members: [manolo] }],
      catalog: mockCatalog,
    });

    state = gameReducer(state, { type: 'BUY_FREE_CARD', catalog: mockCatalog });
    expect(state.participants[0].tokens).toBe(0);
    expect(state.participants[0].timeline).toHaveLength(2);
  });
});

describe('catalogImport — CSV y JSON', () => {
  it('importa canciones desde CSV extrayendo IDs de URLs de Spotify y YouTube', () => {
    const csv = `title,artist,year,tags,spotifyId,youtubeId
Boig per tu,Sau,1990,rac105|rock,https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC,https://youtu.be/dQw4w9WgXcQ`;
    const { songs, errors } = parseImportedSongs(csv);
    expect(errors).toHaveLength(0);
    expect(songs).toHaveLength(1);
    expect(songs[0].spotifyId).toBe('4uLU6hMCjMI75M1A2tKUQC');
    expect(songs[0].youtubeId).toBe('dQw4w9WgXcQ');
    expect(songs[0].tags).toEqual(['rac105', 'rock']);
  });
});

describe('catálogo 600+ canciones y campana de Gauss de estribillo', () => {
  it('incluye al menos 600 canciones únicas con youtubeId y etiquetas válidas', () => {
    expect(STARTER_CATALOG.length).toBeGreaterThanOrEqual(600);
    const ids = new Set(STARTER_CATALOG.map((s) => s.id));
    expect(ids.size).toBe(STARTER_CATALOG.length);
    for (const s of STARTER_CATALOG) {
      expect(s.youtubeId).toBeTruthy();
      expect(s.tags.length).toBeGreaterThan(0);
      expect(s.year).toBeGreaterThanOrEqual(1950);
    }
  });

  it('muestrea inicios en la zona del estribillo (42s - 78s) con media cercana a ~58s', () => {
    let sum = 0;
    const N = 200;
    for (let i = 0; i < N; i++) {
      const sec = sampleChorusStartSecond();
      expect(sec).toBeGreaterThanOrEqual(42);
      expect(sec).toBeLessThanOrEqual(78);
      sum += sec;
    }
    const mean = sum / N;
    expect(mean).toBeGreaterThan(52);
    expect(mean).toBeLessThan(64);
  });

  it('detecta correctamente versiones nuevas de GitHub Releases', () => {
    expect(isVersionNewer('1.0.3', '1.0.2')).toBe(true);
    expect(isVersionNewer('v1.1.0', '1.0.9')).toBe(true);
    expect(isVersionNewer('v1.0.2', '1.0.2')).toBe(false);
    expect(isVersionNewer('1.0.1', '1.0.2')).toBe(false);
  });

  it('fuerza 100% afinidad cuando un grupo acumula 2 rondas seguidas falladas', () => {
    const team: Participant = {
      id: 't-loss',
      name: 'Equipo Rescate',
      members: [
        { id: 'm1', name: 'Leo', favoriteTags: ['peques'], favoriteDecades: [] },
        { id: 'm2', name: 'Juan', favoriteTags: ['melendi'], favoriteDecades: [] },
      ],
      timeline: [],
      tokens: 3,
      recentTags: [],
      memberCursor: 0,
      lossStreak: 2,
    };

    // Incluso con rng = 0.99 (que normalmente caería en el 30% aleatorio), sale de sus gustos
    for (let i = 0; i < 50; i++) {
      const r = i / 50;
      const pick = selectNextSong({
        catalog: STARTER_CATALOG,
        usedSongIds: [],
        participant: { ...team, memberCursor: i % 2 },
        mode: 'fair',
        affinityRatio: 0.7,
        rng: () => r,
      });
      expect(pick).not.toBeNull();
      const expectedTag = i % 2 === 0 ? 'peques' : 'melendi';
      expect(pick!.tags).toContain(expectedTag);
    }
  });

  it('mantiene equilibrio real entre los 3 miembros de un equipo sobre el catálogo de 605 canciones', () => {
    const teamMembers: PlayerProfile[] = [
      { id: 'a', name: 'Peque', favoriteTags: ['peques'], favoriteDecades: [] },
      { id: 'b', name: 'Melendi', favoriteTags: ['melendi'], favoriteDecades: [] },
      { id: 'c', name: 'Rock', favoriteTags: ['rock'], favoriteDecades: [] },
    ];
    const counts = { peques: 0, melendi: 0, rock: 0 };
    const used: string[] = [];

    for (let turn = 0; turn < 60; turn++) {
      const cursor = turn % 3;
      const song = selectNextSong({
        catalog: STARTER_CATALOG,
        usedSongIds: used,
        participant: {
          id: 'team3',
          name: 'Familia',
          members: teamMembers,
          timeline: [],
          tokens: 3,
          recentTags: [],
          memberCursor: cursor,
        },
        mode: 'fair',
        affinityRatio: 0.7,
        rng: () => 0.2, // siempre dentro del 70% de afinidad
      });
      expect(song).not.toBeNull();
      used.push(song!.id);
      if (cursor === 0 && song!.tags.includes('peques')) counts.peques++;
      if (cursor === 1 && song!.tags.includes('melendi')) counts.melendi++;
      if (cursor === 2 && song!.tags.includes('rock')) counts.rock++;
    }

    // Cada miembro tuvo exactamente 20/20 turnos garantizados pese a la enorme diferencia de tamaño entre estilos
    expect(counts.peques).toBe(20);
    expect(counts.melendi).toBe(20);
    expect(counts.rock).toBe(20);
  });

  it('incrementa lossStreak al fallar y permite cambiar canción gratis sin gastar fichas', () => {
    let state = createInitialGameState({
      config: DEFAULT_MATCH_CONFIG,
      participants: [{ id: 'p1', name: 'Equipo 1', members: [manolo] }],
      catalog: mockCatalog,
    });

    state = gameReducer(state, { type: 'START_LISTENING', catalog: mockCatalog });
    const firstSongId = state.currentSong!.id;
    state = gameReducer(state, { type: 'SKIP_SONG_FREE', catalog: mockCatalog });
    expect(state.currentSong!.id).not.toBe(firstSongId);
    expect(state.participants[0].tokens).toBe(3); // no gastó ficha
    expect(state.listensUsed).toBe(0);

    // Fallar 2 veces seguidas
    state = gameReducer(state, { type: 'GO_TO_GUESS_CHECK' });
    state = gameReducer(state, { type: 'FAIL_SONG_GUESS' });
    expect(state.participants[0].lossStreak).toBe(1);

    state = gameReducer(state, { type: 'NEXT_TURN' });
    state = gameReducer(state, { type: 'START_LISTENING', catalog: mockCatalog });
    state = gameReducer(state, { type: 'GO_TO_GUESS_CHECK' });
    state = gameReducer(state, { type: 'FAIL_SONG_GUESS' });
    expect(state.participants[0].lossStreak).toBe(2);
  });
});
