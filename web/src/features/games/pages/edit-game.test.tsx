import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { mockDb } from '@/mocks/db';
import { server } from '@/mocks/node';
import { testFile } from '@/test/files';
import { renderRoutes } from '@/test/render';

const CASTANHA = '6740b0a1f0d898f00ceae101';
const BONUS = '6740b0a1f0d898f00ceae198';
const PNG_BYTES = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00];
const png = (name: string) => testFile(PNG_BYTES, name, 'image/png');
const zip = (name = 'castanha-2.zip') =>
  testFile([0x50, 0x4b, 0x05, 0x06, 0, 0], name, 'application/zip');

const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const choose = (label: string, file: File) =>
  fireEvent.change(screen.getByLabelText(label), { target: { files: [file] } });
const gameById = (id: string) => mockDb.games.find((game) => game.id === id);

async function openEdit(id: string, title: string) {
  mockDb.signIn('cajueiro');
  const result = renderRoutes(`/dev/jogos/${id}`);
  await screen.findByRole('heading', { level: 1, name: title });
  return result;
}

describe('editar jogo', () => {
  it('mostra os dados, a capa, as imagens e o histórico de versões', async () => {
    await openEdit(CASTANHA, 'Castanha Saltitante');

    expect(screen.getByLabelText('Título')).toHaveValue('Castanha Saltitante');
    expect(screen.getByLabelText('Gênero')).toHaveValue('platformer');
    expect(screen.getByText('Publicado')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Capa' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Trocar capa' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remover imagem 1' })).toBeInTheDocument();

    const versions = await screen.findByRole('list', { name: 'Versões do jogo' });
    const items = within(versions).getAllByRole('listitem');
    expect(items.map((item) => item.textContent)).toEqual([
      expect.stringContaining('v1.2'),
      expect.stringContaining('v1.1'),
      expect.stringContaining('v1.0'),
    ]);
    expect(within(items[0]!).getByText('Atual')).toBeInTheDocument();
    expect(within(items[0]!).getByText('Fase 3 mais fácil')).toBeInTheDocument();
    expect(within(items[1]!).getByText('12/11/2026 · 47 MB')).toBeInTheDocument();
  });

  it('salva título, descrição e gênero', async () => {
    await openEdit(CASTANHA, 'Castanha Saltitante');
    const save = screen.getByRole('button', { name: 'Salvar alterações' });
    expect(save).toBeDisabled();

    fireEvent.input(screen.getByLabelText('Título'), { target: { value: 'Ca' } });
    fireEvent.click(save);
    expect(await screen.findByText('Use de 3 a 80 caracteres.')).toBeInTheDocument();

    fireEvent.input(screen.getByLabelText('Título'), { target: { value: 'Castanha Turbo' } });
    fireEvent.change(screen.getByLabelText('Gênero'), { target: { value: 'racing' } });
    press('Salvar alterações');

    expect(await screen.findByRole('status')).toHaveTextContent('Alterações salvas.');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Castanha Turbo' }),
    ).toBeInTheDocument();
    expect(gameById(CASTANHA)).toMatchObject({ title: 'Castanha Turbo', genre: 'racing' });
    expect(screen.getByRole('button', { name: 'Salvar alterações' })).toBeDisabled();
  });

  it('remove a imagem recusada e o jogo volta a ser publicado', async () => {
    await openEdit(BONUS, 'Fase Bônus');

    expect(screen.getByText('Recusada')).toBeInTheDocument();
    expect(screen.getByText('Rejeitado')).toBeInTheDocument();

    press('Remover imagem 1');

    expect(await screen.findByText('Publicado')).toBeInTheDocument();
    expect(screen.queryByText('Recusada')).not.toBeInTheDocument();
    expect(gameById(BONUS)?.uploads?.imageMediaIds).toHaveLength(0);
  });

  it('troca a capa e adiciona uma imagem', async () => {
    mockDb.processingMs = 0;
    await openEdit(BONUS, 'Fase Bônus');
    const oldCover = gameById(BONUS)?.uploads?.coverMediaId;

    press('Trocar capa');
    choose('Arquivo de imagem', png('capa-nova.png'));
    await waitFor(() => expect(gameById(BONUS)?.uploads?.coverMediaId).not.toBe(oldCover));

    await waitFor(() => expect(screen.getByRole('button', { name: '+ Adicionar' })).toBeEnabled());
    press('+ Adicionar');
    choose('Arquivo de imagem', png('tela-nova.png'));

    expect(await screen.findByRole('img', { name: 'Imagem 2' })).toBeInTheDocument();
    expect(gameById(BONUS)?.uploads?.imageMediaIds).toHaveLength(2);
  });

  it('recusa uma imagem de tipo errado antes de enviar', async () => {
    await openEdit(BONUS, 'Fase Bônus');

    press('Trocar capa');
    choose('Arquivo de imagem', testFile([0x47, 0x49, 0x46], 'capa.gif', 'image/gif'));

    expect(await screen.findByText('Use uma imagem JPEG ou PNG.')).toBeInTheDocument();
  });

  it('publica uma nova versão, que passa a ser a atual', async () => {
    await openEdit(CASTANHA, 'Castanha Saltitante');
    await screen.findByRole('list', { name: 'Versões do jogo' });

    press('Publicar versão');
    expect(await screen.findByText('Use de 1 a 20 caracteres.')).toBeInTheDocument();
    expect(screen.getByText('Escolha o arquivo do jogo.')).toBeInTheDocument();

    press('Nova versão');
    expect(screen.getByLabelText('Rótulo')).toHaveFocus();
    fireEvent.input(screen.getByLabelText('Rótulo'), { target: { value: '1.3' } });
    fireEvent.input(screen.getByLabelText('Notas'), { target: { value: 'Mundo 4' } });
    choose('Arquivo da versão', zip());
    expect(screen.getByText('castanha-2.zip')).toBeInTheDocument();
    press('Publicar versão');

    expect(await screen.findByRole('status')).toHaveTextContent('Versão v1.3 publicada.');
    const versions = screen.getByRole('list', { name: 'Versões do jogo' });
    await waitFor(() => expect(within(versions).getAllByRole('listitem')).toHaveLength(4));
    const [newest] = within(versions).getAllByRole('listitem');
    expect(newest).toHaveTextContent('v1.3');
    expect(within(newest!).getByText('Atual')).toBeInTheDocument();
    expect(screen.getByLabelText('Rótulo')).toHaveValue('');
  });

  it('avisa quando a versão não pode ser publicada', async () => {
    server.use(http.post('/api/v1/games/:id/versions', () => HttpResponse.error()));
    await openEdit(CASTANHA, 'Castanha Saltitante');

    fireEvent.input(screen.getByLabelText('Rótulo'), { target: { value: '1.3' } });
    choose('Arquivo da versão', zip());
    press('Publicar versão');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível publicar a versão.',
    );
    expect(screen.getByLabelText('Rótulo')).toHaveValue('1.3');
  });

  it('exclui o jogo depois de confirmar e volta para meus jogos', async () => {
    const { router } = await openEdit(CASTANHA, 'Castanha Saltitante');

    press('Excluir Castanha Saltitante');
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText('Excluir Castanha Saltitante?')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Excluir' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Meus jogos' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/dev/jogos');
    expect(gameById(CASTANHA)).toBeUndefined();
  });

  it('não mostra o jogo de outro dev', async () => {
    const other = mockDb.games.find((game) => game.devId !== '6730c0a1f0d898f00ceae902')!;
    mockDb.signIn('cajueiro');
    renderRoutes(`/dev/jogos/${other.id}`);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Jogo não encontrado' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voltar para meus jogos' })).toBeInTheDocument();
  });
});
