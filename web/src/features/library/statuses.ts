import type { LibraryItem, LibraryStatus } from '@/shared/api/client';

/** Estados da biblioteca, com o rótulo do Figma e o valor usado no endereço (`?estado=`). */
export const LIBRARY_STATUSES: { value: LibraryStatus; label: string; slug: string }[] = [
  { value: 'wishlist', label: 'Desejo', slug: 'desejo' },
  { value: 'owned', label: 'Tenho', slug: 'tenho' },
  { value: 'playing', label: 'Jogando', slug: 'jogando' },
  { value: 'done', label: 'Zerado', slug: 'zerado' },
];

export const statusLabel = (status: LibraryStatus) =>
  LIBRARY_STATUSES.find(({ value }) => value === status)?.label ?? status;

export const statusFromSlug = (slug: string | null) =>
  LIBRARY_STATUSES.find((status) => status.slug === slug);

export type LibraryKind = LibraryItem['kind'];

/** Filtro de tipo (`?tipo=`): ofertas da Steam ou jogos publicados aqui. */
export const LIBRARY_KINDS: { value: LibraryKind; label: string; slug: string }[] = [
  { value: 'offer', label: 'Ofertas', slug: 'ofertas' },
  { value: 'game', label: 'Jogos da comunidade', slug: 'jogos' },
];

export const kindFromSlug = (slug: string | null) =>
  LIBRARY_KINDS.find((kind) => kind.slug === slug);

export const itemKeyFor = (kind: LibraryKind, refId: string) => `${kind}:${refId}`;

export const itemHref = ({ kind, refId }: Pick<LibraryItem, 'kind' | 'refId'>) =>
  kind === 'game' ? `/jogos/${refId}` : `/ofertas/${refId}`;
