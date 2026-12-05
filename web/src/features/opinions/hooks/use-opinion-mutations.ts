import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, ApiError, unwrap, type Reaction } from '@/shared/api/client';
import { itemKeyPrefix, itemSummaryQuery } from './opinion-queries';

const itemPath = (itemKey: string) => ({ params: { path: { itemKey } } });
const commentPath = (id: string) => ({ params: { path: { id } } });

/**
 * Vota (`like` ou `dislike`) ou tira o voto (`null`). A resposta já traz as contagens novas;
 * nos jogos, a avaliação do painel e do catálogo também muda.
 */
export function useReaction(itemKey: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (value: Reaction | null) =>
      unwrap(
        value
          ? api.PUT('/api/v1/items/{itemKey}/reaction', { ...itemPath(itemKey), body: { value } })
          : api.DELETE('/api/v1/items/{itemKey}/reaction', itemPath(itemKey)),
      ),
    onSuccess: (summary) => {
      queryClient.setQueryData(itemSummaryQuery(itemKey).queryKey, summary);
      if (itemKey.startsWith('game:')) void queryClient.invalidateQueries({ queryKey: ['games'] });
    },
  });
}

/** Depois de comentar, editar ou excluir, recarrega a lista e a contagem do item. */
function useRefreshItem(itemKey: string) {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: itemKeyPrefix(itemKey) });
}

export function useCreateComment(itemKey: string) {
  const refresh = useRefreshItem(itemKey);
  return useMutation({
    mutationFn: (text: string) =>
      unwrap(
        api.POST('/api/v1/items/{itemKey}/comments', { ...itemPath(itemKey), body: { text } }),
      ),
    onSuccess: refresh,
  });
}

export function useEditComment(itemKey: string) {
  const refresh = useRefreshItem(itemKey);
  return useMutation({
    mutationFn: ({ id, text }: { id: string; text: string }) =>
      unwrap(api.PATCH('/api/v1/comments/{id}', { ...commentPath(id), body: { text } })),
    onSuccess: refresh,
  });
}

export function useDeleteComment(itemKey: string) {
  const refresh = useRefreshItem(itemKey);
  return useMutation({
    mutationFn: (id: string) => unwrap(api.DELETE('/api/v1/comments/{id}', commentPath(id))),
    onSuccess: refresh,
  });
}

export function useReplyComment(itemKey: string) {
  const refresh = useRefreshItem(itemKey);
  return useMutation({
    mutationFn: ({ id, text }: { id: string; text: string }) =>
      unwrap(api.POST('/api/v1/comments/{id}/replies', { ...commentPath(id), body: { text } })),
    onSuccess: refresh,
  });
}

/** Curte (`liked: true`) ou tira a curtida; a contagem volta na resposta e a lista recarrega. */
export function useLikeComment(itemKey: string) {
  const refresh = useRefreshItem(itemKey);
  return useMutation({
    mutationFn: ({ id, liked }: { id: string; liked: boolean }) =>
      unwrap(
        liked
          ? api.PUT('/api/v1/comments/{id}/like', commentPath(id))
          : api.DELETE('/api/v1/comments/{id}/like', commentPath(id)),
      ),
    onSuccess: refresh,
  });
}

/** Mensagem para quem tentou votar, comentar, responder, curtir, editar ou excluir. */
export function opinionErrorMessage(error: unknown, action: string) {
  if (error instanceof ApiError) {
    if (error.status === 404) return 'Este comentário ou item não existe mais.';
    if (error.status === 403) return 'Só quem escreveu pode mudar este comentário.';
    if (error.status === 401) return 'Sua sessão expirou. Entre de novo.';
  }
  return `Não foi possível ${action}. Tente de novo.`;
}
