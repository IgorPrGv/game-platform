import { useMutation } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { api, unwrap } from '@/shared/api/client';
import { MediaRejected, waitForMedia, type ImageType } from '@/shared/api/media';
import { uploadToBucket } from '@/shared/api/upload';
import { useApplyProfile } from './use-account-mutations';

/** Etapas que a tela mostra: enviando, em análise e o resultado. */
export type AvatarPhase = 'idle' | 'sending' | 'processing' | 'done' | 'rejected' | 'failed';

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
            contentType: file.type as ImageType,
            sizeBytes: file.size,
          },
        }),
      );
      await uploadToBucket(ticket, file);
      setPhase('processing');
      await waitForMedia(ticket.mediaId);
      return unwrap(api.PATCH('/api/v1/me', { body: { avatarMediaId: ticket.mediaId } }));
    },
    onSuccess: (user) => {
      applyProfile(user, {});
      setPhase('done');
    },
    onError: (error) => setPhase(error instanceof MediaRejected ? 'rejected' : 'failed'),
  });

  const upload = (file: File) => {
    setPreview(URL.createObjectURL(file));
    mutation.mutate(file);
  };

  const message = phase === 'rejected' && mutation.error ? mutation.error.message : undefined;

  return { phase, preview, upload, rejectMessage: message };
}
