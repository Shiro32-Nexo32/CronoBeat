import { Bet, Participant, Song, TurnResolution } from '../types/game';

/**
 * Comprueba si `songYear` encaja correctamente en el hueco `gapIndex` de `timeline`.
 * `timeline` debe estar ordenada ascendentemente por año.
 * Regla oficial Hitster: si el año coincide exactamente con una carta adyacente, es válido a ambos lados.
 */
export function isPlacementValid(
  timeline: Song[],
  gapIndex: number,
  songYear: number
): boolean {
  if (gapIndex < 0 || gapIndex > timeline.length) return false;
  const prevCard = gapIndex > 0 ? timeline[gapIndex - 1] : null;
  const nextCard = gapIndex < timeline.length ? timeline[gapIndex] : null;

  if (prevCard && songYear < prevCard.year) return false;
  if (nextCard && songYear > nextCard.year) return false;
  return true;
}

/**
 * Inserta una canción en la timeline manteniendo orden cronológico ascendente.
 */
export function insertIntoTimeline(
  timeline: Song[],
  song: Song,
  gapIndex?: number
): Song[] {
  const copy = [...timeline];
  if (
    typeof gapIndex === 'number' &&
    gapIndex >= 0 &&
    gapIndex <= copy.length &&
    isPlacementValid(copy, gapIndex, song.year)
  ) {
    copy.splice(gapIndex, 0, song);
    return copy;
  }
  copy.push(song);
  return copy.sort((a, b) => a.year - b.year);
}

/**
 * Valida si un apostante puede colocar 1 ficha en `desiredGapIndex`:
 * - No puede apostar el propio jugador activo.
 * - Debe tener al menos 1 ficha.
 * - No puede haber apostado ya en este turno.
 * - No puede apostar en el mismo hueco que eligió el jugador activo.
 * - No puede apostar en un hueco ya ocupado por otro apostante.
 */
export function canPlaceBet(params: {
  activeParticipantId: string;
  challenger: Participant;
  activeGapIndex: number;
  existingBets: Bet[];
  desiredGapIndex: number;
  timelineLength: number;
}): { ok: boolean; reason?: string } {
  const {
    activeParticipantId,
    challenger,
    activeGapIndex,
    existingBets,
    desiredGapIndex,
    timelineLength,
  } = params;

  if (challenger.id === activeParticipantId) {
    return { ok: false, reason: 'El jugador activo no puede apostar en su propio turno.' };
  }
  if (challenger.tokens < 1) {
    return { ok: false, reason: 'No tiene fichas suficientes para apostar.' };
  }
  if (desiredGapIndex < 0 || desiredGapIndex > timelineLength) {
    return { ok: false, reason: 'Hueco fuera de rango.' };
  }
  if (desiredGapIndex === activeGapIndex) {
    return { ok: false, reason: 'No se puede apostar en el mismo hueco que el jugador activo.' };
  }
  if (existingBets.some((b) => b.challengerId === challenger.id)) {
    return { ok: false, reason: 'Este jugador/equipo ya ha apostado en este turno.' };
  }
  if (existingBets.some((b) => b.gapIndex === desiredGapIndex)) {
    return { ok: false, reason: 'Ese hueco ya está ocupado por otro apostante.' };
  }

  return { ok: true };
}

/**
 * Resuelve el turno según las reglas oficiales de Hitster:
 * - Si el jugador activo acertó su hueco, se queda la carta (las fichas apostadas se descartan).
 * - Si falló, el primer apostante cuyo hueco sea válido en la timeline del activo roba la carta
 *   y la añade a su propia timeline (ordenada por año).
 * - Si nadie acertó, la carta se descarta.
 */
export function resolveTurnOutcome(params: {
  activeParticipant: Participant;
  activeGapIndex: number;
  bets: Bet[];
  song: Song;
}): TurnResolution {
  const { activeParticipant, activeGapIndex, bets, song } = params;

  const activeCorrect = isPlacementValid(
    activeParticipant.timeline,
    activeGapIndex,
    song.year
  );

  if (activeCorrect) {
    return {
      activeCorrect: true,
      winnerId: activeParticipant.id,
      stolenByChallenger: false,
      insertedAtGap: activeGapIndex,
      song,
    };
  }

  for (const bet of bets) {
    if (isPlacementValid(activeParticipant.timeline, bet.gapIndex, song.year)) {
      return {
        activeCorrect: false,
        winnerId: bet.challengerId,
        stolenByChallenger: true,
        insertedAtGap: bet.gapIndex,
        song,
      };
    }
  }

  return {
    activeCorrect: false,
    winnerId: null,
    stolenByChallenger: false,
    insertedAtGap: null,
    song,
  };
}

export function applyTitleArtistBonus(
  currentTokens: number,
  maxTokens: number
): number {
  return Math.min(currentTokens + 1, maxTokens);
}
