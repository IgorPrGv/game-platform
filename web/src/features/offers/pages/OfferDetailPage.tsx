import { useQuery } from '@tanstack/react-query';
import { ExternalLink } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { LibraryButton } from '@/features/library/components/LibraryButton';
import { itemKeyFor } from '@/features/library/statuses';
import { CommentsSection } from '@/features/opinions/components/CommentsSection';
import { ReactionButtons } from '@/features/opinions/components/ReactionButtons';
import { ApiError } from '@/shared/api/client';
import { ErrorAlert } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Loading } from '@/shared/ui/loading';
import { PageTitle } from '@/shared/ui/page-title';
import { StateMessage } from '@/shared/ui/state-message';
import { OfferPrice } from '../components/OfferPrice';
import { ratingLabel } from '../format';
import { offerQuery } from '../hooks/offers-queries';

export function OfferDetailPage() {
  const { steamAppId = '' } = useParams();
  const { data: offer, error, isPending, refetch } = useQuery(offerQuery(steamAppId));

  if (isPending) return <Loading label="Carregando oferta" />;

  if (error) {
    if (error instanceof ApiError && error.status === 404) {
      return (
        <StateMessage title="Oferta não encontrada">
          <Button asChild variant="outline" size="sm">
            <Link to="/">Ver as ofertas</Link>
          </Button>
        </StateMessage>
      );
    }
    return (
      <div className="flex flex-col items-start gap-4">
        <ErrorAlert>Não foi possível carregar a oferta.</ErrorAlert>
        <Button variant="outline" size="sm" onClick={() => void refetch()}>
          Tentar de novo
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 md:gap-8">
      <nav aria-label="Caminho" className="text-sm leading-5 text-muted-foreground">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link to="/" className="hover:text-foreground hover:underline">
              Ofertas
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li aria-current="page">{offer.title}</li>
        </ol>
      </nav>

      <article className="flex flex-col gap-6 md:flex-row md:items-start md:gap-8">
        <img
          src={offer.imageUrl}
          alt={`Capa de ${offer.title}`}
          className="aspect-[460/215] w-full shrink-0 rounded-lg bg-muted object-cover md:w-[460px]"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <PageTitle className="leading-9">{offer.title}</PageTitle>
          <ul aria-label="Selos" className="flex flex-wrap gap-2">
            <li>
              <Badge variant="secondary">Steam</Badge>
            </li>
            {offer.metacriticScore !== undefined && (
              <li>
                <Badge>Metacritic {offer.metacriticScore}</Badge>
              </li>
            )}
            <li>
              <Badge>
                {ratingLabel(offer.steamRating.text)} · {offer.steamRating.percent}%
              </Badge>
            </li>
          </ul>
          <OfferPrice offer={offer} large />
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" className="rounded-lg px-2.5">
              <a href={offer.storeUrl} target="_blank" rel="noopener noreferrer">
                Ver na loja
                <ExternalLink aria-hidden />
                <span className="sr-only">(abre em nova aba)</span>
              </a>
            </Button>
            <LibraryButton itemKey={itemKeyFor('offer', offer.steamAppID)} />
            <ReactionButtons itemKey={itemKeyFor('offer', offer.steamAppID)} layout="inline" />
          </div>
          <p className="text-xs leading-4 text-muted-foreground">Dados: CheapShark</p>
        </div>
      </article>

      <div className="border-t pt-6 md:pt-8">
        <div className="lg:max-w-[792px]">
          <CommentsSection itemKey={itemKeyFor('offer', offer.steamAppID)} />
        </div>
      </div>
    </div>
  );
}
