import { useState } from 'react';
import { cn } from '@/shared/lib/utils';

/** Imagem grande e miniaturas (Figma T4): a capa primeiro, depois as imagens do jogo. */
export function GameGallery({ title, images }: { title: string; images: string[] }) {
  const [selected, setSelected] = useState(0);
  const current = images[selected];

  return (
    <div className="flex flex-col gap-3">
      {current ? (
        <img
          src={current}
          alt={`${title}, imagem ${selected + 1} de ${images.length}`}
          className="aspect-video w-full rounded-lg bg-muted object-contain"
        />
      ) : (
        <div className="aspect-video w-full rounded-lg bg-muted" />
      )}
      {images.length > 1 && (
        // Capa e até 3 imagens (RF-JOG-01): quatro colunas cabem sem rolagem em qualquer largura.
        <ul aria-label="Imagens do jogo" className="grid max-w-[548px] grid-cols-4 gap-3">
          {images.map((src, index) => (
            <li key={src}>
              <button
                type="button"
                aria-label={`Mostrar imagem ${index + 1}`}
                aria-pressed={index === selected}
                onClick={() => setSelected(index)}
                className={cn(
                  'block aspect-[32/15] w-full overflow-hidden rounded-md border-2 bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                  index === selected ? 'border-primary' : 'border-transparent',
                )}
              >
                <img src={src} alt="" className="size-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
