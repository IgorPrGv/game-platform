import { Link } from 'react-router';
import { Button } from '@/shared/ui/button';
import { StateMessage } from '@/shared/ui/state-message';

export function NotFoundPage() {
  return (
    <StateMessage title="Página não encontrada">
      <Button asChild>
        <Link to="/">Ver ofertas</Link>
      </Button>
    </StateMessage>
  );
}
