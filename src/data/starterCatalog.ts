import { Song } from '../types/game';
import catalogData from './catalog600.json';

/**
 * Catálogo base verificado de 605 canciones de todos los estilos
 * (Peques, Rock, Españolitos, Melendi, Hippies, RAC105, Moderna, Clásicos 70s-80s, Pop 90s-00s e Internacionales).
 * Todos los `youtubeId` están verificados vía YouTube oEmbed.
 */
export const STARTER_CATALOG: Song[] = catalogData as Song[];
