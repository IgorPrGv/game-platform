import type { ComponentProps } from 'react';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';

type FormFieldProps = ComponentProps<typeof Input> & {
  id: string;
  label: string;
  error?: string;
};

/** Rótulo, campo e mensagem de erro ligados entre si para leitores de tela. */
export function FormField({ id, label, error, ...input }: FormFieldProps) {
  const errorId = `${id}-erro`;

  return (
    <div className="flex w-full flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className="h-8 rounded-lg bg-background px-2.5"
        {...input}
      />
      {error && (
        <p id={errorId} className="text-sm leading-5 text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
