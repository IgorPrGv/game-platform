import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/utils';

/** Bloco cinza no lugar do conteúdo que ainda está carregando. */
export function Skeleton({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div aria-hidden className={cn('animate-pulse rounded-md bg-muted', className)} {...props} />
  );
}
