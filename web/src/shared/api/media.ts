import { api, unwrap, type Media } from './client';

/** Imagens aceitas no envio (seção 5.1 do contrato): JPEG ou PNG de até 5 MB. */
export const IMAGE_TYPES = ['image/jpeg', 'image/png'] as const;
export type ImageType = (typeof IMAGE_TYPES)[number];
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;

/** Intervalo entre as consultas ao estado da mídia e o tempo máximo de espera. */
export const MEDIA_POLL_MS = 1_000;
const MEDIA_TIMEOUT_MS = 2 * 60_000;

const rejectMessages: Record<NonNullable<Media['reason']>, string> = {
  invalid_image: 'A imagem não é um JPEG ou PNG válido.',
  flagged: 'A imagem foi recusada pela moderação.',
  unavailable: 'Não foi possível processar a imagem.',
};

export const rejectMessage = (reason: Media['reason']) => rejectMessages[reason ?? 'unavailable'];

/** O processamento recusou a imagem; a mensagem diz o motivo. */
export class MediaRejected extends Error {}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Confere a imagem antes de pedir o envio; devolve a mensagem do problema, se houver. */
export function checkImageFile(file: File) {
  if (!IMAGE_TYPES.some((type) => type === file.type)) return 'Use uma imagem JPEG ou PNG.';
  if (file.size > IMAGE_MAX_BYTES) return 'A imagem passa de 5 MB.';
  if (file.size === 0) return 'O arquivo está vazio.';
  return null;
}

/** Consulta a mídia até sair de `pending`; lança `MediaRejected` se for recusada. */
export async function waitForMedia(mediaId: string) {
  const deadline = Date.now() + MEDIA_TIMEOUT_MS;
  for (;;) {
    const media = await unwrap(
      api.GET('/api/v1/media/{id}', { params: { path: { id: mediaId } } }),
    );
    if (media.status === 'ready') return media;
    if (media.status === 'rejected') throw new MediaRejected(rejectMessage(media.reason));
    if (Date.now() > deadline) throw new Error('O processamento demorou demais.');
    await sleep(MEDIA_POLL_MS);
  }
}
