/** POST assinado do bucket, como vem nos tickets de mídia e de versão. */
export interface SignedPost {
  upload: { url: string; fields: Record<string, string> };
}

function signedForm(ticket: SignedPost, file: File) {
  const form = new FormData();
  for (const [name, value] of Object.entries(ticket.upload.fields)) form.append(name, value);
  form.append('file', file);
  return form;
}

const uploadFailed = (status: number) => new Error(`O envio ao armazenamento falhou (${status}).`);

/** Envia o arquivo direto ao bucket com o POST assinado do ticket; o arquivo vai por último. */
export async function uploadToBucket(ticket: SignedPost, file: File) {
  const response = await globalThis.fetch(ticket.upload.url, {
    method: 'POST',
    body: signedForm(ticket, file),
  });
  if (!response.ok) throw uploadFailed(response.status);
}

/**
 * Mesmo envio, informando a fração já enviada (de 0 a 1). Usa XMLHttpRequest, porque o fetch
 * não acompanha o progresso do corpo enviado.
 */
export function uploadWithProgress(
  ticket: SignedPost,
  file: File,
  onProgress: (fraction: number) => void,
) {
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('POST', ticket.upload.url);
    request.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable && event.total > 0) onProgress(event.loaded / event.total);
    });
    request.addEventListener('load', () => {
      if (request.status >= 200 && request.status < 300) {
        onProgress(1);
        resolve();
      } else reject(uploadFailed(request.status));
    });
    request.addEventListener('error', () => reject(uploadFailed(0)));
    request.send(signedForm(ticket, file));
  });
}
