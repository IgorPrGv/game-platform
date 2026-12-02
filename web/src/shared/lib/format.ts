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
