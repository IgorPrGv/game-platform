import type { Offer } from '@/shared/api/client';

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const time = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });
const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

/** Os preços da CheapShark vêm em dólar; o Figma mostra "$7.49". */
export const formatPrice = (value: number) => usd.format(value);

export const formatDiscount = (savingsPercent: number) => `-${Math.round(savingsPercent)}%`;

export const formatUpdatedAt = (iso: string) => `Atualizado às ${time.format(new Date(iso))}`;

/** Avaliações da Steam com os rótulos da loja em português. */
const ratingLabels: Record<string, string> = {
  'Overwhelmingly Positive': 'Extremamente positivas',
  'Very Positive': 'Muito positivas',
  Positive: 'Positivas',
  'Mostly Positive': 'Ligeiramente positivas',
  Mixed: 'Neutras',
  'Mostly Negative': 'Ligeiramente negativas',
  Negative: 'Negativas',
  'Very Negative': 'Muito negativas',
  'Overwhelmingly Negative': 'Extremamente negativas',
};

export const ratingLabel = (text: string) => ratingLabels[text] ?? text;

/** Quantidade curta, como na Steam: "300 mil", "1,2 mi". */
export function formatCount(count: number) {
  if (count >= 1_000_000) return `${decimal.format(count / 1_000_000)} mi`;
  if (count >= 1_000) return `${Math.round(count / 1_000)} mil`;
  return String(count);
}

/** "Extremamente positivas · 97% de 300 mil" */
export const ratingSummary = ({ steamRating }: Offer) =>
  `${ratingLabel(steamRating.text)} · ${steamRating.percent}% de ${formatCount(steamRating.count)}`;
