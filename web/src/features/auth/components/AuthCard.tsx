import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useDocumentTitle } from '@/shared/lib/use-document-title';

interface AuthCardProps {
  title: string;
  children: ReactNode;
  /** Linha final, por exemplo "Não tem conta? Cadastre-se". */
  footer: { question: string; linkLabel: string; to: string };
}

/** Cartão central das telas de entrada e cadastro (T5 e T6 do Figma). */
export function AuthCard({ title, children, footer }: AuthCardProps) {
  useDocumentTitle(title);
  return (
    <section className="flex w-[420px] max-w-full flex-col gap-5 rounded-xl border bg-card p-6 text-card-foreground sm:p-8">
      <h1 className="text-2xl leading-8 font-bold">{title}</h1>
      {children}
      <p className="flex flex-wrap items-center justify-center gap-2 text-sm leading-5">
        <span className="text-muted-foreground">{footer.question}</span>
        <Link to={footer.to} className="font-semibold text-primary hover:underline">
          {footer.linkLabel}
        </Link>
      </p>
    </section>
  );
}
