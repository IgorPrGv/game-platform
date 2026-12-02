/** Parcela de "Gostei" entre as avaliações; `null` enquanto ninguém avaliou. */
export function positiveShare(likes: number, dislikes: number) {
  const total = likes + dislikes;
  if (total === 0) return null;
  return { percent: Math.round((likes / total) * 100), total };
}

/** Verde a partir de 70%, vermelho abaixo de 40%, como as faixas da Steam. */
export function ratingTone(percent: number) {
  if (percent >= 70) return 'text-success';
  if (percent < 40) return 'text-destructive';
  return 'text-foreground';
}

export const reviewsLabel = (total: number) =>
  total === 1 ? '1 avaliação' : `${total} avaliações`;
