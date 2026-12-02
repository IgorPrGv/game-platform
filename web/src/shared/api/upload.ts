import type { UploadTicket } from './client';

/** Envia o arquivo direto ao bucket com o POST assinado do ticket; o arquivo vai por último. */
export async function uploadToBucket(ticket: UploadTicket, file: File) {
  const form = new FormData();
  for (const [name, value] of Object.entries(ticket.upload.fields)) form.append(name, value);
  form.append('file', file);

  const response = await globalThis.fetch(ticket.upload.url, { method: 'POST', body: form });
  if (!response.ok) throw new Error(`O envio ao armazenamento falhou (${response.status}).`);
}
