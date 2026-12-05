import { ChevronDown } from 'lucide-react';
import type { UseFormReturn } from 'react-hook-form';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Textarea } from '@/shared/ui/textarea';
import { GENRES } from '../genres';
import type { GameInfo, GameInfoInput } from '../schemas';

/** Título, descrição e gênero do jogo, com os erros de cada campo (T10 e T11). */
export function GameInfoFields({
  form,
}: {
  form: UseFormReturn<GameInfoInput, unknown, GameInfo>;
}) {
  const { errors } = form.formState;

  return (
    <>
      <div className="flex flex-col gap-2">
        <Label htmlFor="title">Título</Label>
        <Input
          id="title"
          placeholder="Ex.: Pixel Runner"
          aria-invalid={errors.title ? true : undefined}
          aria-describedby={errors.title ? 'title-erro' : undefined}
          className="h-8 rounded-lg bg-background px-2.5"
          {...form.register('title')}
        />
        {errors.title && (
          <p id="title-erro" className="text-sm leading-5 text-destructive">
            {errors.title.message}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="description">Descrição</Label>
        <Textarea
          id="description"
          rows={2}
          placeholder="Conte do que se trata o jogo, como jogar e o que há de especial"
          aria-invalid={errors.description ? true : undefined}
          aria-describedby={errors.description ? 'description-erro' : undefined}
          {...form.register('description')}
        />
        {errors.description && (
          <p id="description-erro" className="text-sm leading-5 text-destructive">
            {errors.description.message}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="genre">Gênero</Label>
        <div className="relative">
          <select
            id="genre"
            aria-invalid={errors.genre ? true : undefined}
            aria-describedby={errors.genre ? 'genre-erro' : undefined}
            className="h-8 w-full appearance-none rounded-lg border border-input bg-background pr-8 pl-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive invalid:text-muted-foreground"
            required
            {...form.register('genre')}
          >
            <option value="" disabled>
              Selecione um gênero
            </option>
            {GENRES.map(({ value, label }) => (
              <option key={value} value={value} className="text-foreground">
                {label}
              </option>
            ))}
          </select>
          <ChevronDown
            aria-hidden
            className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
        </div>
        {errors.genre && (
          <p id="genre-erro" className="text-sm leading-5 text-destructive">
            {errors.genre.message}
          </p>
        )}
      </div>
    </>
  );
}
