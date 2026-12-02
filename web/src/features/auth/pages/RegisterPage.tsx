import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { Navigate, useNavigate, useSearchParams } from 'react-router';
import { useSession } from '@/shared/session/use-session';
import { ErrorAlert } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { Checkbox } from '@/shared/ui/checkbox';
import { Label } from '@/shared/ui/label';
import { fieldErrors, formErrorMessage } from '../api-errors';
import { AuthCard } from '../components/AuthCard';
import { FormField } from '../components/FormField';
import { useRegister } from '../hooks/use-auth-mutations';
import { registerSchema, safeReturnPath, type RegisterForm } from '../schemas';

const formFields = ['username', 'email', 'password'] as const;

export function RegisterPage() {
  const [params] = useSearchParams();
  const returnTo = safeReturnPath(params.get('voltar'));
  const navigate = useNavigate();
  const { user } = useSession();
  const register = useRegister();
  const form = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { username: '', email: '', password: '', asDev: false },
  });
  const { errors, isSubmitting } = form.formState;
  // Erros de campo aparecem embaixo de cada campo; só o resto vai para o aviso geral.
  const showGeneralError =
    register.isError && Object.keys(fieldErrors(register.error)).length === 0;

  if (user && !register.isSuccess) return <Navigate to={returnTo} replace />;

  const submit = form.handleSubmit(async (values) => {
    try {
      await register.mutateAsync(values);
      await navigate(returnTo, { replace: true });
    } catch (error) {
      for (const [field, message] of Object.entries(fieldErrors(error))) {
        const name = formFields.find((item) => item === field);
        if (name) form.setError(name, { message }, { shouldFocus: true });
      }
    }
  });

  const loginPath = params.has('voltar') ? `/entrar?${params}` : '/entrar';

  return (
    <AuthCard
      title="Criar conta"
      footer={{ question: 'Já tem conta?', linkLabel: 'Entrar', to: loginPath }}
    >
      {showGeneralError && (
        <ErrorAlert>
          {formErrorMessage(register.error, 'Não foi possível criar a conta. Tente de novo.')}
        </ErrorAlert>
      )}
      <form noValidate onSubmit={submit} className="flex flex-col gap-5">
        <FormField
          id="username"
          label="Nome de usuário"
          placeholder="ana_dev"
          autoComplete="username"
          autoFocus
          error={errors.username?.message}
          {...form.register('username')}
        />
        <FormField
          id="email"
          type="email"
          label="E-mail"
          placeholder="ana@exemplo.com"
          autoComplete="email"
          error={errors.email?.message}
          {...form.register('email')}
        />
        <FormField
          id="password"
          type="password"
          label="Senha"
          placeholder="••••••••"
          autoComplete="new-password"
          error={errors.password?.message}
          {...form.register('password')}
        />
        <Controller
          control={form.control}
          name="asDev"
          render={({ field }) => (
            <Label htmlFor="asDev" className="w-full">
              <Checkbox
                id="asDev"
                checked={field.value}
                onCheckedChange={(checked) => field.onChange(checked === true)}
                onBlur={field.onBlur}
              />
              Sou desenvolvedor
            </Label>
          )}
        />
        <Button type="submit" size="sm" className="w-full rounded-lg" disabled={isSubmitting}>
          {isSubmitting ? 'Criando conta…' : 'Criar conta'}
        </Button>
      </form>
    </AuthCard>
  );
}
