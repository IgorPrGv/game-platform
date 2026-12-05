import { z } from 'zod';
import { GENRES } from './genres';

const genreValues = GENRES.map(({ value }) => value) as [Genre, ...Genre[]];
type Genre = (typeof GENRES)[number]['value'];

/** Mesmos limites do contrato: título de 3 a 80 caracteres e descrição de até 2000. */
export const gameInfoSchema = z.object({
  title: z.string().trim().min(3, 'Use de 3 a 80 caracteres.').max(80, 'Use de 3 a 80 caracteres.'),
  description: z.string().max(2000, 'Use até 2000 caracteres.'),
  // O campo começa vazio ("Selecione um gênero"); só um gênero da lista passa.
  genre: z.string().pipe(z.enum(genreValues, { error: 'Escolha um gênero.' })),
});

export type GameInfoInput = z.input<typeof gameInfoSchema>;
export type GameInfo = z.output<typeof gameInfoSchema>;

/** Builds aceitos (seção 5.2 do contrato): `.apk` ou `.zip` de até 100 MB, nome sem caminho. */
export const BUILD_MAX_BYTES = 104_857_600;
// eslint-disable-next-line no-control-regex
const BUILD_NAME = /^[^/:\\\x00-\x1f]+\.(?:apk|zip)$/i;

export function checkBuildFile(file: File) {
  if (!BUILD_NAME.test(file.name)) return 'Use um arquivo .apk ou .zip.';
  if (file.size > BUILD_MAX_BYTES) return 'O arquivo passa de 100 MB.';
  if (file.size === 0) return 'O arquivo está vazio.';
  return null;
}

/** Versão nova (seção 5.2 do contrato): rótulo de 1 a 20 caracteres e notas de até 1000. */
export const versionSchema = z.object({
  label: z.string().trim().min(1, 'Use de 1 a 20 caracteres.').max(20, 'Use de 1 a 20 caracteres.'),
  notes: z.string().max(1000, 'Use até 1000 caracteres.'),
});

export type VersionInput = z.infer<typeof versionSchema>;
