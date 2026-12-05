import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { api, unwrap } from '@/shared/api/client';
import type { Genre } from '../genres';

/** Oito cartões por página, duas linhas na grade do Figma. */
export const GAMES_PAGE_SIZE = 8;

export interface CatalogFilters {
  q: string;
  genre?: Genre;
  page: number;
}

export const gamesQuery = ({ q, genre, page }: CatalogFilters) =>
  queryOptions({
    queryKey: ['games', 'list', { q, genre, page }],
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/games', {
          params: {
            query: { page, pageSize: GAMES_PAGE_SIZE, ...(q && { q }), ...(genre && { genre }) },
          },
        }),
      ),
    // Ao trocar de página ou filtro, a grade anterior fica na tela até a nova chegar.
    placeholderData: keepPreviousData,
  });

export const gameQuery = (id: string) =>
  queryOptions({
    queryKey: ['games', 'detail', id],
    queryFn: () => unwrap(api.GET('/api/v1/games/{id}', { params: { path: { id } } })),
  });

/** "Meus jogos" cabe numa página: o contrato aceita até 50 por pedido. */
export const MY_GAMES_PAGE_SIZE = 50;

export const myGamesQuery = (page: number) =>
  queryOptions({
    queryKey: ['games', 'mine', { page }],
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/me/games', { params: { query: { page, pageSize: MY_GAMES_PAGE_SIZE } } }),
      ),
    placeholderData: keepPreviousData,
  });

/** Histórico de versões do jogo, só para o dono; das mais novas às mais antigas. */
export const gameVersionsQuery = (id: string) =>
  queryOptions({
    queryKey: ['games', 'versions', id],
    queryFn: () => unwrap(api.GET('/api/v1/games/{id}/versions', { params: { path: { id } } })),
  });
