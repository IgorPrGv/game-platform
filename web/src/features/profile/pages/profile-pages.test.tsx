import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { mockDb } from '@/mocks/db';
import { testFile } from '@/test/files';
import { renderRoutes } from '@/test/render';

const title = (name: string) => screen.findByRole('heading', { level: 1, name });
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

const PNG_BYTES = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00];
const imageFile = (bytes = PNG_BYTES, type = 'image/png', name = 'avatar.png') =>
  testFile(bytes, name, type);

const chooseAvatar = (file: File) =>
  fireEvent.change(screen.getByLabelText('Arquivo do avatar'), { target: { files: [file] } });

async function openAccount(username = 'nina') {
  mockDb.signIn(username);
  const result = renderRoutes('/conta');
  await title('Minha conta');
  await screen.findByLabelText('Nome de exibição');
  return result;
}

describe('minha conta', () => {
  it('mostra o nome e a bio atuais', async () => {
    await openAccount();

    expect(screen.getByLabelText('Nome de exibição')).toHaveValue('Nina');
    expect(screen.getByLabelText('Bio')).toHaveValue(
      'Jogo de tudo um pouco, mas volto sempre para os roguelikes.',
    );
    expect(screen.getByRole('button', { name: 'Salvar alterações' })).toBeDisabled();
  });

  it('salva nome e bio e atualiza o cabeçalho', async () => {
    await openAccount();

    fireEvent.input(screen.getByLabelText('Nome de exibição'), {
      target: { value: '  Nina Souza ' },
    });
    fireEvent.input(screen.getByLabelText('Bio'), { target: { value: 'Só roguelikes.' } });
    press('Salvar alterações');

    expect(await screen.findByText('Alterações salvas.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Conta de Nina Souza' })).toBeInTheDocument();
    expect(mockDb.findByLogin('nina')).toMatchObject({
      displayName: 'Nina Souza',
      bio: 'Só roguelikes.',
    });
  });

  it('pede o nome de exibição e limita a bio', async () => {
    await openAccount();

    fireEvent.input(screen.getByLabelText('Nome de exibição'), { target: { value: ' ' } });
    fireEvent.input(screen.getByLabelText('Bio'), { target: { value: 'a'.repeat(281) } });
    press('Salvar alterações');

    expect(await screen.findByText('Informe o nome de exibição.')).toBeInTheDocument();
    expect(screen.getByText('Use até 280 caracteres.')).toBeInTheDocument();
    expect(mockDb.findByLogin('nina')?.displayName).toBe('Nina');
  });

  it('envia o avatar, espera o processamento e aplica no perfil', async () => {
    mockDb.processingMs = 0;
    await openAccount();

    chooseAvatar(imageFile());

    expect(await screen.findByText('Aprovado')).toBeInTheDocument();
    const header = screen.getByRole('button', { name: 'Conta de Nina' });
    expect(within(header).getByRole('presentation')).toHaveAttribute(
      'src',
      expect.stringMatching(/^data:image\/png;base64,/),
    );
    expect(mockDb.findByLogin('nina')?.avatarMediaId).toBeDefined();
    expect(screen.getByRole('button', { name: 'Trocar avatar' })).toBeEnabled();
  });

  it('mostra "Em análise" enquanto a imagem é processada', async () => {
    mockDb.processingMs = 60_000;
    await openAccount();

    chooseAvatar(imageFile());

    expect(await screen.findByText('Em análise')).toBeInTheDocument();
    expect(screen.getByText('Novo avatar enviado')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Enviar avatar' })).toBeDisabled();
  });

  it('avisa quando o processamento recusa a imagem', async () => {
    mockDb.processingMs = 0;
    await openAccount();

    chooseAvatar(imageFile([0x47, 0x49, 0x46, 0x38], 'image/png', 'falso.png'));

    expect(await screen.findByText('Recusado')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('A imagem não é um JPEG ou PNG válido.');
    expect(mockDb.findByLogin('nina')?.avatarMediaId).toBeUndefined();
  });

  it('recusa outro tipo de arquivo antes de enviar', async () => {
    await openAccount();
    const mediaBefore = mockDb.media.size;

    chooseAvatar(imageFile([0x47, 0x49, 0x46], 'image/gif', 'anim.gif'));

    expect(await screen.findByRole('alert')).toHaveTextContent('Use uma imagem JPEG ou PNG.');
    expect(mockDb.media.size).toBe(mediaBefore);
  });

  it('habilita o papel de desenvolvedor', async () => {
    await openAccount();

    press('Habilitar desenvolvedor');

    expect(await screen.findByRole('link', { name: 'Ir para meus jogos' })).toHaveAttribute(
      'href',
      '/dev/jogos',
    );
    expect(mockDb.findByLogin('nina')?.roles).toContain('dev');
  });

  it('exclui a conta depois de confirmar e volta às ofertas', async () => {
    const { router } = await openAccount();

    press('Excluir minha conta');
    const dialog = await screen.findByRole('alertdialog', { name: 'Excluir sua conta?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Excluir conta' }));

    expect(await title('Ofertas')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
    expect(await screen.findByRole('link', { name: 'Entrar' })).toBeInTheDocument();
    expect(mockDb.findByLogin('nina')).toBeUndefined();
  });

  it('cancelar a exclusão mantém a conta', async () => {
    await openAccount();

    press('Excluir minha conta');
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(mockDb.findByLogin('nina')).toBeDefined();
  });
});

describe('perfil público', () => {
  it('mostra nome, usuário, bio e o selo de desenvolvedor, sem e-mail', async () => {
    renderRoutes('/perfil/cajueiro');

    expect(await title('Estúdio Cajueiro')).toBeInTheDocument();
    expect(screen.getByText('@cajueiro')).toBeInTheDocument();
    expect(screen.getByText('Desenvolvedor')).toBeInTheDocument();
    expect(
      screen.getByText('Estúdio pequeno de Fortaleza fazendo jogos de plataforma.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/example\.com/)).not.toBeInTheDocument();
  });

  it('não mostra o selo para quem é só jogador', async () => {
    renderRoutes('/perfil/nina');

    expect(await title('Nina')).toBeInTheDocument();
    expect(screen.queryByText('Desenvolvedor')).not.toBeInTheDocument();
  });

  it('avisa quando o perfil não existe', async () => {
    renderRoutes('/perfil/ninguem');

    expect(await title('Perfil não encontrado')).toBeInTheDocument();
  });

  it('o menu da conta leva ao próprio perfil', async () => {
    mockDb.signIn('nina');
    renderRoutes('/');

    const account = await screen.findByRole('button', { name: 'Conta de Nina' });
    fireEvent.pointerDown(account, { button: 0, ctrlKey: false });
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Meu perfil' }));

    expect(await title('Nina')).toBeInTheDocument();
  });
});
