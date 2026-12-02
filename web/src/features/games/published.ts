import type { Game } from '@/shared/api/client';

/** Sem `status`, o jogo veio para quem não é o dono, então está publicado. */
export const isPublished = (game: Game) => game.status === undefined || game.status === 'published';
