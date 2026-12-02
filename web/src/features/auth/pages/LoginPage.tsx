import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Navigate, useNavigate, useSearchParams } from 'react-router';
import { useSession } from '@/shared/session/use-session';
import { ErrorAlert } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { formErrorMessage } from '../api-errors';
import { AuthCard } from '../components/AuthCard';
import { FormField } from '../components/FormField';
import { useLogin } from '../hooks/use-auth-mutations';
import { loginSchema, safeReturnPath, type LoginForm } from '../schemas';

export function LoginPage() {
  const [params] = useSearchParams();
  const returnTo = safeReturnPath(params.get('voltar'));
  const navigate = useNavigate();
  const { user } = useSession();
  const login = useLogin();
  const form = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { login: '', password: '' },
  });
  const { errors, isSubmitting } = form.formState;

  // Quem já tem sessão não precisa entrar de novo.
  if (user && !login.isSuccess) return <Navigate to={returnTo} replace />;

  const submit = form.handleSubmit(async (values) => {
    try {
      await login.mutateAsync(values);
      await navigate(returnTo, { replace: true });
    } catch {
      form.resetField('password');
    }
  });

  const registerPath = params.has('voltar') ? `/cadastro?${params}` : '/cadastro';

  return (
    <AuthCard
      title="Entrar"
      footer={{ question: 'Não tem conta?', linkLabel: 'Cadastre-se', to: registerPath }}
    >
      {login.isError && (
        <ErrorAlert>
          {formErrorMessage(login.error, 'Não foi possível entrar. Tente de novo.')}
        </ErrorAlert>
      )}
      <form noValidate onSubmit={submit} className="flex flex-col gap-5">
        <FormField
          id="login"
          label="Usuário ou e-mail"
          placeholder="ana_dev ou ana@exemplo.com"
          autoComplete="username"
          autoFocus
          error={errors.login?.message}
          {...form.register('login')}
        />
        <FormField
          id="password"
          type="password"
          label="Senha"
          placeholder="••••••••"
          autoComplete="current-password"
          error={errors.password?.message}
          {...form.register('password')}
        />
        <Button type="submit" size="sm" className="w-full rounded-lg" disabled={isSubmitting}>
          {isSubmitting ? 'Entrando…' : 'Entrar'}
        </Button>
      </form>
    </AuthCard>
  );
}
