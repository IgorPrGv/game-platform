import { useEffect } from 'react';

export const SITE_NAME = 'Plataforma de Jogos';

/** Título da aba igual ao h1 da página, para o leitor de tela anunciar a troca de página. */
export function useDocumentTitle(title: string) {
  useEffect(() => {
    document.title = `${title} · ${SITE_NAME}`;
  }, [title]);
}
