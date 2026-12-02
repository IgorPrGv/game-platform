import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { mockDb } from '@/mocks/db';
import { server } from '@/mocks/node';
import type { SessionUser } from '@/shared/api/client';
import { sessionKey } from '@/shared/session/session-query';
import { renderRoutes } from '@/test/render';

const title = (name: string) => screen.findByRole('heading', { level: 1, name });
const type = (label: string, value: string) =>
  fireEvent.input(screen.getByLabelText(label), { target: { value } });
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

describe('entrar', () => {
  it('entra com o nome de usuário e volta à página pedida', async () => {
    const { router } = renderRoutes(`/entrar?voltar=${encodeURIComponent('/conta')}`);
    await title('Entrar');

    type('Usuário ou e-mail', 'nina');
    type('Senha', 'jogadora-teste');
    press('Entrar');

    expect(await title('Minha conta')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/conta');
    expect(screen.getByRole('button', { name: 'Conta de Nina' })).toBeInTheDocument();
  });

  it('entra com o e-mail e vai às ofertas sem página pedida', async () => {
    const { router } = renderRoutes('/entrar');
    await title('Entrar');

    type('Usuário ou e-mail', 'cajueiro@example.com');
    type('Senha', 'dev-teste-123');
    press('Entrar');

    expect(await title('Ofertas')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });

  it('avisa quando o usuário ou a senha estão errados e limpa a senha', async () => {
    renderRoutes('/entrar');
    await title('Entrar');

    type('Usuário ou e-mail', 'nina');
    type('Senha', 'senha-errada');
    press('Entrar');

    expect(await screen.findByRole('alert')).toHaveTextContent('Usuário ou senha inválidos.');
    expect(screen.getByLabelText('Senha')).toHaveValue('');
    expect(screen.getByLabelText('Usuário ou e-mail')).toHaveValue('nina');
  });

  it('avisa quando há tentativas demais', async () => {
    server.use(
      http.post('/api/v1/auth/login', () =>
        HttpResponse.json(
          { type: 'about:blank', title: 'Too many requests', status: 429, code: 'rate_limited' },
          { status: 429 },
        ),
      ),
    );
    renderRoutes('/entrar');
    await title('Entrar');

    type('Usuário ou e-mail', 'nina');
    type('Senha', 'jogadora-teste');
    press('Entrar');

    expect(await screen.findByRole('alert')).toHaveTextContent('Muitas tentativas seguidas.');
  });

  it('pede os campos vazios sem chamar a API', async () => {
    renderRoutes('/entrar');
    await title('Entrar');

    press('Entrar');

    expect(await screen.findByText('Informe o usuário ou o e-mail.')).toBeInTheDocument();
    expect(screen.getByText('Informe a senha.')).toBeInTheDocument();
    expect(screen.getByLabelText('Senha')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('não deixa voltar para outro site', async () => {
    const { router } = renderRoutes(`/entrar?voltar=${encodeURIComponent('//exemplo.com')}`);
    await title('Entrar');

    type('Usuário ou e-mail', 'nina');
    type('Senha', 'jogadora-teste');
    press('Entrar');

    expect(await title('Ofertas')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });

  it('manda quem já tem sessão direto para a página pedida', async () => {
    mockDb.signIn('nina');
    const { router } = renderRoutes(`/entrar?voltar=${encodeURIComponent('/biblioteca')}`);

    expect(await title('Minha biblioteca')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/biblioteca');
  });

  it('leva ao cadastro guardando a página pedida', async () => {
    const { router } = renderRoutes(`/entrar?voltar=${encodeURIComponent('/conta')}`);
    await title('Entrar');

    fireEvent.click(screen.getByRole('link', { name: 'Cadastre-se' }));

    expect(await title('Criar conta')).toBeInTheDocument();
    expect(router.state.location.search).toBe(`?voltar=${encodeURIComponent('/conta')}`);
  });
});

describe('cadastro', () => {
  const fill = (username: string, email: string) => {
    type('Nome de usuário', username);
    type('E-mail', email);
    type('Senha', 'senha-forte-1');
  };

  it('cria a conta de jogador e já entra', async () => {
    const { router, queryClient } = renderRoutes('/cadastro');
    await title('Criar conta');

    fill('ana_dev', 'ana@exemplo.com');
    press('Criar conta');

    expect(await title('Ofertas')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
    expect(queryClient.getQueryData<SessionUser>(sessionKey)).toMatchObject({
      username: 'ana_dev',
      roles: ['player'],
    });
  });

  it('cria a conta de desenvolvedor quando marcado', async () => {
    const { queryClient } = renderRoutes(`/cadastro?voltar=${encodeURIComponent('/dev/jogos')}`);
    await title('Criar conta');

    fill('estudio_ana', 'estudio@exemplo.com');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Sou desenvolvedor' }));
    press('Criar conta');

    expect(await title('Meus jogos')).toBeInTheDocument();
    expect(queryClient.getQueryData<SessionUser>(sessionKey)?.roles).toContain('dev');
  });

  it('mostra no campo quando o nome de usuário já existe', async () => {
    renderRoutes('/cadastro');
    await title('Criar conta');

    fill('nina', 'outra@exemplo.com');
    press('Criar conta');

    expect(await screen.findByText('Este nome de usuário já está em uso.')).toBeInTheDocument();
    expect(screen.getByLabelText('Nome de usuário')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('mostra no campo quando o e-mail já existe', async () => {
    renderRoutes('/cadastro');
    await title('Criar conta');

    fill('nina_dois', 'nina@example.com');
    press('Criar conta');

    expect(await screen.findByText('Este e-mail já está em uso.')).toBeInTheDocument();
  });

  it('valida os campos antes de enviar', async () => {
    renderRoutes('/cadastro');
    await title('Criar conta');

    type('Nome de usuário', 'ana.dev');
    type('E-mail', 'ana');
    type('Senha', 'curta');
    press('Criar conta');

    expect(await screen.findByText('Use de 3 a 20 letras, números ou _.')).toBeInTheDocument();
    expect(screen.getByText('Informe um e-mail válido.')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByLabelText('Senha')).toHaveAttribute('aria-invalid', 'true'),
    );
  });

  it('mostra um aviso geral quando a API falha', async () => {
    server.use(http.post('/api/v1/auth/register', () => HttpResponse.error()));
    renderRoutes('/cadastro');
    await title('Criar conta');

    fill('ana_dev', 'ana@exemplo.com');
    press('Criar conta');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível criar a conta. Tente de novo.',
    );
  });
});
