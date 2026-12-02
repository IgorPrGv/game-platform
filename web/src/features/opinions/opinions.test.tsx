import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { mockDb } from '@/mocks/db';
import { server } from '@/mocks/node';
import { formatRelative } from '@/shared/lib/format';
import { renderRoutes } from '@/test/render';

const CASTANHA = '/jogos/6740b0a1f0d898f00ceae101';
const HOLLOW = '/ofertas/367520';

const button = (name: string) => screen.findByRole('button', { name });
const comments = () => screen.findByRole('list', { name: 'Lista de comentários' });
const commentTexts = async () =>
  within(await comments())
    .getAllByRole('article')
    .map((article) => article.querySelector('p.whitespace-pre-line, p.italic')?.textContent);
const commentWith = (text: string) => screen.getByText(text).closest('article')!;
const heading = (name: string) => screen.findByRole('heading', { level: 2, name });

describe('reações', () => {
  it('mostra o voto da pessoa e troca de gostei para não gostei', async () => {
    mockDb.signIn('nina');
    renderRoutes(CASTANHA);

    expect(await button('Gostei · 199')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Não gostei · 13' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Não gostei · 13' }));

    expect(await button('Não gostei · 14')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Gostei · 198' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(await screen.findByText('93% positivas')).toBeInTheDocument();
  });

  it('tira o voto ao clicar de novo no mesmo botão', async () => {
    mockDb.signIn('nina');
    renderRoutes(CASTANHA);

    fireEvent.click(await button('Gostei · 199'));

    expect(await button('Gostei · 198')).toHaveAttribute('aria-pressed', 'false');
    expect(
      mockDb.reactions.some(({ itemKey }) => itemKey === 'game:6740b0a1f0d898f00ceae101'),
    ).toBe(false);
  });

  it('vota na oferta pela fileira de ações', async () => {
    mockDb.signIn('nina');
    renderRoutes('/ofertas/1388770');

    fireEvent.click(await button('Não gostei · 0'));

    expect(await button('Não gostei · 1')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Gostei · 0' })).toBeInTheDocument();
  });

  it('sem sessão, os botões levam ao login', async () => {
    renderRoutes(HOLLOW);

    expect(await screen.findByRole('link', { name: 'Gostei · 41' })).toHaveAttribute(
      'href',
      '/entrar?voltar=%2Fofertas%2F367520',
    );
  });
});

describe('comentários', () => {
  it('lista os comentários do mais novo, dez por vez, com autor e contagens', async () => {
    renderRoutes(CASTANHA);

    expect(await heading('Comentários · 13')).toBeInTheDocument();
    const texts = await commentTexts();
    expect(texts).toHaveLength(10);
    expect(texts[0]).toBe('Muito bom! A fase 3 é difícil, mas os controles respondem bem.');

    const first = commentWith(texts[0]!);
    expect(within(first).getByRole('link', { name: '@nina' })).toHaveAttribute(
      'href',
      '/perfil/nina',
    );
    expect(within(first).getByText('12 curtidas · 1 resposta')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Carregar mais comentários' }));

    await waitFor(async () => expect(await commentTexts()).toHaveLength(12));
    expect(
      screen.queryByRole('button', { name: 'Carregar mais comentários' }),
    ).not.toBeInTheDocument();
  });

  it('sem sessão, mostra o link para entrar e comentar', async () => {
    renderRoutes(HOLLOW);

    expect(await screen.findByRole('link', { name: 'Entrar para comentar' })).toHaveAttribute(
      'href',
      '/entrar?voltar=%2Fofertas%2F367520',
    );
    expect(await commentTexts()).toEqual([
      'Por esse preço vale cada centavo.',
      'Um dos melhores metroidvanias que já joguei.',
    ]);
    expect(screen.queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument();
  });

  it('publica um comentário novo no topo e atualiza a contagem', async () => {
    mockDb.signIn('nina');
    renderRoutes(HOLLOW);
    expect(await heading('Comentários · 2')).toBeInTheDocument();

    const box = screen.getByRole('textbox', { name: 'Novo comentário' });
    expect(screen.getByRole('button', { name: 'Comentar' })).toBeDisabled();
    fireEvent.change(box, { target: { value: '  Comprei na promoção.  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Comentar' }));

    expect(await heading('Comentários · 3')).toBeInTheDocument();
    await waitFor(async () => expect((await commentTexts())[0]).toBe('Comprei na promoção.'));
    const mine = commentWith('Comprei na promoção.');
    expect(within(mine).getByRole('link', { name: '@nina (você)' })).toBeInTheDocument();
    expect(within(mine).getByText('agora')).toBeInTheDocument();
    expect(box).toHaveValue('');
  });

  it('mantém o texto e avisa quando o envio falha', async () => {
    mockDb.signIn('nina');
    server.use(
      http.post('/api/v1/items/:itemKey/comments', () => HttpResponse.error(), { once: true }),
    );
    renderRoutes(HOLLOW);

    const box = await screen.findByRole('textbox', { name: 'Novo comentário' });
    fireEvent.change(box, { target: { value: 'Vale a pena.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Comentar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível comentar. Tente de novo.',
    );
    expect(box).toHaveValue('Vale a pena.');
  });

  it('só o autor vê editar e excluir; edita e marca como editado', async () => {
    mockDb.signIn('nina');
    renderRoutes(CASTANHA);
    await comments();

    expect(
      within(commentWith('A trilha do segundo mundo ficou na cabeça o dia inteiro.')).queryByRole(
        'button',
        { name: 'Editar' },
      ),
    ).not.toBeInTheDocument();

    const own = commentWith('Zerei em duas horas. Queria um modo contra o relógio.');
    fireEvent.click(within(own).getByRole('button', { name: 'Editar' }));
    const box = within(own).getByRole('textbox', { name: 'Editar comentário' });
    fireEvent.change(box, {
      target: { value: 'Zerei em duas horas e voltei para o modo difícil.' },
    });
    fireEvent.click(within(own).getByRole('button', { name: 'Salvar' }));

    await waitFor(() =>
      expect(screen.queryByRole('textbox', { name: 'Editar comentário' })).not.toBeInTheDocument(),
    );
    const edited = commentWith('Zerei em duas horas e voltei para o modo difícil.');
    expect(within(edited).getByText(/· editado/)).toBeInTheDocument();
  });

  it('exclui o próprio comentário depois de confirmar', async () => {
    mockDb.signIn('nina');
    renderRoutes(CASTANHA);
    await comments();

    const own = commentWith('Zerei em duas horas. Queria um modo contra o relógio.');
    fireEvent.click(within(own).getByRole('button', { name: 'Excluir' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Excluir comentário?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Excluir' }));

    expect(await heading('Comentários · 12')).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.queryByText('Zerei em duas horas. Queria um modo contra o relógio.'),
      ).not.toBeInTheDocument(),
    );
  });

  it('comentário com resposta fica como removido ao excluir', async () => {
    mockDb.signIn('nina');
    renderRoutes(CASTANHA);
    await comments();

    const own = commentWith('Muito bom! A fase 3 é difícil, mas os controles respondem bem.');
    fireEvent.click(within(own).getByRole('button', { name: 'Excluir' }));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Excluir' }));

    expect(await screen.findByText('Comentário removido.')).toBeInTheDocument();
    expect((await commentTexts())[0]).toBe('Comentário removido.');
  });
});

describe('formatRelative', () => {
  const now = Date.parse('2026-12-02T12:00:00.000Z');
  const ago = (minutes: number) => new Date(now - minutes * 60_000).toISOString();

  it('escreve o tempo desde o comentário', () => {
    expect(formatRelative(ago(0), now)).toBe('agora');
    expect(formatRelative(ago(5), now)).toBe('há 5 minutos');
    expect(formatRelative(ago(120), now)).toBe('há 2 horas');
    expect(formatRelative(ago(24 * 60), now)).toBe('ontem');
    expect(formatRelative(ago(3 * 24 * 60), now)).toBe('há 3 dias');
    expect(formatRelative(ago(10 * 24 * 60), now)).toBe('22/11/2026');
  });
});
