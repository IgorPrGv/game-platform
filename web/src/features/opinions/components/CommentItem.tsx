import { useInfiniteQuery } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import type { Comment } from '@/shared/api/client';
import { formatCount, formatRelative } from '@/shared/lib/format';
import { cn } from '@/shared/lib/utils';
import { useSession } from '@/shared/session/use-session';
import { ErrorAlert } from '@/shared/ui/alert';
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
import { UserAvatar } from '@/shared/ui/user-avatar';
import { repliesQuery } from '../hooks/opinion-queries';
import {
  opinionErrorMessage,
  useDeleteComment,
  useEditComment,
  useLikeComment,
  useReplyComment,
} from '../hooks/use-opinion-mutations';
import { CommentForm } from './CommentForm';

const action = 'h-6 rounded-md px-2 text-xs leading-4';

interface CommentItemProps {
  comment: Comment;
  /** Dev do jogo, para marcar os comentários dele. */
  devUsername?: string;
}

/**
 * Comentário (App/Comment no Figma): autor, quando, texto e as ações. O comentário principal
 * mostra as respostas logo abaixo, recuadas, e pode receber uma resposta (um nível só).
 */
export function CommentItem({ comment, devUsername }: CommentItemProps) {
  const { user } = useSession();
  const { pathname } = useLocation();
  const [editing, setEditing] = useState(false);
  const [replying, setReplying] = useState(false);
  const edit = useEditComment(comment.itemKey);
  const remove = useDeleteComment(comment.itemKey);
  const like = useLikeComment(comment.itemKey);
  const reply = useReplyComment(comment.itemKey);
  const { author } = comment;
  const mine = user?.username === author.username;
  const edited = comment.updatedAt !== comment.createdAt && !comment.deleted;
  const isReply = !!comment.parentId;
  const login = `/entrar?${new URLSearchParams({ voltar: pathname })}`;

  const details = [
    formatRelative(comment.createdAt),
    edited && 'editado',
    author.username === devUsername && 'dev do jogo',
  ].filter(Boolean);
  const likeLabel = comment.likeCount > 0 ? `Curtir · ${formatCount(comment.likeCount)}` : 'Curtir';

  /** Sem sessão, curtir e responder levam ao login e voltam para a página. */
  const sessionAction = (label: string, button: ReactNode) =>
    user ? (
      button
    ) : (
      <Button asChild variant="ghost" className={action}>
        <Link to={login}>{label}</Link>
      </Button>
    );

  return (
    <div className="flex flex-col gap-4">
      <article className="flex gap-3">
        <UserAvatar name={author.displayName} src={author.avatarUrl} className="size-6 text-xs" />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="flex flex-wrap items-baseline gap-x-2">
            <Link
              to={`/perfil/${author.username}`}
              className="text-sm leading-5 font-semibold hover:underline"
            >
              @{author.username}
              {mine && ' (você)'}
            </Link>
            <span className="text-xs leading-4 text-muted-foreground">
              <time dateTime={comment.createdAt}>{details[0]}</time>
              {details.slice(1).map((detail) => ` · ${detail}`)}
            </span>
          </p>

          {comment.deleted ? (
            <p className="text-sm leading-5 text-muted-foreground italic">Comentário removido.</p>
          ) : editing ? (
            <CommentForm
              label="Editar comentário"
              submitLabel="Salvar"
              initialText={comment.text ?? ''}
              pending={edit.isPending}
              error={edit.isError ? opinionErrorMessage(edit.error, 'salvar') : undefined}
              onSubmit={(text) =>
                edit.mutateAsync({ id: comment.id, text }).then(() => setEditing(false))
              }
              onCancel={() => {
                edit.reset();
                setEditing(false);
              }}
            />
          ) : (
            <p className="text-sm leading-5 break-words whitespace-pre-line">{comment.text}</p>
          )}

          {!editing && !comment.deleted && (
            <div className="flex flex-wrap items-center gap-1">
              {sessionAction(
                likeLabel,
                <Button
                  variant="ghost"
                  className={cn(action, comment.likedByMe && 'text-primary')}
                  aria-pressed={!!comment.likedByMe}
                  disabled={like.isPending}
                  onClick={() => like.mutate({ id: comment.id, liked: !comment.likedByMe })}
                >
                  {likeLabel}
                </Button>,
              )}
              {!isReply &&
                sessionAction(
                  'Responder',
                  <Button
                    variant="ghost"
                    className={action}
                    aria-expanded={replying}
                    onClick={() => setReplying((open) => !open)}
                  >
                    Responder
                  </Button>,
                )}
              {mine && (
                <>
                  <Button variant="ghost" className={action} onClick={() => setEditing(true)}>
                    Editar
                  </Button>
                  <DeleteComment
                    pending={remove.isPending}
                    error={
                      remove.isError ? opinionErrorMessage(remove.error, 'excluir') : undefined
                    }
                    onConfirm={() => remove.mutate(comment.id)}
                  />
                </>
              )}
            </div>
          )}
          {like.isError && <ErrorAlert>{opinionErrorMessage(like.error, 'curtir')}</ErrorAlert>}
        </div>
      </article>

      {!isReply && (comment.replyCount > 0 || replying) && (
        <div className="flex flex-col gap-4 pl-11">
          {comment.replyCount > 0 && <Replies comment={comment} devUsername={devUsername} />}
          {replying && (
            <CommentForm
              label={`Responder a @${author.username}`}
              placeholder="Escreva uma resposta..."
              submitLabel={reply.isPending ? 'Enviando…' : 'Responder'}
              pending={reply.isPending}
              error={reply.isError ? opinionErrorMessage(reply.error, 'responder') : undefined}
              onSubmit={(text) =>
                reply.mutateAsync({ id: comment.id, text }).then(() => setReplying(false))
              }
              onCancel={() => {
                reply.reset();
                setReplying(false);
              }}
            />
          )}
        </div>
      )}
    </div>
  );
}

/** Respostas do comentário, dez por vez, com "Carregar mais respostas". */
function Replies({ comment, devUsername }: CommentItemProps) {
  const replies = useInfiniteQuery(repliesQuery(comment.itemKey, comment.id));
  const items = replies.data?.pages.flatMap((page) => page.items) ?? [];

  if (replies.isPending) {
    return <p className="text-xs leading-4 text-muted-foreground">Carregando respostas…</p>;
  }
  if (replies.isError && items.length === 0) {
    return (
      <div className="flex flex-col items-start gap-2">
        <ErrorAlert>Não foi possível carregar as respostas.</ErrorAlert>
        <Button variant="outline" size="sm" onClick={() => void replies.refetch()}>
          Tentar de novo
        </Button>
      </div>
    );
  }

  return (
    <>
      <ul aria-label={`Respostas a @${comment.author.username}`} className="flex flex-col gap-4">
        {items.map((item) => (
          <li key={item.id}>
            <CommentItem comment={item} devUsername={devUsername} />
          </li>
        ))}
      </ul>
      {replies.hasNextPage && (
        <Button
          variant="ghost"
          className={cn(action, 'self-start')}
          disabled={replies.isFetchingNextPage}
          onClick={() => void replies.fetchNextPage()}
        >
          {replies.isFetchingNextPage ? 'Carregando…' : 'Carregar mais respostas'}
        </Button>
      )}
    </>
  );
}

interface DeleteCommentProps {
  pending: boolean;
  error?: string;
  onConfirm: () => void;
}

function DeleteComment({ pending, error, onConfirm }: DeleteCommentProps) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" className={action}>
          Excluir
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogTitle>Excluir comentário?</AlertDialogTitle>
        <AlertDialogDescription>Não dá para desfazer.</AlertDialogDescription>
        {error && <ErrorAlert>{error}</ErrorAlert>}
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
              disabled={pending}
              onClick={(event) => {
                // O diálogo fica aberto até a API responder, para mostrar um possível erro.
                event.preventDefault();
                onConfirm();
              }}
            >
              {pending ? 'Excluindo…' : 'Excluir'}
            </Button>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
