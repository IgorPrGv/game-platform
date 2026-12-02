import type { ReactNode } from 'react';
import type { LibraryStatus } from '@/shared/api/client';
import { ErrorAlert } from '@/shared/ui/alert';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import {
  libraryErrorMessage,
  useRemoveFromLibrary,
  useSetLibraryStatus,
} from '../hooks/use-library-mutations';
import { LIBRARY_STATUSES } from '../statuses';

interface StatusMenuProps {
  itemKey: string;
  /** Estado atual; sem ele, o menu adiciona o item à biblioteca. */
  current?: LibraryStatus;
  /** Botão que abre o menu. */
  children: ReactNode;
  align?: 'start' | 'end';
  /** Mostra "Remover da biblioteca" no menu; a linha da biblioteca tem o próprio botão. */
  removable?: boolean;
}

/** Escolha do estado (Desejo, Tenho, Jogando, Zerado) e, para quem já tem, "Remover". */
export function StatusMenu({
  itemKey,
  current,
  children,
  align = 'start',
  removable = true,
}: StatusMenuProps) {
  const setStatus = useSetLibraryStatus();
  const remove = useRemoveFromLibrary();
  const failed = setStatus.error ?? remove.error;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild disabled={setStatus.isPending || remove.isPending}>
          {children}
        </DropdownMenuTrigger>
        <DropdownMenuContent align={align}>
          <DropdownMenuRadioGroup
            value={current ?? ''}
            onValueChange={(value) => {
              remove.reset();
              setStatus.mutate({ itemKey, status: value as LibraryStatus });
            }}
          >
            {LIBRARY_STATUSES.map(({ value, label }) => (
              <DropdownMenuRadioItem key={value} value={value}>
                {label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
          {current && removable && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onSelect={() => {
                  setStatus.reset();
                  remove.mutate(itemKey);
                }}
              >
                Remover da biblioteca
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {failed && <ErrorAlert>{libraryErrorMessage(failed)}</ErrorAlert>}
    </>
  );
}
