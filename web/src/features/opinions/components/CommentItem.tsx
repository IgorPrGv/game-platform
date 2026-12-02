import { useState } from 'react';
import { Link } from 'react-router';
import type { Comment } from '@/shared/api/client';
import { formatCount, formatRelative } from '@/shared/lib/format';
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
import {
  opinionErrorMessage,
  useDeleteComment,
  useEditComment,
} from '../hooks/use-opinion-mutations';
import { CommentForm } from './CommentForm';

const action = 'h-6 rounded-md px-2 text-xs leading-4';

interface CommentItemProps {
  comment: Comment;
  /** Dev do jogo, para marcar os comentários dele. */
  devUsername?: string;
}

/** Comentário (App/Comment no Figma): autor, quando, texto e, para o autor, editar e excluir. */
export function CommentItem({ comment, devUsername }: CommentItemProps) {
  const { user } = useSession();
  const [editing, setEditing] = useState(false);
  const edit = useEditComment(comment.itemKey);
  const remove = useDeleteComment(comment.itemKey);
  const { author } = comment;
  const mine = user?.username === author.username;
  const edited = comment.updatedAt !== comment.createdAt && !comment.deleted;

  const details = [
    formatRelative(comment.createdAt),
    edited && 'editado',
    author.username === devUsername && 'dev do jogo',
  ].filter(Boolean);
  const counts = [
    comment.likeCount > 0 &&
      `${formatCount(comment.likeCount)} ${comment.likeCount === 1 ? 'curtida' : 'curtidas'}`,
    comment.replyCount > 0 &&
      `${formatCount(comment.replyCount)} ${comment.replyCount === 1 ? 'resposta' : 'respostas'}`,
  ].filter(Boolean);

  return (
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

        {!editing && (counts.length > 0 || (mine && !comment.deleted)) && (
          <div className="flex flex-wrap items-center gap-1">
            {counts.length > 0 && (
              <span className="mr-1 text-xs leading-4 text-muted-foreground">
                {counts.join(' · ')}
              </span>
            )}
            {mine && !comment.deleted && (
              <>
                <Button variant="ghost" className={action} onClick={() => setEditing(true)}>
                  Editar
                </Button>
                <DeleteComment
                  pending={remove.isPending}
                  error={remove.isError ? opinionErrorMessage(remove.error, 'excluir') : undefined}
                  onConfirm={() => remove.mutate(comment.id)}
                />
              </>
            )}
          </div>
        )}
      </div>
    </article>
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
