import { Link, Navigate, Outlet, useLocation } from 'react-router';
import { Button } from '@/shared/ui/button';
import { Loading } from '@/shared/ui/loading';
import { StateMessage } from '@/shared/ui/state-message';
import { isDeveloper, loginPath } from './session-query';
import { useSession } from './use-session';

/** Rotas filhas só com sessão; com `role="dev"`, só para desenvolvedores. */
export function RequireSession({ role }: { role?: 'dev' }) {
  const { user, isPending, isError, retry } = useSession();
  const location = useLocation();

  if (isPending) return <Loading />;
  if (isError) {
    return (
      <StateMessage title="Não foi possível verificar a sessão">
        <Button onClick={() => void retry()}>Tentar de novo</Button>
      </StateMessage>
    );
  }
  if (!user) {
    return <Navigate to={loginPath(location.pathname + location.search)} replace />;
  }
  if (role === 'dev' && !isDeveloper(user)) {
    return (
      <StateMessage title="Página exclusiva para desenvolvedores">
        <Button asChild variant="outline">
          <Link to="/conta">Ir para minha conta</Link>
        </Button>
      </StateMessage>
    );
  }
  return <Outlet />;
}
