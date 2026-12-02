import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Link, useLocation } from 'react-router';
import { useSession } from '@/shared/session/use-session';
import { ErrorAlert } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { Skeleton } from '@/shared/ui/skeleton';
import { commentsQuery, itemSummaryQuery } from '../hooks/opinion-queries';
import { opinionErrorMessage, useCreateComment } from '../hooks/use-opinion-mutations';
import { CommentForm } from './CommentForm';
import { CommentItem } from './CommentItem';

interface CommentsSectionProps {
  itemKey: string;
  /** Dev do jogo, para marcar os comentários dele. */
  devUsername?: string;
}

/** Comentários do item (Figma T2 e T4): contagem, novo comentário, lista e "Carregar mais". */
export function CommentsSection({ itemKey, devUsername }: CommentsSectionProps) {
  const { user } = useSession();
  const { pathname } = useLocation();
  const summary = useQuery(itemSummaryQuery(itemKey));
  const comments = useInfiniteQuery(commentsQuery(itemKey));
  const create = useCreateComment(itemKey);
  const items = comments.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <section aria-labelledby="comentarios" className="flex flex-col gap-4">
      <h2 id="comentarios" className="text-xl leading-7 font-semibold">
        Comentários{summary.data && ` · ${summary.data.commentCount}`}
      </h2>

      {user ? (
        <CommentForm
          label="Novo comentário"
          submitLabel={create.isPending ? 'Enviando…' : 'Comentar'}
          pending={create.isPending}
          error={create.isError ? opinionErrorMessage(create.error, 'comentar') : undefined}
          onSubmit={(text) => create.mutateAsync(text)}
        />
      ) : (
        <Button asChild variant="outline" size="sm" className="self-start rounded-lg px-2.5">
          <Link to={`/entrar?${new URLSearchParams({ voltar: pathname })}`}>
            Entrar para comentar
          </Link>
        </Button>
      )}

      {comments.isPending ? (
        <div role="status" aria-label="Carregando comentários" className="flex flex-col gap-4">
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-16 w-full rounded-lg" />
          ))}
        </div>
      ) : comments.isError && items.length === 0 ? (
        <div className="flex flex-col items-start gap-3">
          <ErrorAlert>Não foi possível carregar os comentários.</ErrorAlert>
          <Button variant="outline" size="sm" onClick={() => void comments.refetch()}>
            Tentar de novo
          </Button>
        </div>
      ) : items.length === 0 ? (
        <p className="text-sm leading-5 text-muted-foreground">Ainda sem comentários.</p>
      ) : (
        <>
          <ul aria-label="Lista de comentários" className="flex flex-col gap-6">
            {items.map((comment) => (
              <li key={comment.id}>
                <CommentItem comment={comment} devUsername={devUsername} />
              </li>
            ))}
          </ul>
          {comments.hasNextPage && (
            <Button
              variant="ghost"
              className="h-7 self-start rounded-md px-2.5 text-xs leading-4"
              disabled={comments.isFetchingNextPage}
              onClick={() => void comments.fetchNextPage()}
            >
              {comments.isFetchingNextPage ? 'Carregando…' : 'Carregar mais comentários'}
            </Button>
          )}
          {comments.isFetchNextPageError && (
            <ErrorAlert>Não foi possível carregar mais comentários.</ErrorAlert>
          )}
        </>
      )}
    </section>
  );
}
