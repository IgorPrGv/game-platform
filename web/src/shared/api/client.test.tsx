import { screen } from '@testing-library/react';
import { http } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '@/mocks/node';
import { mockDb } from '@/mocks/db';
import { renderRoutes } from '@/test/render';
import { api, ApiError, unwrap } from './client';

describe('cliente da API', () => {
  it('devolve os dados tipados pelo contrato', async () => {
    const page = await unwrap(
      api.GET('/api/v1/offers', { params: { query: { sort: 'discount', pageSize: 2 } } }),
    );

    expect(page.items).toHaveLength(2);
    expect(page.items[0]!.savingsPercent).toBeGreaterThanOrEqual(page.items[1]!.savingsPercent);
    expect(page.attribution).toBe('Dados: CheapShark');
  });

  it('transforma o problem+json do contrato em ApiError', async () => {
    const failure = unwrap(
      api.GET('/api/v1/offers/{steamAppID}', { params: { path: { steamAppID: '1' } } }),
    );

    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(failure).rejects.toMatchObject({ status: 404, code: 'not_found' });
  });

  it('leva ao login quando uma chamada responde que a sessão expirou', async () => {
    mockDb.signIn('nina');
    const { router, queryClient } = renderRoutes('/conta');
    await screen.findByRole('heading', { level: 1, name: 'Minha conta' });

    mockDb.signOut();
    server.use(
      http.get('/api/v1/library', () =>
        Response.json({ code: 'unauthenticated', status: 401 }, { status: 401 }),
      ),
    );
    await queryClient
      .fetchQuery({
        queryKey: ['library'],
        queryFn: () => unwrap(api.GET('/api/v1/library')),
      })
      .catch(() => undefined);

    expect(await screen.findByRole('heading', { level: 1, name: 'Entrar' })).toBeInTheDocument();
    expect(router.state.location.search).toBe(`?voltar=${encodeURIComponent('/conta')}`);
  });
});
