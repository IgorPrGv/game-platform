import type { ReactNode } from 'react';
import { useDocumentTitle } from '@/shared/lib/use-document-title';

/** Aviso que ocupa o lugar do conteúdo: erro, vazio ou não encontrado, com a próxima ação. */
export function StateMessage({ title, children }: { title: string; children?: ReactNode }) {
  useDocumentTitle(title);
  return (
    <div className="flex flex-col items-center gap-4 py-24 text-center">
      <h1 className="text-2xl font-bold">{title}</h1>
      {children}
    </div>
  );
}
