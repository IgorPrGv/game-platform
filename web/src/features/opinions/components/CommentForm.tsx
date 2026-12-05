import { useState, type FormEvent } from 'react';
import { ErrorAlert } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { Textarea } from '@/shared/ui/textarea';

/** Limite do contrato para o texto do comentário. */
export const COMMENT_MAX_LENGTH = 1000;

const small = 'h-7 rounded-md px-2.5 text-xs leading-4';

interface CommentFormProps {
  label: string;
  submitLabel: string;
  placeholder?: string;
  initialText?: string;
  pending: boolean;
  error?: string;
  /** Resolve quando a API aceitou; aí o formulário de novo comentário se esvazia. */
  onSubmit: (text: string) => Promise<unknown>;
  onCancel?: () => void;
}

/** Caixa de texto do comentário, usada para escrever, responder e editar o próprio. */
export function CommentForm({
  label,
  submitLabel,
  placeholder = 'Escreva um comentário...',
  initialText = '',
  pending,
  error,
  onSubmit,
  onCancel,
}: CommentFormProps) {
  const [text, setText] = useState(initialText);
  const trimmed = text.trim();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!trimmed || pending) return;
    onSubmit(trimmed).then(
      () => setText(''),
      () => {
        // O erro aparece pela mutação; o texto fica para tentar de novo.
      },
    );
  };

  return (
    <form onSubmit={submit} className="flex w-full flex-col gap-2">
      <Textarea
        aria-label={label}
        placeholder={placeholder}
        value={text}
        maxLength={COMMENT_MAX_LENGTH}
        onChange={(event) => setText(event.target.value)}
        autoFocus={!!onCancel}
      />
      {error && <ErrorAlert>{error}</ErrorAlert>}
      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button type="button" variant="ghost" className={small} onClick={onCancel}>
            Cancelar
          </Button>
        )}
        <Button type="submit" className={small} disabled={!trimmed || pending}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
