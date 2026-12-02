import { Link, useLocation } from 'react-router';
import { cn } from '@/shared/lib/utils';
import { useSession } from '@/shared/session/use-session';
import { Button } from '@/shared/ui/button';
import { useLibraryEntry } from '../hooks/library-queries';
import { statusLabel } from '../statuses';
import { StatusMenu } from './StatusMenu';

/**
 * Botão de biblioteca ao lado das ações de uma oferta (Figma T2): adiciona escolhendo o estado
 * e, depois, mostra o estado atual e abre o menu para mudar ou remover.
 */
export function LibraryButton({ itemKey, className }: { itemKey: string; className?: string }) {
  const { user } = useSession();
  const { pathname } = useLocation();
  const { entry, isLoading } = useLibraryEntry(itemKey);
  const style = cn('rounded-lg px-2.5', className);

  if (!user) {
    return (
      <Button asChild variant="outline" size="sm" className={style}>
        <Link to={`/entrar?${new URLSearchParams({ voltar: pathname })}`}>
          Adicionar à biblioteca
        </Link>
      </Button>
    );
  }

  return (
    <StatusMenu itemKey={itemKey} current={entry?.status}>
      <Button variant="outline" size="sm" className={style} disabled={isLoading}>
        {entry ? `Na biblioteca · ${statusLabel(entry.status)}` : 'Adicionar à biblioteca'}
      </Button>
    </StatusMenu>
  );
}
