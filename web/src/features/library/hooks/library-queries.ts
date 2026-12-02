import { keepPreviousData, queryOptions, useQuery } from '@tanstack/react-query';
import { api, unwrap, type LibraryItem, type LibraryStatus } from '@/shared/api/client';
import { useSession } from '@/shared/session/use-session';
import type { LibraryKind } from '../statuses';

export const LIBRARY_PAGE_SIZE = 10;

export interface LibraryFilters {
  status?: LibraryStatus;
  kind?: LibraryKind;
  page: number;
}

export const libraryQuery = ({ status, kind, page }: LibraryFilters) =>
  queryOptions({
    queryKey: ['library', 'list', { status, kind, page }],
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/library', {
          params: {
            query: {
              page,
              pageSize: LIBRARY_PAGE_SIZE,
              ...(status && { status }),
              ...(kind && { kind }),
            },
          },
        }),
      ),
    placeholderData: keepPreviousData,
  });

const INDEX_PAGE_SIZE = 50;

/**
 * Biblioteca inteira, por `itemKey`, para os detalhes mostrarem o estado do item.
 * O contrato não tem rota de um item só; `ItemSummary` traz só `inLibrary`, sem o estado.
 */
export const libraryIndexQuery = () =>
  queryOptions({
    queryKey: ['library', 'index'],
    queryFn: async () => {
      const entries = new Map<string, LibraryItem>();
      for (let page = 1; ; page += 1) {
        const data = await unwrap(
          api.GET('/api/v1/library', { params: { query: { page, pageSize: INDEX_PAGE_SIZE } } }),
        );
        for (const item of data.items) entries.set(item.itemKey, item);
        if (page * INDEX_PAGE_SIZE >= data.total || data.items.length === 0) return entries;
      }
    },
  });

/** O item na biblioteca de quem está logado; `undefined` se não está ou sem sessão. */
export function useLibraryEntry(itemKey: string) {
  const { user } = useSession();
  const index = useQuery({ ...libraryIndexQuery(), enabled: !!user });
  return { entry: index.data?.get(itemKey), isLoading: !!user && index.isPending };
}
