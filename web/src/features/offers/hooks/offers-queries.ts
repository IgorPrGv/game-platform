import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { api, unwrap } from '@/shared/api/client';

export type OfferSort = 'rating' | 'discount';

/** Oito cartões por página, duas linhas na grade do Figma. */
export const OFFERS_PAGE_SIZE = 8;

export const offersQuery = (sort: OfferSort, page: number) =>
  queryOptions({
    queryKey: ['offers', { sort, page }],
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/offers', {
          params: { query: { sort, page, pageSize: OFFERS_PAGE_SIZE } },
        }),
      ),
    // Ao trocar de página, a grade anterior fica na tela até a nova chegar.
    placeholderData: keepPreviousData,
  });

export const offerQuery = (steamAppID: string) =>
  queryOptions({
    queryKey: ['offers', 'detail', steamAppID],
    queryFn: () =>
      unwrap(api.GET('/api/v1/offers/{steamAppID}', { params: { path: { steamAppID } } })),
  });
