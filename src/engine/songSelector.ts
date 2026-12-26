import {
  AudioEngineType,
  MusicTag,
  Participant,
  PlayerProfile,
  SelectionMode,
  Song,
} from '../types/game';

export interface SelectSongOptions {
  catalog: Song[];
  usedSongIds: string[];
  participant: Participant;
  mode: SelectionMode;
  affinityRatio?: number; // por defecto 0.7 (70/30)
  audioEngine?: AudioEngineType;
  rng?: () => number;
}

export function songDecade(year: number): number {
  return Math.floor(year / 10) * 10;
}

export function isSongCompatibleWithEngine(
  song: Song,
  engine?: AudioEngineType
): boolean {
  if (!engine || engine === 'demo') return true;
  if (engine === 'spotify') return Boolean(song.spotifyId?.trim());
  if (engine === 'youtube') return Boolean(song.youtubeId?.trim());
  return true;
}

export function getMemberPreferences(members: PlayerProfile[]): {
  tags: Set<MusicTag>;
  decades: Set<number>;
} {
  const tags = new Set<MusicTag>();
  const decades = new Set<number>();

  for (const member of members) {
    for (const tag of member.favoriteTags) tags.add(tag);
    for (const dec of member.favoriteDecades) decades.add(dec);
  }

  return { tags, decades };
}

export function getParticipantPreferences(participant: Participant): {
  tags: Set<MusicTag>;
  decades: Set<number>;
} {
  return getMemberPreferences(participant.members);
}

export function isSongInAffinity(
  song: Song,
  prefs: { tags: Set<MusicTag>; decades: Set<number> }
): boolean {
  if (prefs.tags.size === 0 && prefs.decades.size === 0) return true;
  const tagMatch = song.tags.some((t) => prefs.tags.has(t));
  const decadeMatch = prefs.decades.has(songDecade(song.year));
  return tagMatch || decadeMatch;
}

/**
 * Calcula el peso de una canción aplicando cooldown fuerte a las etiquetas recién jugadas
 * para que no se encadenen estilos repetidos.
 */
export function computeSongWeight(song: Song, participant: Participant): number {
  let weight = 1.0;
  const recent = participant.recentTags;

  if (recent.length > 0) {
    const lastTag = recent[recent.length - 1];
    const prevTag = recent.length > 1 ? recent[recent.length - 2] : null;

    if (song.tags.includes(lastTag)) {
      weight *= 0.15;
    } else if (prevTag && song.tags.includes(prevTag)) {
      weight *= 0.45;
    }
  }

  if (participant.members.length > 1 && recent.length > 0) {
    const lastTag = recent[recent.length - 1];
    const matchesFreshMember = participant.members.some(
      (m) =>
        !m.favoriteTags.includes(lastTag) &&
        song.tags.some((t) => m.favoriteTags.includes(t))
    );
    if (matchesFreshMember) {
      weight *= 1.6;
    }
  }

  return Math.max(weight, 0.05);
}

function pickWeighted(
  songs: Song[],
  participant: Participant,
  rng: () => number
): Song {
  const weights = songs.map((s) => computeSongWeight(s, participant));
  const total = weights.reduce((acc, w) => acc + w, 0);
  let target = rng() * total;

  for (let i = 0; i < songs.length; i++) {
    target -= weights[i];
    if (target <= 0) {
      return songs[i];
    }
  }
  return songs[songs.length - 1];
}

export function selectNextSong(options: SelectSongOptions): Song | null {
  const {
    catalog,
    usedSongIds,
    participant,
    mode,
    affinityRatio = 0.7,
    audioEngine,
    rng = Math.random,
  } = options;

  const usedSet = new Set(usedSongIds);
  const available = catalog.filter(
    (song) => !usedSet.has(song.id) && isSongCompatibleWithEngine(song, audioEngine)
  );

  if (available.length === 0) return null;

  const teamPrefs = getParticipantPreferences(participant);
  const allAffinityPool: Song[] = [];
  const outsidePool: Song[] = [];

  for (const song of available) {
    if (isSongInAffinity(song, teamPrefs)) {
      allAffinityPool.push(song);
    } else {
      outsidePool.push(song);
    }
  }

  // En equipos de varias personas, rotamos el protagonismo por miembro (round-robin)
  // para que un género pequeño (ej. Peques, 38 canciones) tenga exactamente las mismas
  // oportunidades que uno grande (ej. Españolas, 227 canciones).
  const forceAffinity = (participant.lossStreak ?? 0) >= 2;

  let spotlightAffinityPool = allAffinityPool;
  if (participant.members.length > 1 && (mode === 'fair' || forceAffinity)) {
    const memberIdx = (participant.memberCursor ?? 0) % participant.members.length;
    const spotlightMember = participant.members[memberIdx];
    const memberPrefs = getMemberPreferences([spotlightMember]);
    const memberPool = available.filter((s) => isSongInAffinity(s, memberPrefs));
    if (memberPool.length > 0) {
      spotlightAffinityPool = memberPool;
    }
  }

  // Racha de 2+ derrotas seguidas: garantizamos 100% una canción de sus gustos
  if (forceAffinity && spotlightAffinityPool.length > 0) {
    return pickWeighted(spotlightAffinityPool, participant, rng);
  }

  if (mode === 'mix') {
    return pickWeighted(available, participant, rng);
  }

  const roll = rng();

  if (mode === 'fair') {
    const preferAffinity = roll < affinityRatio;
    if (preferAffinity && spotlightAffinityPool.length > 0) {
      return pickWeighted(spotlightAffinityPool, participant, rng);
    }
    if (!preferAffinity && outsidePool.length > 0) {
      return pickWeighted(outsidePool, participant, rng);
    }
    return pickWeighted(
      spotlightAffinityPool.length > 0 ? spotlightAffinityPool : outsidePool,
      participant,
      rng
    );
  }

  // mode === 'troll': invierte la afinidad (70% fuera de su zona de confort)
  const preferOutside = roll < affinityRatio;
  if (preferOutside && outsidePool.length > 0) {
    return pickWeighted(outsidePool, participant, rng);
  }
  if (!preferOutside && allAffinityPool.length > 0) {
    return pickWeighted(allAffinityPool, participant, rng);
  }
  return pickWeighted(
    outsidePool.length > 0 ? outsidePool : allAffinityPool,
    participant,
    rng
  );
}

export function pickPrimaryTagForHistory(
  song: Song,
  participant: Participant
): MusicTag | null {
  if (song.tags.length === 0) return null;
  const prefs = getParticipantPreferences(participant);
  const matched = song.tags.find((t) => prefs.tags.has(t));
  return matched ?? song.tags[0];
}
