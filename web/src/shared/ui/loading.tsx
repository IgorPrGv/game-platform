import { LoaderCircle } from 'lucide-react';

export function Loading({ label = 'Carregando' }: { label?: string }) {
  return (
    <div role="status" className="flex justify-center py-24 text-muted-foreground">
      <LoaderCircle aria-hidden className="size-6 animate-spin" />
      <span className="sr-only">{label}</span>
    </div>
  );
}
