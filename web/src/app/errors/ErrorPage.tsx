import { useEffect } from 'react';
import { useRouteError } from 'react-router';
import { Button } from '@/shared/ui/button';
import { StateMessage } from '@/shared/ui/state-message';

/** Erro inesperado de uma rota. O detalhe técnico fica no console, não na tela. */
export function ErrorPage() {
  const error = useRouteError();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <StateMessage title="Algo deu errado">
      <Button onClick={() => window.location.reload()}>Tentar de novo</Button>
    </StateMessage>
  );
}
