import type { ApiSchemas } from '@/shared/api/client';

export type Genre = ApiSchemas['Game']['genre'];

/** Gêneros do contrato, com o rótulo em português e o valor usado no endereço (`?genero=`). */
export const GENRES: { value: Genre; label: string; slug: string }[] = [
  { value: 'action', label: 'Ação', slug: 'acao' },
  { value: 'adventure', label: 'Aventura', slug: 'aventura' },
  { value: 'rpg', label: 'RPG', slug: 'rpg' },
  { value: 'strategy', label: 'Estratégia', slug: 'estrategia' },
  { value: 'puzzle', label: 'Quebra-cabeça', slug: 'quebra-cabeca' },
  { value: 'platformer', label: 'Plataforma', slug: 'plataforma' },
  { value: 'simulation', label: 'Simulação', slug: 'simulacao' },
  { value: 'sports', label: 'Esportes', slug: 'esportes' },
  { value: 'racing', label: 'Corrida', slug: 'corrida' },
  { value: 'horror', label: 'Terror', slug: 'terror' },
  { value: 'other', label: 'Outros', slug: 'outros' },
];

export const genreLabel = (genre: Genre) =>
  GENRES.find(({ value }) => value === genre)?.label ?? genre;

export const genreFromSlug = (slug: string | null) => GENRES.find((genre) => genre.slug === slug);
