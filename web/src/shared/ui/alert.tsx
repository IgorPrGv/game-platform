import { CircleAlert } from 'lucide-react';
import type { ReactNode } from 'react';

/** Aviso de erro dentro de um formulário ou cartão, lido pelo leitor de tela ao aparecer. */
export function ErrorAlert({ children }: { children: ReactNode }) {
  return (
    <div
      role="alert"
      className="flex w-full items-center gap-2 rounded-lg border bg-card px-2.5 py-2 text-sm leading-5 font-medium text-destructive"
    >
      <CircleAlert aria-hidden className="size-4 shrink-0" />
      <p className="min-w-0 flex-1">{children}</p>
    </div>
  );
}
