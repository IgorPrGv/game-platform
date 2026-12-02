import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockDb } from '@/mocks/db';
import { server } from '@/mocks/node';
import { renderRoutes } from '@/test/render';

const title = (name: string) => screen.findByRole('heading', { level: 1, name });
const cardTitles = async () => {
  const list = await screen.findByRole('list', { name: 'Jogos' });
  return within(list)
    .getAllByRole('heading', { level: 2 })
    .map((heading) => heading.textContent);
};

/** O menu do Radix abre no `pointerdown` com o botão principal. */
const openMenu = (trigger: HTMLElement) =>
  fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false });

const CASTANHA = '6740b0a1f0d898f00ceae101';
const CRIPTA = '6740b0a1f0d898f00ceae106';
const SECRETO = '6740b0a1f0d898f00ceae199';

describe('catálogo', () => {
  it('lista os jogos publicados, do mais novo, oito por página', async () => {
    renderRoutes('/jogos');

    expect(await title('Catálogo da comunidade')).toBeInTheDocument();
    const titles = await cardTitles();
    expect(titles).toHaveLength(8);
    expect(titles[0]).toBe('Castanha Saltitante');
    expect(titles).not.toContain('Projeto Secreto');
    expect(screen.getByText('10 jogos')).toBeInTheDocument();

    const castanha = screen.getByRole('link', { name: 'Castanha Saltitante' }).closest('article')!;
    expect(within(castanha).getByText('Plataforma')).toBeInTheDocument();
    expect(within(castanha).getByText('por @cajueiro')).toBeInTheDocument();
    expect(within(castanha).getByText('199 gostaram · 3,4 mil downloads')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Castanha Saltitante' })).toHaveAttribute(
      'href',
      `/jogos/${CASTANHA}`,
    );
  });

  it('passa para a segunda página pelo endereço', async () => {
    const { router } = renderRoutes('/jogos');
    await cardTitles();

    fireEvent.click(screen.getByRole('link', { name: 'Próxima' }));

    await waitFor(() => expect(router.state.location.search).toBe('?pagina=2'));
    await waitFor(async () => expect(await cardTitles()).toHaveLength(2));
  });

  it('busca pelo título sem diferenciar acentos e guarda o termo no endereço', async () => {
    const { router } = renderRoutes('/jogos');
    await cardTitles();

    fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar por título' }), {
      target: { value: 'sertao' },
    });

    await waitFor(() => expect(router.state.location.search).toBe('?q=sertao'));
    await waitFor(async () => expect(await cardTitles()).toEqual(['Cripta do Sertão']));
    expect(screen.getByText('1 jogo')).toBeInTheDocument();
  });

  it('filtra pelo gênero', async () => {
    const { router } = renderRoutes('/jogos');
    await cardTitles();

    fireEvent.click(screen.getByRole('link', { name: 'Plataforma' }));

    await waitFor(() => expect(router.state.location.search).toBe('?genero=plataforma'));
    await waitFor(async () =>
      expect(await cardTitles()).toEqual(['Castanha Saltitante', 'Pé de Caju']),
    );
    expect(screen.getByRole('link', { name: 'Plataforma' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('avisa quando a busca não acha nada e limpa a busca', async () => {
    const { router } = renderRoutes('/jogos?q=zelda');

    expect(await screen.findByText('Nenhum jogo encontrado para “zelda”')).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Buscar por título' })).toHaveValue('zelda');

    fireEvent.click(screen.getByRole('link', { name: 'Limpar busca' }));

    expect(await cardTitles()).toHaveLength(8);
    expect(router.state.location.search).toBe('');
    expect(screen.getByRole('searchbox', { name: 'Buscar por título' })).toHaveValue('');
  });

  it('mostra o erro e tenta de novo', async () => {
    server.use(http.get('/api/v1/games', () => HttpResponse.error(), { once: true }));
    renderRoutes('/jogos');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível carregar o catálogo.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(await cardTitles()).toHaveLength(8);
  });
});

describe('detalhe do jogo', () => {
  afterEach(() => vi.restoreAllMocks());

  it('mostra imagens, versão, dev, avaliação e descrição', async () => {
    renderRoutes(`/jogos/${CASTANHA}`);

    expect(await title('Castanha Saltitante')).toBeInTheDocument();
    expect(screen.getByText('v1.2 · 48 MB')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /por @cajueiro/ })).toHaveAttribute(
      'href',
      '/perfil/cajueiro',
    );
    expect(screen.getByText('94% positivas')).toBeInTheDocument();
    expect(screen.getByText('212 avaliações')).toBeInTheDocument();
    expect(screen.getByText(/^Corra, pule e desvie/)).toBeInTheDocument();
    expect(screen.getByText('3,4 mil downloads · publicado em 20/11/2026')).toBeInTheDocument();
    const path = screen.getByRole('navigation', { name: 'Caminho' });
    expect(within(path).getByRole('link', { name: 'Catálogo' })).toHaveAttribute('href', '/jogos');
  });

  it('troca a imagem grande pela miniatura', async () => {
    renderRoutes(`/jogos/${CASTANHA}`);
    await title('Castanha Saltitante');

    expect(screen.getByAltText('Castanha Saltitante, imagem 1 de 4')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar imagem 3' }));

    expect(screen.getByAltText('Castanha Saltitante, imagem 3 de 4')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mostrar imagem 3' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('sem sessão, leva ao login e volta para o jogo', async () => {
    renderRoutes(`/jogos/${CASTANHA}`);

    expect(await screen.findByRole('link', { name: 'Entrar para baixar' })).toHaveAttribute(
      'href',
      `/entrar?voltar=%2Fjogos%2F${CASTANHA}`,
    );
  });

  it('baixa o jogo que está na biblioteca e conta o download', async () => {
    const save = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    mockDb.signIn('nina');
    renderRoutes(`/jogos/${CASTANHA}`);

    fireEvent.click(await screen.findByRole('button', { name: 'Baixar v1.2' }));

    expect(
      await screen.findByText('Download de castanha-saltitante-1.2.zip iniciado.'),
    ).toBeInTheDocument();
    expect(save).toHaveBeenCalledOnce();
    expect(save.mock.contexts[0]).toMatchObject({ download: 'castanha-saltitante-1.2.zip' });
    expect(await screen.findByText(/^3,4 mil downloads/)).toBeInTheDocument();
    expect(mockDb.games.find(({ id }) => id === CASTANHA)?.downloadCount).toBe(3401);
  });

  it('avisa quando o jogo saiu da biblioteca antes do download', async () => {
    const save = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    mockDb.signIn('nina');
    renderRoutes(`/jogos/${CASTANHA}`);
    const button = await screen.findByRole('button', { name: 'Baixar v1.2' });

    mockDb.library = [];
    fireEvent.click(button);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Adicione o jogo à biblioteca para baixar.',
    );
    expect(save).not.toHaveBeenCalled();
  });

  it('adiciona à biblioteca escolhendo o estado e libera o download', async () => {
    mockDb.signIn('nina');
    renderRoutes(`/jogos/${CRIPTA}`);

    openMenu(await screen.findByRole('button', { name: 'Adicionar à biblioteca' }));
    fireEvent.click(await screen.findByRole('menuitemradio', { name: 'Desejo' }));

    expect(await screen.findByRole('button', { name: 'Baixar v1.4' })).toBeInTheDocument();
    expect(screen.getByText('Na sua biblioteca:')).toHaveTextContent('Desejo');
    expect(mockDb.inLibrary(mockDb.sessionId!, `game:${CRIPTA}`)).toBe(true);
  });

  it('muda o estado e remove da biblioteca pelo painel', async () => {
    mockDb.signIn('nina');
    renderRoutes(`/jogos/${CASTANHA}`);
    expect(await screen.findByText('Na sua biblioteca:')).toHaveTextContent('Jogando');

    openMenu(screen.getByRole('button', { name: 'Mudar estado' }));
    fireEvent.click(await screen.findByRole('menuitemradio', { name: 'Zerado' }));
    await waitFor(() => expect(screen.getByText('Na sua biblioteca:')).toHaveTextContent('Zerado'));

    openMenu(screen.getByRole('button', { name: 'Mudar estado' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Remover da biblioteca' }));

    expect(
      await screen.findByRole('button', { name: 'Adicionar à biblioteca' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Baixar v1.2' })).not.toBeInTheDocument();
  });

  it('esconde o jogo em análise de quem não é o dono', async () => {
    renderRoutes(`/jogos/${SECRETO}`);

    expect(await title('Jogo não encontrado')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver o catálogo' })).toHaveAttribute('href', '/jogos');
  });

  it('mostra o jogo em análise para o próprio dev', async () => {
    mockDb.signIn('cajueiro');
    renderRoutes(`/jogos/${SECRETO}`);

    expect(await title('Projeto Secreto')).toBeInTheDocument();
    expect(await screen.findByText('Ainda sem versão para baixar.')).toBeInTheDocument();
    expect(screen.getByText('Ainda sem avaliações')).toBeInTheDocument();
  });
});

describe('jogos no perfil público', () => {
  it('mostra os números e os jogos publicados do dev', async () => {
    renderRoutes('/perfil/cajueiro');

    expect(await title('Estúdio Cajueiro')).toBeInTheDocument();
    const section = screen.getByRole('region', { name: 'Jogos publicados' });
    expect(
      within(section)
        .getAllByRole('heading', { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual(['Castanha Saltitante', 'Pé de Caju', 'Ventania']);
    expect(screen.getByText('6,1 mil')).toBeInTheDocument();
    expect(within(section).queryByText('Projeto Secreto')).not.toBeInTheDocument();
  });

  it('não mostra a seção para quem é só jogador', async () => {
    renderRoutes('/perfil/nina');

    expect(await title('Nina')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Jogos publicados' })).not.toBeInTheDocument();
  });
});
