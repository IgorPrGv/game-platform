import { Link } from 'react-router';
import type { SessionUser } from '@/shared/api/client';
import { isDeveloper } from '@/shared/session/session-query';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/shared/ui/alert-dialog';
import { Button } from '@/shared/ui/button';
import { useDeleteAccount, useEnableDeveloper } from '../hooks/use-account-mutations';

const cardClass = 'flex flex-col gap-3 rounded-lg border bg-card p-6 text-card-foreground';
const smallButton = 'h-7 w-full rounded-md px-2.5 text-xs';

/** Cartão "Desenvolvedor": habilita o papel ou leva aos jogos de quem já é dev. */
export function DeveloperCard({ user }: { user: SessionUser }) {
  const enable = useEnableDeveloper();

  return (
    <section aria-labelledby="dev-titulo" className={cardClass}>
      <h2 id="dev-titulo" className="text-xl leading-7 font-semibold">
        Desenvolvedor
      </h2>
      {isDeveloper(user) ? (
        <Button asChild variant="outline" size="sm" className={smallButton}>
          <Link to="/dev/jogos">Ir para meus jogos</Link>
        </Button>
      ) : (
        <Button
          size="sm"
          className={smallButton}
          disabled={enable.isPending}
          onClick={() => enable.mutate()}
        >
          {enable.isPending ? 'Habilitando…' : 'Habilitar desenvolvedor'}
        </Button>
      )}
      {enable.isError && (
        <p role="alert" className="text-sm leading-5 text-destructive">
          Não foi possível habilitar. Tente de novo.
        </p>
      )}
    </section>
  );
}

/** Cartão "Excluir conta", com confirmação antes de apagar. */
export function DeleteAccountCard() {
  const remove = useDeleteAccount();

  return (
    <section aria-labelledby="excluir-titulo" className={`${cardClass} border-destructive`}>
      <h2 id="excluir-titulo" className="text-xl leading-7 font-semibold text-destructive">
        Excluir conta
      </h2>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button
            size="sm"
            className={`${smallButton} bg-destructive/10 text-destructive hover:bg-destructive/20`}
          >
            Excluir minha conta
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogTitle>Excluir sua conta?</AlertDialogTitle>
          <AlertDialogDescription>
            Perfil, biblioteca, opiniões e arquivos serão apagados. Não dá para desfazer.
          </AlertDialogDescription>
          {remove.isError && (
            <p role="alert" className="text-sm leading-5 text-destructive">
              Não foi possível excluir a conta. Tente de novo.
            </p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel asChild>
              <Button variant="outline" size="sm">
                Cancelar
              </Button>
            </AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button
                variant="destructive"
                size="sm"
                disabled={remove.isPending}
                onClick={(event) => {
                  // O diálogo fica aberto até a API responder, para mostrar um possível erro.
                  event.preventDefault();
                  remove.mutate();
                }}
              >
                {remove.isPending ? 'Excluindo…' : 'Excluir conta'}
              </Button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
