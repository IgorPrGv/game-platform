import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { ApiError } from '@/shared/api/client';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Textarea } from '@/shared/ui/textarea';
import { useUpdateProfile } from '../hooks/use-account-mutations';
import { profileSchema, type ProfileValues } from '../schemas';

export function ProfileForm({ defaults }: { defaults: ProfileValues }) {
  const update = useUpdateProfile();
  const form = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: defaults,
  });
  const { errors, isSubmitting, isDirty } = form.formState;
  const bioLength = useWatch({ control: form.control, name: 'bio' }).length;
  const showCount = bioLength > 240 || !!errors.bio;

  const submit = form.handleSubmit(async (values) => {
    try {
      await update.mutateAsync(values);
      form.reset(values);
    } catch (error) {
      const fields = error instanceof ApiError ? (error.problem?.errors ?? []) : [];
      for (const { path, message } of fields) {
        if (path === 'displayName' || path === 'bio') form.setError(path, { message });
      }
    }
  });

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Label htmlFor="displayName">Nome de exibição</Label>
        <Input
          id="displayName"
          autoComplete="nickname"
          aria-invalid={errors.displayName ? true : undefined}
          aria-describedby={errors.displayName ? 'displayName-erro' : undefined}
          className="h-8 rounded-lg bg-background px-2.5"
          {...form.register('displayName')}
        />
        {errors.displayName && (
          <p id="displayName-erro" className="text-sm leading-5 text-destructive">
            {errors.displayName.message}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="bio">Bio</Label>
        <Textarea
          id="bio"
          rows={3}
          placeholder="Conte um pouco sobre você e os jogos de que gosta"
          aria-invalid={errors.bio ? true : undefined}
          aria-describedby={showCount ? 'bio-contagem' : undefined}
          {...form.register('bio')}
        />
        {/* A contagem só aparece perto do limite. */}
        {showCount && (
          <p
            id="bio-contagem"
            className={errors.bio || bioLength > 280 ? 'text-xs text-destructive' : 'text-xs'}
          >
            {errors.bio?.message ?? `${bioLength}/280`}
          </p>
        )}
      </div>
      {update.isError && !(update.error instanceof ApiError && update.error.status === 400) && (
        <p role="alert" className="text-sm leading-5 text-destructive">
          Não foi possível salvar. Tente de novo.
        </p>
      )}
      <div className="flex items-center justify-end gap-3">
        {update.isSuccess && !isDirty && (
          <p role="status" className="text-sm leading-5 text-success">
            Alterações salvas.
          </p>
        )}
        <Button
          type="submit"
          size="sm"
          className="h-7 rounded-md px-2.5 text-xs"
          disabled={isSubmitting || !isDirty}
        >
          {isSubmitting ? 'Salvando…' : 'Salvar alterações'}
        </Button>
      </div>
    </form>
  );
}
