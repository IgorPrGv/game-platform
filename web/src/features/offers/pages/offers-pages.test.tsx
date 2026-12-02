import { fireEvent, screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { mockDb } from '@/mocks/db';
import { server } from '@/mocks/node';
import { renderRoutes } from '@/test/render';
import { formatCount } from '@/shared/lib/format';
import { ratingSummary } from '../format';

const title = (name: string) => screen.findByRole('heading', { level: 1, name });
const cardTitles = async () => {
  const list = await screen.findByRole('list', { name: '' });
  return within(list)
    .getAllByRole('heading', { level: 2 })
    .map((heading) => heading.textContent);
};

describe('lista de ofertas', () => {
  it('mostra a primeira página pela nota da oferta, com preços e avaliação', async () => {
    renderRoutes('/');

    const titles = await cardTitles();
    expect(titles).toHaveLength(8);
    expect(titles[0]).toBe('SteamWorld Dig 2');
    expect(screen.getByText('12 ofertas')).toBeInTheDocument();
    expect(screen.getByText(/^Atualizado às \d{2}:\d{2}$/)).toBeInTheDocument();

    const hades = screen.getByRole('link', { name: 'Hades' }).closest('article')!;
    expect(within(hades).getByText('-50%')).toBeInTheDocument();
    expect(within(hades).getByText('$24.99')).toBeInTheDocument();
    expect(within(hades).getByText('$12.49')).toBeInTheDocument();
    expect(within(hades).getByText('Extremamente positivas · 98% de 254 mil')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Melhores ofertas' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('ordena pelo maior desconto e guarda a escolha no endereço', async () => {
    const { router } = renderRoutes('/');
    await cardTitles();

    fireEvent.click(screen.getByRole('link', { name: 'Maior desconto' }));

    expect(await screen.findByRole('link', { name: 'Maior desconto' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(router.state.location.search).toBe('?ordem=desconto');
    // 2064 e SteamWorld Dig 2 têm o mesmo desconto; a nota desempata.
    expect((await cardTitles()).slice(0, 2)).toEqual([
      'SteamWorld Dig 2',
      '2064: Read Only Memories',
    ]);
  });

  it('passa de página mantendo a ordenação', async () => {
    const { router } = renderRoutes('/?ordem=desconto');
    await cardTitles();

    fireEvent.click(screen.getByRole('link', { name: 'Próxima' }));

    expect(router.state.location.search).toBe('?ordem=desconto&pagina=2');
    await screen.findByRole('link', { name: 'Página 2', current: 'page' });
    expect(await cardTitles()).toHaveLength(4);
    expect(screen.getByRole('button', { name: 'Próxima' })).toBeDisabled();
  });

  it('mostra cartões vazios enquanto carrega', async () => {
    server.use(http.get('/api/v1/offers', () => new Promise<never>(() => {})));
    renderRoutes('/');

    expect(await screen.findByRole('status', { name: 'Carregando ofertas' })).toBeInTheDocument();
  });

  it('avisa quando as ofertas não carregam e tenta de novo', async () => {
    mockDb.offersAvailable = false;
    renderRoutes('/');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível carregar as ofertas.',
    );

    mockDb.offersAvailable = true;
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(await cardTitles()).toHaveLength(8);
  });

  it('oferece voltar ao início numa página além da última', async () => {
    renderRoutes('/?pagina=9');

    expect(await screen.findByText('Nenhuma oferta nesta página.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir para a primeira página' })).toHaveAttribute(
      'href',
      '/',
    );
  });

  it('abre o detalhe ao clicar no cartão', async () => {
    renderRoutes('/');
    await cardTitles();

    fireEvent.click(screen.getByRole('link', { name: 'Hollow Knight' }));

    expect(await title('Hollow Knight')).toBeInTheDocument();
  });
});

describe('detalhe da oferta', () => {
  it('mostra preço, selos, link para a loja e a atribuição', async () => {
    renderRoutes('/ofertas/367520');

    expect(await title('Hollow Knight')).toBeInTheDocument();
    expect(screen.getByText('Metacritic 87')).toBeInTheDocument();
    expect(screen.getByText('Extremamente positivas · 97%')).toBeInTheDocument();
    expect(screen.getByText('$7.49')).toBeInTheDocument();
    const store = screen.getByRole('link', { name: /Ver na loja/ });
    expect(store).toHaveAttribute('href', 'https://store.steampowered.com/app/367520');
    expect(store).toHaveAttribute('target', '_blank');
    expect(store).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.getAllByText('Dados: CheapShark').length).toBeGreaterThan(0);
    const trail = screen.getByRole('navigation', { name: 'Caminho' });
    expect(within(trail).getByRole('link', { name: 'Ofertas' })).toHaveAttribute('href', '/');
  });

  it('não mostra o selo do Metacritic quando a oferta não tem nota', async () => {
    renderRoutes('/ofertas/1388770');

    expect(await title('Cruelty Squad')).toBeInTheDocument();
    expect(screen.queryByText(/Metacritic/)).not.toBeInTheDocument();
  });

  it('avisa quando a oferta não existe mais', async () => {
    renderRoutes('/ofertas/999');

    expect(await title('Oferta não encontrada')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver as ofertas' })).toHaveAttribute('href', '/');
  });

  it('oferece tentar de novo quando a API falha', async () => {
    server.use(http.get('/api/v1/offers/:id', () => HttpResponse.error()));
    renderRoutes('/ofertas/367520');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível carregar a oferta.',
    );
  });
});

describe('formatação', () => {
  it('abrevia a quantidade de avaliações como a Steam', () => {
    expect(formatCount(850)).toBe('850');
    expect(formatCount(41_870)).toBe('42 mil');
    expect(formatCount(1_000_000)).toBe('1 mi');
    expect(formatCount(1_250_000)).toBe('1,3 mi');
  });

  it('mantém o texto original de uma avaliação desconhecida', () => {
    const offer = mockDb.offers[0]!;
    expect(ratingSummary({ ...offer, steamRating: { text: 'Novo', percent: 80, count: 12 } })).toBe(
      'Novo · 80% de 12',
    );
  });
});
