const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const date = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

/** Quantidade curta, como na Steam: "300 mil", "1,2 mi". */
export function formatCount(count: number) {
  if (count >= 1_000_000) return `${decimal.format(count / 1_000_000)} mi`;
  if (count >= 10_000) return `${Math.round(count / 1_000)} mil`;
  if (count >= 1_000) return `${decimal.format(count / 1_000)} mil`;
  return String(count);
}

/** Tamanho de arquivo: "820 KB", "48 MB", "1,2 GB". */
export function formatBytes(bytes: number) {
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${unit === 0 ? value : decimal.format(value >= 10 ? Math.round(value) : value)} ${units[unit]}`;
}

/** "20/11/2026" */
export const formatDate = (iso: string) => date.format(new Date(iso));

const relative = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' });
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Tempo desde a data: "agora", "há 5 minutos", "há 2 horas", "ontem"; depois de uma semana, a data. */
export function formatRelative(iso: string, now = Date.now()) {
  const elapsed = Math.max(0, now - Date.parse(iso));
  if (elapsed < MINUTE) return 'agora';
  if (elapsed < HOUR) return relative.format(-Math.floor(elapsed / MINUTE), 'minute');
  if (elapsed < DAY) return relative.format(-Math.floor(elapsed / HOUR), 'hour');
  if (elapsed < 7 * DAY) return relative.format(-Math.floor(elapsed / DAY), 'day');
  return formatDate(iso);
}
