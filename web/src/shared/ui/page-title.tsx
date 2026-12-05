import { useDocumentTitle } from '@/shared/lib/use-document-title';
import { cn } from '@/shared/lib/utils';

/** O h1 da página; também vira o título da aba. */
export function PageTitle({ children, className }: { children: string; className?: string }) {
  useDocumentTitle(children);
  return <h1 className={cn('text-3xl font-bold', className)}>{children}</h1>;
}
