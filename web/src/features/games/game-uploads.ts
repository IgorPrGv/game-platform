import { api, unwrap } from '@/shared/api/client';
import { waitForMedia, type ImageType } from '@/shared/api/media';
import { uploadToBucket, uploadWithProgress } from '@/shared/api/upload';

interface ImageSteps {
  /** O ticket saiu: a imagem já pertence ao jogo, com este id. */
  onMedia?: (mediaId: string) => void;
  /** O arquivo chegou ao bucket: começa o processamento. */
  onProcessing?: () => void;
}

/**
 * Capa ou imagem de um jogo: pede o ticket com o `gameId`, envia ao bucket e espera o
 * processamento. Lança `MediaRejected` se a imagem for recusada.
 */
export async function sendGameImage(
  gameId: string,
  file: File,
  purpose: 'game-cover' | 'game-image',
  steps: ImageSteps = {},
) {
  const ticket = await unwrap(
    api.POST('/api/v1/media/uploads', {
      body: { purpose, gameId, contentType: file.type as ImageType, sizeBytes: file.size },
    }),
  );
  steps.onMedia?.(ticket.mediaId);
  await uploadToBucket(ticket, file);
  steps.onProcessing?.();
  return waitForMedia(ticket.mediaId);
}

/** Versão nova: pede o ticket, envia o arquivo com progresso e conclui com `complete`. */
export async function sendBuild(
  gameId: string,
  file: File,
  version: { label: string; notes?: string },
  onProgress: (fraction: number) => void,
) {
  const ticket = await unwrap(
    api.POST('/api/v1/games/{id}/versions', {
      params: { path: { id: gameId } },
      body: { ...version, filename: file.name, sizeBytes: file.size },
    }),
  );
  await uploadWithProgress(ticket, file, onProgress);
  return unwrap(
    api.POST('/api/v1/games/{id}/versions/{versionId}/complete', {
      params: { path: { id: gameId, versionId: ticket.versionId } },
    }),
  );
}

/** Tira uma imagem do jogo; se ela já tinha saído, não há o que desfazer. */
export async function removeGameImage(gameId: string, mediaId: string) {
  const { response } = await api.DELETE('/api/v1/games/{id}/images/{mediaId}', {
    params: { path: { id: gameId, mediaId } },
  });
  if (!response.ok && response.status !== 404) {
    throw new Error(`A remoção da imagem falhou (${response.status}).`);
  }
}
