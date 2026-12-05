import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { mockDb } from '@/mocks/db';
import { server } from '@/mocks/node';
import { testFile } from '@/test/files';
import { renderRoutes } from '@/test/render';

const title = (name: string) => screen.findByRole('heading', { level: 1, name });
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

const CAJUEIRO = '6730c0a1f0d898f00ceae902';
const PNG_BYTES = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00];
const png = (name: string) => testFile(PNG_BYTES, name, 'image/png');
const zip = (name = 'castanha-2.zip') =>
  testFile([0x50, 0x4b, 0x05, 0x06, 0, 0], name, 'application/zip');

const choose = (label: string, ...files: File[]) =>
  fireEvent.change(screen.getByLabelText(label), { target: { files } });

const rowOf = (name: string) => screen.getByRole('cell', { name }).closest('tr')!;

describe('meus jogos', () => {
  it('lista os jogos do dev com estado, versão, downloads e avaliação', async () => {
    mockDb.signIn('cajueiro');
    renderRoutes('/dev/jogos');

    expect(await title('Meus jogos')).toBeInTheDocument();
    await screen.findByRole('table');
    const mine = mockDb.games.filter(({ devId }) => devId === CAJUEIRO);
    const published = mine.filter(({ status }) => status === 'published').length;
    expect(screen.getByText(`${published} de ${mine.length}`)).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(mine.length + 1);

    const castanha = rowOf('Castanha Saltitante');
    expect(within(castanha).getByText('Publicado')).toBeInTheDocument();
    expect(within(castanha).getByText('3,4 mil')).toBeInTheDocument();
    expect(within(castanha).getByRole('link', { name: 'Castanha Saltitante' })).toHaveAttribute(
      'href',
      expect.stringMatching(/^\/jogos\//),
    );

    const secreto = rowOf('Projeto Secreto');
    expect(within(secreto).getByText('Em análise')).toBeInTheDocument();
    expect(within(secreto).getByText('Aguardando o arquivo do jogo')).toBeInTheDocument();
    expect(within(secreto).getAllByText('—')).toHaveLength(3);

    const bonus = rowOf('Fase Bônus');
    expect(within(bonus).getByText('Rejeitado')).toBeInTheDocument();
    expect(within(bonus).getByText('Imagem com arquivo inválido')).toBeInTheDocument();
    expect(within(bonus).getByText('v0.1')).toBeInTheDocument();
    expect(within(bonus).getByRole('link', { name: 'Corrigir Fase Bônus' })).toHaveAttribute(
      'href',
      '/dev/jogos/6740b0a1f0d898f00ceae198',
    );
  });

  it('convida a publicar o primeiro jogo quando a lista está vazia', async () => {
    mockDb.register({
      username: 'novato',
      email: 'novato@example.com',
      password: 'x',
      asDev: true,
    });
    renderRoutes('/dev/jogos');

    expect(await screen.findByRole('heading', { name: 'Nenhum jogo ainda' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Publicar o primeiro jogo' })).toHaveAttribute(
      'href',
      '/dev/jogos/novo',
    );
  });

  it('oferece tentar de novo quando a lista falha', async () => {
    server.use(http.get('/api/v1/me/games', () => HttpResponse.error()));
    mockDb.signIn('cajueiro');
    renderRoutes('/dev/jogos');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível carregar seus jogos.',
    );
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument();
  });
});

async function openNewGame() {
  mockDb.signIn('cajueiro');
  const result = renderRoutes('/dev/jogos/novo');
  await title('Publicar novo jogo');
  return result;
}

function fillInfo(gameTitle = 'Castanha 2') {
  fireEvent.input(screen.getByLabelText('Título'), { target: { value: gameTitle } });
  fireEvent.input(screen.getByLabelText('Descrição'), {
    target: { value: 'A volta da castanha.' },
  });
  fireEvent.change(screen.getByLabelText('Gênero'), { target: { value: 'platformer' } });
}

const createdGame = (gameTitle = 'Castanha 2') =>
  mockDb.games.find((game) => game.title === gameTitle);

describe('novo jogo', () => {
  it('pede título, gênero, capa e arquivo antes de criar o jogo', async () => {
    await openNewGame();

    press('Enviar para publicação');

    expect(await screen.findByText('Use de 3 a 80 caracteres.')).toBeInTheDocument();
    expect(screen.getByText('Escolha um gênero.')).toBeInTheDocument();
    expect(screen.getByText('Escolha a capa do jogo.')).toBeInTheDocument();
    expect(screen.getByText('Escolha o arquivo do jogo.')).toBeInTheDocument();
    expect(createdGame()).toBeUndefined();
  });

  it('recusa arquivos de tipo errado antes de enviar', async () => {
    await openNewGame();

    choose('Arquivo da capa', testFile([0x47, 0x49, 0x46], 'capa.gif', 'image/gif'));
    choose('Arquivo do jogo', testFile([1, 2, 3], 'jogo.exe', 'application/octet-stream'));

    expect(await screen.findByText('Use uma imagem JPEG ou PNG.')).toBeInTheDocument();
    expect(screen.getByText('Use um arquivo .apk ou .zip.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '+ Escolher capa' })).toBeInTheDocument();
  });

  it('cria o jogo, envia capa, imagens e build e mostra a publicação', async () => {
    mockDb.processingMs = 0;
    await openNewGame();

    fillInfo();
    choose('Arquivo da capa', png('capa.png'));
    choose('Arquivos das imagens', png('tela-1.png'), png('tela-2.png'));
    choose('Arquivo do jogo', zip());
    expect(screen.getByText('capa.png')).toBeInTheDocument();
    expect(
      within(screen.getByRole('list', { name: 'Imagens do jogo' })).getAllByRole('img'),
    ).toHaveLength(2);

    press('Enviar para publicação');

    expect(await screen.findByRole('status')).toHaveTextContent('Jogo publicado.');
    expect(screen.getAllByText('Aprovada')).toHaveLength(3);
    expect(screen.getByText('Enviado')).toBeInTheDocument();
    expect(screen.getByLabelText('Título')).toBeDisabled();

    const game = createdGame()!;
    expect(game.status).toBe('published');
    expect(game.genre).toBe('platformer');
    expect(game.uploads?.imageMediaIds).toHaveLength(2);
    expect(game.version?.label).toBe('1.0');
    expect(screen.getByRole('link', { name: 'Ver página do jogo' })).toHaveAttribute(
      'href',
      `/jogos/${game.id}`,
    );
  });

  it('mostra a imagem recusada e publica depois de removê-la', async () => {
    mockDb.processingMs = 0;
    await openNewGame();

    fillInfo();
    choose('Arquivo da capa', png('capa.png'));
    choose('Arquivos das imagens', testFile([0x47, 0x49, 0x46, 0x38], 'falsa.png', 'image/png'));
    choose('Arquivo do jogo', zip());
    press('Enviar para publicação');

    expect(await screen.findByText('Recusada')).toBeInTheDocument();
    expect(screen.getByText('A imagem não é um JPEG ou PNG válido.')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Uma imagem foi recusada.');
    expect(createdGame()?.status).toBe('rejected');

    press('Remover imagem 1');

    expect(await screen.findByRole('status')).toHaveTextContent('Jogo publicado.');
    expect(createdGame()?.uploads?.imageMediaIds).toHaveLength(0);
  });

  it('repete só o build que falhou, sem criar o jogo outra vez', async () => {
    mockDb.processingMs = 0;
    let completes = 0;
    server.use(
      http.post('/api/v1/games/:id/versions/:versionId/complete', () => {
        completes += 1;
        if (completes > 1) return undefined;
        return HttpResponse.json(
          {
            type: 'about:blank',
            title: 'Conflict',
            status: 409,
            code: 'invalid_state',
            detail: 'x',
            requestId: 'r',
          },
          { status: 409 },
        );
      }),
    );
    await openNewGame();

    fillInfo();
    choose('Arquivo da capa', png('capa.png'));
    choose('Arquivo do jogo', zip());
    press('Enviar para publicação');

    expect(
      await screen.findByText('Não foi possível enviar o arquivo do jogo.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Aprovada')).toBeInTheDocument();

    press('Enviar de novo');

    expect(await screen.findByRole('status')).toHaveTextContent('Jogo publicado.');
    expect(mockDb.games.filter((game) => game.title === 'Castanha 2')).toHaveLength(1);
    expect(createdGame()?.uploads?.versions).toHaveLength(2);
  });

  it('avisa quando o jogo não pode ser criado', async () => {
    server.use(http.post('/api/v1/games', () => HttpResponse.error()));
    await openNewGame();

    fillInfo();
    choose('Arquivo da capa', png('capa.png'));
    choose('Arquivo do jogo', zip());
    press('Enviar para publicação');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível criar o jogo. Tente de novo.',
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Enviar para publicação' })).toBeEnabled(),
    );
  });
});
