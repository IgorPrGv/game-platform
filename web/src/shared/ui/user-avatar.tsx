import { cn } from '@/shared/lib/utils';

interface UserAvatarProps {
  name: string;
  src?: string;
  className?: string;
}

/** Foto redonda do usuário, ou a inicial do nome quando não há avatar. */
export function UserAvatar({ name, src, className }: UserAvatarProps) {
  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary font-semibold text-secondary-foreground',
        className,
      )}
    >
      {src ? (
        <img src={src} alt="" className="size-full object-cover" />
      ) : (
        <span aria-hidden>{name.charAt(0).toUpperCase()}</span>
      )}
    </span>
  );
}
