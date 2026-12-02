import { Link, type To } from 'react-router';
import { cn } from '@/shared/lib/utils';

export interface SegmentedOption {
  label: string;
  to: To;
  active: boolean;
}

/** Abas em fundo cinza (Tabs do Figma); cada opção é um link, então a escolha fica no endereço. */
export function SegmentedNav({ label, options }: { label: string; options: SegmentedOption[] }) {
  return (
    <nav aria-label={label} className="flex w-full rounded-lg bg-muted p-[3px] sm:w-auto">
      {options.map((option) => (
        <Link
          key={option.label}
          to={option.to}
          aria-current={option.active ? 'page' : undefined}
          className={cn(
            'flex h-[25px] flex-1 items-center justify-center rounded-md px-2.5 text-sm leading-5 font-medium whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:flex-none',
            option.active
              ? 'bg-background text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {option.label}
        </Link>
      ))}
    </nav>
  );
}
