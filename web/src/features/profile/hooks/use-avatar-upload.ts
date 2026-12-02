import { useMutation } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { api, unwrap, type Media } from '@/shared/api/client';
import { uploadToBucket } from '@/shared/api/upload';
import { useApplyProfile } from './use-account-mutations';

export const AVATAR_TYPES = ['image/jpeg', 'image/png'] as const;
export const AVATAR_MAX_BYTES = 5 * 1024 * 1024;

/** Intervalo entre as consultas ao estado da mídia e o tempo máximo de espera. */
export const MEDIA_POLL_MS = 1_000;
const MEDIA_TIMEOUT_MS = 2 * 60_000;

/** Etapas que a tela mostra: enviando, em análise e o resultado. */
export type AvatarPhase = 'idle' | 'sending' | 'processing' | 'done' | 'rejected' | 'failed';

const rejectMessages: Record<NonNullable<Media['reason']>, string> = {
  invalid_image: 'A imagem não é um JPEG ou PNG válido.',
  flagged: 'A imagem foi recusada pela moderação.',
  unavailable: 'Não foi possível processar a imagem.',
};

class AvatarRejected extends Error {}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Confere o arquivo antes de pedir o envio; devolve a mensagem do problema, se houver. */
export function checkAvatarFile(file: File) {
  if (!AVATAR_TYPES.some((type) => type === file.type)) return 'Use uma imagem JPEG ou PNG.';
  if (file.size > AVATAR_MAX_BYTES) return 'A imagem passa de 5 MB.';
  if (file.size === 0) return 'O arquivo está vazio.';
  return null;
}

async function waitForProcessing(mediaId: string) {
  const deadline = Date.now() + MEDIA_TIMEOUT_MS;
  for (;;) {
    const media = await unwrap(
      api.GET('/api/v1/media/{id}', { params: { path: { id: mediaId } } }),
    );
    if (media.status === 'ready') return;
    if (media.status === 'rejected') {
      throw new AvatarRejected(rejectMessages[media.reason ?? 'unavailable']);
    }
    if (Date.now() > deadline) throw new Error('O processamento demorou demais.');
    await sleep(MEDIA_POLL_MS);
  }
}

/**
 * Envio do avatar: pede o ticket, manda o arquivo ao bucket, acompanha o processamento
 * e, quando a imagem fica pronta, aplica no perfil com `PATCH /me`.
 */
export function useAvatarUpload() {
  const applyProfile = useApplyProfile();
  const [phase, setPhase] = useState<AvatarPhase>('idle');
  const [preview, setPreview] = useState<string>();

  // A prévia local é liberada quando muda ou quando a tela sai.
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  const mutation = useMutation({
    mutationFn: async (file: File) => {
      setPhase('sending');
      const ticket = await unwrap(
        api.POST('/api/v1/media/uploads', {
          body: {
            purpose: 'avatar',
            contentType: file.type as (typeof AVATAR_TYPES)[number],
            sizeBytes: file.size,
          },
        }),
      );
      await uploadToBucket(ticket, file);
      setPhase('processing');
      await waitForProcessing(ticket.mediaId);
      return unwrap(api.PATCH('/api/v1/me', { body: { avatarMediaId: ticket.mediaId } }));
    },
    onSuccess: (user) => {
      applyProfile(user, {});
      setPhase('done');
    },
    onError: (error) => setPhase(error instanceof AvatarRejected ? 'rejected' : 'failed'),
  });

  const upload = (file: File) => {
    setPreview(URL.createObjectURL(file));
    mutation.mutate(file);
  };

  const message = phase === 'rejected' && mutation.error ? mutation.error.message : undefined;

  return { phase, preview, upload, rejectMessage: message };
}
