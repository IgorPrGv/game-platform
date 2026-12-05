import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';
import { api, unwrap } from '@/shared/api/client';

export const COMMENTS_PAGE_SIZE = 10;

/** Tudo o que é do item (resumo e comentários) fica sob esta chave. */
export const itemKeyPrefix = (itemKey: string) => ['items', itemKey] as const;

/** Gostei, não gostei, comentários e, com sessão, o voto de quem está logado. */
export const itemSummaryQuery = (itemKey: string) =>
  queryOptions({
    queryKey: [...itemKeyPrefix(itemKey), 'summary'],
    queryFn: () =>
      unwrap(api.GET('/api/v1/items/{itemKey}/summary', { params: { path: { itemKey } } })),
  });

/** Comentários principais, do mais novo ao mais antigo; "Carregar mais" busca a página seguinte. */
export const commentsQuery = (itemKey: string) =>
  infiniteQueryOptions({
    queryKey: [...itemKeyPrefix(itemKey), 'comments'],
    queryFn: ({ pageParam }) =>
      unwrap(
        api.GET('/api/v1/items/{itemKey}/comments', {
          params: { path: { itemKey }, query: { page: pageParam, pageSize: COMMENTS_PAGE_SIZE } },
        }),
      ),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page * last.pageSize < last.total ? last.page + 1 : undefined,
  });

export const REPLIES_PAGE_SIZE = 10;

/** Respostas de um comentário, do mais antigo ao mais novo; ficam sob a chave do item. */
export const repliesQuery = (itemKey: string, commentId: string) =>
  infiniteQueryOptions({
    queryKey: [...itemKeyPrefix(itemKey), 'replies', commentId],
    queryFn: ({ pageParam }) =>
      unwrap(
        api.GET('/api/v1/comments/{id}/replies', {
          params: {
            path: { id: commentId },
            query: { page: pageParam, pageSize: REPLIES_PAGE_SIZE },
          },
        }),
      ),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page * last.pageSize < last.total ? last.page + 1 : undefined,
  });
