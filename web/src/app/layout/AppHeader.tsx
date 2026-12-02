import { Menu, Search } from 'lucide-react';
import type { FormEvent } from 'react';
import { Link, NavLink, useNavigate } from 'react-router';
import type { SessionUser } from '@/shared/api/client';
import { isDeveloper } from '@/shared/session/session-query';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { Input } from '@/shared/ui/input';

interface AppHeaderProps {
  user: SessionUser | null;
  onSignOut?: () => void;
}

const visitorActions = [
  { to: '/entrar', label: 'Entrar' },
  { to: '/cadastro', label: 'Cadastrar' },
];

/** Itens da navegação conforme quem está usando: visitante, jogador ou desenvolvedor. */
function navigationFor(user: SessionUser | null) {
  return [
    { to: '/', label: 'Ofertas' },
    { to: '/jogos', label: 'Catálogo' },
    ...(user ? [{ to: '/biblioteca', label: 'Biblioteca' }] : []),
    ...(user && isDeveloper(user) ? [{ to: '/dev/jogos', label: 'Meus jogos' }] : []),
  ];
}

export function AppHeader({ user, onSignOut }: AppHeaderProps) {
  const navigate = useNavigate();
  const navigation = navigationFor(user);
  const mobileItems = user ? navigation : [...navigation, ...visitorActions];

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = String(new FormData(event.currentTarget).get('q') ?? '').trim();
    void navigate(query ? `/jogos?q=${encodeURIComponent(query)}` : '/jogos');
  }

  return (
    <header className="border-b">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 md:gap-6 md:px-8">
        <Link to="/" className="text-base font-bold whitespace-nowrap md:text-lg">
          Game Platform
        </Link>

        <nav aria-label="Principal" className="hidden gap-5 md:flex">
          {navigation.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                cn(
                  'text-sm font-medium whitespace-nowrap transition-colors hover:text-foreground',
                  isActive ? 'text-foreground' : 'text-muted-foreground',
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex-1" />

        <form role="search" onSubmit={search} className="relative hidden w-64 lg:block">
          <Search
            aria-hidden
            className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            name="q"
            aria-label="Buscar jogos"
            placeholder="Buscar jogos..."
            className="h-8 pl-8"
          />
        </form>
        <Button asChild variant="ghost" size="icon" className="lg:hidden">
          <Link to="/jogos" aria-label="Ir para a busca de jogos">
            <Search />
          </Link>
        </Button>

        {user ? (
          <AccountMenu user={user} onSignOut={onSignOut} />
        ) : (
          <div className="hidden gap-2 md:flex">
            <Button asChild variant="ghost" size="sm">
              <Link to="/entrar">Entrar</Link>
            </Button>
            <Button asChild size="sm">
              <Link to="/cadastro">Cadastrar</Link>
            </Button>
          </div>
        )}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="md:hidden" aria-label="Abrir menu">
              <Menu />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {mobileItems.map((item) => (
              <DropdownMenuItem key={item.to} asChild>
                <Link to={item.to}>{item.label}</Link>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

function AccountMenu({ user, onSignOut }: AppHeaderProps & { user: SessionUser }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Conta de ${user.displayName}`}
        className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary text-sm font-semibold text-secondary-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {user.avatarUrl ? (
          <img src={user.avatarUrl} alt="" className="size-full object-cover" />
        ) : (
          user.displayName.charAt(0).toUpperCase()
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild>
          <Link to={`/perfil/${user.username}`}>Meu perfil</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/conta">Minha conta</Link>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onSignOut}>Sair</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
