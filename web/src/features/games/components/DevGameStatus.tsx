import type { Game } from '@/shared/api/client';
import { Badge } from '@/shared/ui/badge';

const rejectNotes: Record<NonNullable<Game['rejectReason']>, string> = {
  invalid_image: 'Imagem com arquivo inválido',
  flagged: 'Imagem recusada pela moderação',
  unavailable: 'Imagem não processada',
};

/** Estado do jogo para o dono (coluna "Estado" do Figma T9), com o motivo ou o que falta. */
export function DevGameStatus({ game }: { game: Game }) {
  if (game.status === 'rejected') {
    return (
      <div className="flex flex-col items-start gap-1">
        <Badge variant="destructive">Rejeitado</Badge>
        <p className="text-xs leading-4 text-destructive">
          {rejectNotes[game.rejectReason ?? 'unavailable']}
        </p>
      </div>
    );
  }
  if (game.status === 'pending') {
    return (
      <div className="flex flex-col items-start gap-1">
        <Badge variant="warning">Em análise</Badge>
        <p className="text-xs leading-4 text-muted-foreground">
          {game.currentVersion ? 'Processando as imagens' : 'Aguardando o arquivo do jogo'}
        </p>
      </div>
    );
  }
  return <Badge variant="success">Publicado</Badge>;
}
