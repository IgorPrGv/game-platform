import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import type { Game } from '@/shared/api/client';
import { formatCount } from '@/shared/lib/format';
import { ErrorAlert } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { Loading } from '@/shared/ui/loading';
import { PageTitle } from '@/shared/ui/page-title';
import { Pagination } from '@/shared/ui/pagination';
import { DevGameStatus } from '../components/DevGameStatus';
import { MY_GAMES_PAGE_SIZE, myGamesQuery } from '../hooks/games-queries';
import { positiveShare } from '../rating';
import { versionLabel } from '../versions';

const action = 'h-7 rounded-md px-2.5 text-xs leading-4';

/** Meus jogos (Figma T9): resumo, e cada jogo com estado, versão atual, downloads e avaliação. */
export function MyGamesPage() {
  const [params] = useSearchParams();
  const requested = Number(params.get('pagina'));
  const page = Number.isInteger(requested) && requested > 1 ? requested : 1;
  const games = useQuery(myGamesQuery(page));
  const data = games.data;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <PageTitle>Meus jogos</PageTitle>
        </div>
        <Button asChild className="h-8 rounded-lg px-2.5">
          <Link to="/dev/jogos/novo">Novo jogo</Link>
        </Button>
      </div>

      {!data ? (
        games.isError ? (
          <div className="flex flex-col items-start gap-4">
            <ErrorAlert>Não foi possível carregar seus jogos.</ErrorAlert>
            <Button variant="outline" size="sm" onClick={() => void games.refetch()}>
              Tentar de novo
            </Button>
          </div>
        ) : (
          <Loading label="Carregando seus jogos" />
        )
      ) : data.total === 0 ? (
        <section className="flex flex-col items-center gap-4 rounded-lg border bg-card px-6 py-16 text-center">
          <h2 className="text-xl leading-7 font-semibold">Nenhum jogo ainda</h2>
          <Button asChild>
            <Link to="/dev/jogos/novo">Publicar o primeiro jogo</Link>
          </Button>
        </section>
      ) : (
        <>
          <Summary games={data.items} total={data.total} />
          <GamesTable games={data.items} />
          <Pagination
            page={page}
            totalPages={Math.ceil(data.total / MY_GAMES_PAGE_SIZE)}
            hrefFor={(target) => (target > 1 ? `?pagina=${target}` : '?')}
          />
        </>
      )}
    </div>
  );
}

function Summary({ games, total }: { games: Game[]; total: number }) {
  const published = games.filter((game) => game.status === 'published').length;
  const downloads = games.reduce((sum, game) => sum + game.downloadCount, 0);
  const share = positiveShare(
    games.reduce((sum, game) => sum + game.likes, 0),
    games.reduce((sum, game) => sum + game.dislikes, 0),
  );
  const cards = [
    { label: 'Jogos publicados', value: `${published} de ${total}` },
    { label: 'Downloads', value: formatCount(downloads) },
    { label: 'Avaliação média', value: share ? `${share.percent}% positivas` : '—' },
  ];

  return (
    <dl className="grid gap-6 sm:grid-cols-3">
      {cards.map(({ label, value }) => (
        <div
          key={label}
          className="flex flex-col gap-1 rounded-lg border bg-card p-6 text-card-foreground"
        >
          <dt className="text-sm leading-5 text-muted-foreground">{label}</dt>
          <dd className="text-2xl leading-8 font-bold">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function GamesTable({ games }: { games: Game[] }) {
  return (
    <div className="relative overflow-x-auto rounded-lg border bg-card text-card-foreground">
      <table className="w-full min-w-[880px] text-sm leading-5">
        <thead className="border-b bg-muted text-left text-xs leading-4 font-semibold text-muted-foreground">
          <tr>
            <th scope="col" className="px-4 py-2.5 font-semibold">
              Jogo
            </th>
            <th scope="col" className="w-[220px] py-2.5 font-semibold">
              Estado
            </th>
            <th scope="col" className="w-[120px] py-2.5 font-semibold">
              Versão
            </th>
            <th scope="col" className="w-[140px] py-2.5 font-semibold">
              Downloads
            </th>
            <th scope="col" className="w-[160px] py-2.5 font-semibold">
              Avaliação
            </th>
            <th scope="col" className="w-[200px] py-2.5 pr-4">
              <span className="sr-only">Ações</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {games.map((game) => (
            <GameRow key={game.id} game={game} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function GameRow({ game }: { game: Game }) {
  const published = game.status === 'published';
  const share = positiveShare(game.likes, game.dislikes);
  const edit = `/dev/jogos/${game.id}`;

  return (
    <tr className="border-b last:border-b-0">
      <td className="px-4 py-3.5">
        <div className="flex items-center gap-2">
          {game.coverUrl ? (
            <img
              src={game.coverUrl}
              alt=""
              loading="lazy"
              className="h-[30px] w-16 shrink-0 rounded-sm bg-muted object-cover"
            />
          ) : (
            <div className="h-[30px] w-16 shrink-0 rounded-sm bg-muted" />
          )}
          <span className="font-semibold">
            {published ? (
              <Link to={`/jogos/${game.id}`} className="hover:underline">
                {game.title}
              </Link>
            ) : (
              game.title
            )}
          </span>
        </div>
      </td>
      <td className="py-3.5">
        <DevGameStatus game={game} />
      </td>
      <td className="py-3.5">
        {game.currentVersion ? versionLabel(game.currentVersion.label) : '—'}
      </td>
      <td className="py-3.5">{published ? formatCount(game.downloadCount) : '—'}</td>
      <td className="py-3.5">
        {published && share ? `${share.percent}% · ${formatCount(share.total)}` : '—'}
      </td>
      <td className="py-3.5 pr-4">
        <div className="flex items-center justify-end gap-2">
          <Button asChild variant="outline" className={action}>
            <Link
              to={edit}
              aria-label={`${game.status === 'rejected' ? 'Corrigir' : 'Editar'} ${game.title}`}
            >
              {game.status === 'rejected' ? 'Corrigir' : 'Editar'}
            </Link>
          </Button>
          <Button asChild variant="ghost" className={action}>
            <Link to={`${edit}#versoes`} aria-label={`Versões de ${game.title}`}>
              Versões
            </Link>
          </Button>
        </div>
      </td>
    </tr>
  );
}
