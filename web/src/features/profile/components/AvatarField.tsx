import { useRef, useState } from 'react';
import type { SessionUser } from '@/shared/api/client';
import { checkImageFile, IMAGE_TYPES } from '@/shared/api/media';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { UserAvatar } from '@/shared/ui/user-avatar';
import { useAvatarUpload } from '../hooks/use-avatar-upload';

/** Linha do avatar no cartão "Perfil" (Figma T8): foto, estado do envio e o botão de troca. */
export function AvatarField({ user }: { user: SessionUser }) {
  const input = useRef<HTMLInputElement>(null);
  const { phase, preview, upload, rejectMessage } = useAvatarUpload();
  const [fileError, setFileError] = useState<string>();
  const busy = phase === 'sending' || phase === 'processing';

  const choose = (file: File | undefined) => {
    if (!file) return;
    const problem = checkImageFile(file);
    setFileError(problem ?? undefined);
    if (!problem) upload(file);
  };

  // Durante o envio e a análise o dono já vê a imagem escolhida.
  const shown = busy && preview ? preview : user.avatarUrl;
  const error =
    fileError ??
    (phase === 'failed' ? 'Não foi possível enviar o avatar. Tente de novo.' : rejectMessage);

  return (
    <div className="flex items-center gap-4">
      <UserAvatar name={user.displayName} src={shown} className="size-10 text-base" />
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
        <AvatarStatus phase={phase} />
        {error && (
          <p role="alert" className="text-sm leading-5 text-destructive">
            {error}
          </p>
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 rounded-md px-2.5 text-xs"
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          {user.avatarUrl ? 'Trocar avatar' : 'Enviar avatar'}
        </Button>
        <input
          ref={input}
          type="file"
          accept={IMAGE_TYPES.join(',')}
          aria-label="Arquivo do avatar"
          className="sr-only"
          tabIndex={-1}
          onChange={(event) => {
            choose(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
      </div>
    </div>
  );
}

function AvatarStatus({ phase }: { phase: ReturnType<typeof useAvatarUpload>['phase'] }) {
  const content = {
    idle: null,
    failed: null,
    sending: { text: 'Enviando avatar…' },
    processing: { text: 'Novo avatar enviado', badge: <Badge variant="warning">Em análise</Badge> },
    done: { text: 'Novo avatar enviado', badge: <Badge variant="success">Aprovado</Badge> },
    rejected: { text: 'Novo avatar enviado', badge: <Badge variant="destructive">Recusado</Badge> },
  }[phase];
  if (!content) return null;

  return (
    <p role="status" className="flex flex-wrap items-center gap-2 text-sm leading-5 font-semibold">
      {content.text}
      {content.badge}
    </p>
  );
}
