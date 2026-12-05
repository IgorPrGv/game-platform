import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { api, ApiError, unwrap } from '@/shared/api/client';
import { MediaRejected, waitForMedia, type ImageType } from '@/shared/api/media';
import { uploadToBucket, uploadWithProgress } from '@/shared/api/upload';
import type { GameInfo } from '../schemas';

/** A tela de criação não pede rótulo: a primeira versão sai como "1.0". */
export const FIRST_VERSION_LABEL = '1.0';
export const MAX_GAME_IMAGES = 3;

/** Etapas de cada arquivo: escolhido, enviando, em análise e o resultado. */
export type UploadStatus = 'idle' | 'sending' | 'processing' | 'ready' | 'rejected' | 'failed';

export interface ImageUpload {
  key: string;
  file: File;
  preview: string;
  status: UploadStatus;
  mediaId?: string;
  error?: string;
}

export interface BuildUpload {
  file: File;
  status: Extract<UploadStatus, 'idle' | 'sending' | 'ready' | 'failed'>;
  /** Fração enviada, de 0 a 1. */
  progress: number;
  error?: string;
}

const pendingWork = (status: UploadStatus) => status === 'idle' || status === 'failed';

const newImage = (file: File): ImageUpload => ({
  key: crypto.randomUUID(),
  file,
  preview: URL.createObjectURL(file),
  status: 'idle',
});

/**
 * Publicação de um jogo novo (RF-JOG-01 a 03): cria o jogo e, com o `gameId`, envia a capa,
 * as imagens e o build direto ao bucket, acompanhando o processamento de cada imagem.
 * Ao tentar de novo, só repete o que falhou ou foi trocado; o jogo não é criado outra vez.
 */
export function useGamePublisher() {
  const queryClient = useQueryClient();
  const [gameId, setGameId] = useState<string>();
  const [cover, setCover] = useState<ImageUpload>();
  const [images, setImages] = useState<ImageUpload[]>([]);
  const [build, setBuild] = useState<BuildUpload>();
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string>();

  // As prévias locais são liberadas quando a tela sai.
  const previews = useRef(new Set<string>());
  useEffect(() => {
    const urls = previews.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);
  const track = (upload: ImageUpload) => {
    previews.current.add(upload.preview);
    return upload;
  };

  const patchImage = (key: string, change: Partial<ImageUpload>) => {
    setCover((current) => (current?.key === key ? { ...current, ...change } : current));
    setImages((current) =>
      current.map((image) => (image.key === key ? { ...image, ...change } : image)),
    );
  };

  async function sendImage(id: string, upload: ImageUpload, purpose: 'game-cover' | 'game-image') {
    try {
      // Uma imagem que já tinha entrado no jogo e falhou sai antes da nova tentativa.
      if (purpose === 'game-image' && upload.mediaId) await removeFromGame(id, upload.mediaId);
      patchImage(upload.key, { status: 'sending', error: undefined, mediaId: undefined });
      const ticket = await unwrap(
        api.POST('/api/v1/media/uploads', {
          body: {
            purpose,
            gameId: id,
            contentType: upload.file.type as ImageType,
            sizeBytes: upload.file.size,
          },
        }),
      );
      patchImage(upload.key, { mediaId: ticket.mediaId });
      await uploadToBucket(ticket, upload.file);
      patchImage(upload.key, { status: 'processing' });
      await waitForMedia(ticket.mediaId);
      patchImage(upload.key, { status: 'ready' });
    } catch (failure) {
      patchImage(
        upload.key,
        failure instanceof MediaRejected
          ? { status: 'rejected', error: failure.message }
          : { status: 'failed', error: 'Não foi possível enviar a imagem.' },
      );
    }
  }

  async function sendBuild(id: string, upload: BuildUpload) {
    const patch = (change: Partial<BuildUpload>) =>
      setBuild((current) => (current?.file === upload.file ? { ...current, ...change } : current));
    try {
      patch({ status: 'sending', progress: 0, error: undefined });
      const ticket = await unwrap(
        api.POST('/api/v1/games/{id}/versions', {
          params: { path: { id } },
          body: {
            label: FIRST_VERSION_LABEL,
            filename: upload.file.name,
            sizeBytes: upload.file.size,
          },
        }),
      );
      await uploadWithProgress(ticket, upload.file, (progress) => patch({ progress }));
      await unwrap(
        api.POST('/api/v1/games/{id}/versions/{versionId}/complete', {
          params: { path: { id, versionId: ticket.versionId } },
        }),
      );
      patch({ status: 'ready', progress: 1 });
    } catch {
      patch({ status: 'failed', error: 'Não foi possível enviar o arquivo do jogo.' });
    }
  }

  /** Cria o jogo (se ainda não existe) e envia o que estiver pendente. */
  async function publish(info: GameInfo) {
    setRunning(true);
    setError(undefined);
    try {
      let id = gameId;
      if (!id) {
        const game = await unwrap(api.POST('/api/v1/games', { body: info }));
        id = game.id;
        setGameId(id);
      }
      await Promise.all([
        cover && pendingWork(cover.status) ? sendImage(id, cover, 'game-cover') : undefined,
        ...images
          .filter((image) => pendingWork(image.status))
          .map((image) => sendImage(id, image, 'game-image')),
        build && pendingWork(build.status) ? sendBuild(id, build) : undefined,
      ]);
    } catch (failure) {
      setError(
        failure instanceof ApiError && failure.status === 400
          ? 'Confira os dados do jogo.'
          : 'Não foi possível criar o jogo. Tente de novo.',
      );
    } finally {
      setRunning(false);
      await queryClient.invalidateQueries({ queryKey: ['games'] });
    }
  }

  async function removeFromGame(id: string, mediaId: string) {
    try {
      await unwrap(
        api.DELETE('/api/v1/games/{id}/images/{mediaId}', {
          params: { path: { id, mediaId } },
        }),
      );
    } catch (failure) {
      // Já removida do jogo: nada a desfazer.
      if (!(failure instanceof ApiError && failure.status === 404)) throw failure;
    }
  }

  /** Tira uma imagem da lista; se ela já entrou no jogo (recusada), sai dele também. */
  async function removeImage(key: string) {
    const image = images.find((item) => item.key === key);
    if (!image) return;
    if (gameId && image.mediaId) {
      try {
        await removeFromGame(gameId, image.mediaId);
      } catch {
        patchImage(key, { error: 'Não foi possível remover a imagem.' });
        return;
      }
    }
    setImages((current) => current.filter((item) => item.key !== key));
  }

  const uploads = [cover, ...images, build].filter((item) => item !== undefined);
  const settled = uploads.every((item) => !pendingWork(item.status));

  return {
    gameId,
    cover,
    images,
    build,
    running,
    error,
    /** Tudo enviado e pronto: o jogo foi publicado. */
    published:
      !!gameId && !!cover && !!build && settled && uploads.every((item) => item.status === 'ready'),
    /** O jogo existe e algo ainda precisa ser enviado (falhou, foi recusado ou é novo). */
    hasPending: uploads.some((item) => pendingWork(item.status)),
    chooseCover: (file: File) => setCover(track(newImage(file))),
    addImages: (files: File[]) =>
      setImages((current) => [
        ...current,
        ...files.slice(0, MAX_GAME_IMAGES - current.length).map((file) => track(newImage(file))),
      ]),
    removeImage,
    chooseBuild: (file: File) => setBuild({ file, status: 'idle', progress: 0 }),
    publish,
  };
}
