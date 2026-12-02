import type { Offer } from '@/shared/api/client';
import { formatCount } from '@/shared/lib/format';

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const time = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });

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

/** "Extremamente positivas · 97% de 300 mil" */
export const ratingSummary = ({ steamRating }: Offer) =>
  `${ratingLabel(steamRating.text)} · ${steamRating.percent}% de ${formatCount(steamRating.count)}`;
