import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, ApiError, unwrap, type LibraryStatus } from '@/shared/api/client';

const encodeKey = (itemKey: string) => ({ params: { path: { itemKey } } });

/** Adiciona ou muda o estado (o `PUT` cria ou atualiza); depois recarrega a biblioteca. */
export function useSetLibraryStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ itemKey, status }: { itemKey: string; status: LibraryStatus }) =>
      unwrap(
        api.PUT('/api/v1/library/items/{itemKey}', { ...encodeKey(itemKey), body: { status } }),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['library'] }),
  });
}

export function useRemoveFromLibrary() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (itemKey: string) =>
      unwrap(api.DELETE('/api/v1/library/items/{itemKey}', encodeKey(itemKey))),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['library'] }),
  });
}

export function libraryErrorMessage(error: unknown) {
  if (error instanceof ApiError && error.status === 404) {
    return 'Este item não está mais disponível para adicionar.';
  }
  return 'Não foi possível atualizar a biblioteca. Tente de novo.';
}
