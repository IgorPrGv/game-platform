import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, ApiError, unwrap } from '@/shared/api/client';
import { gameQuery } from './games-queries';

/** Salva o arquivo pela URL de leitura; o S3 força o nome com `Content-Disposition`. */
function saveFile(url: string, filename: string) {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.append(link);
  link.click();
  link.remove();
}

/** Pede a URL de leitura de 5 minutos e começa o download logo em seguida. */
export function useGameDownload(gameId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      unwrap(api.POST('/api/v1/games/{id}/download', { params: { path: { id: gameId } } })),
    onSuccess: (file) => {
      saveFile(file.url, file.filename);
      // O download é contado no servidor; o contador da página acompanha.
      void queryClient.invalidateQueries({ queryKey: gameQuery(gameId).queryKey });
    },
  });
}

export function downloadErrorMessage(error: unknown) {
  if (error instanceof ApiError) {
    if (error.code === 'not_in_library') return 'Adicione o jogo à biblioteca para baixar.';
    if (error.status === 404) return 'Este jogo não está disponível para download.';
    if (error.status === 401) return 'Sua sessão expirou. Entre de novo para baixar.';
  }
  return 'Não foi possível começar o download. Tente de novo.';
}
