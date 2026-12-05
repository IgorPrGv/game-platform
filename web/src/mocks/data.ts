import type { ApiSchemas, Offer, SessionUser } from '@/shared/api/client';

export interface MockAccount extends SessionUser {
  email: string;
  password: string;
  bio: string;
  avatarMediaId?: string;
}

/** Contas de teste das simulações. Só existem no navegador, no modo simulado e nos testes. */
export const seedAccounts: MockAccount[] = [
  {
    id: '6730c0a1f0d898f00ceae901',
    username: 'nina',
    displayName: 'Nina',
    email: 'nina@example.com',
    password: 'jogadora-teste',
    roles: ['player'],
    bio: 'Jogo de tudo um pouco, mas volto sempre para os roguelikes.',
  },
  {
    id: '6730c0a1f0d898f00ceae902',
    username: 'cajueiro',
    displayName: 'Estúdio Cajueiro',
    email: 'cajueiro@example.com',
    password: 'dev-teste-123',
    roles: ['player', 'dev'],
    bio: 'Estúdio pequeno de Fortaleza fazendo jogos de plataforma.',
  },
  {
    id: '6730c0a1f0d898f00ceae903',
    username: 'pixelados',
    displayName: 'Coletivo Pixelados',
    email: 'pixelados@example.com',
    password: 'dev-teste-456',
    roles: ['player', 'dev'],
    bio: 'Turma de Computação que publica um jogo por semestre.',
  },
];

type OfferRow = [
  steamAppID: string,
  title: string,
  salePrice: number,
  normalPrice: number,
  dealRating: number,
  ratingText: string,
  ratingPercent: number,
  ratingCount: number,
  metacritic?: number,
];

const rows: OfferRow[] = [
  ['571310', 'SteamWorld Dig 2', 1.99, 19.99, 9.8, 'Overwhelmingly Positive', 95, 3119, 85],
  ['1388770', 'Cruelty Squad', 2.99, 19.99, 9.7, 'Overwhelmingly Positive', 95, 9214],
  ['330820', '2064: Read Only Memories', 1.99, 19.99, 9.6, 'Very Positive', 86, 2017, 78],
  ['1145360', 'Hades', 12.49, 24.99, 9.4, 'Overwhelmingly Positive', 98, 254312, 93],
  ['413150', 'Stardew Valley', 8.99, 14.99, 9.2, 'Overwhelmingly Positive', 98, 650221, 89],
  ['646570', 'Slay the Spire', 6.24, 24.99, 9.1, 'Overwhelmingly Positive', 97, 121350, 89],
  ['367520', 'Hollow Knight', 7.49, 14.99, 9.0, 'Overwhelmingly Positive', 97, 412022, 87],
  ['1794680', 'Vampire Survivors', 2.49, 4.99, 8.9, 'Overwhelmingly Positive', 97, 220114],
  [
    '250900',
    'The Binding of Isaac: Rebirth',
    3.74,
    14.99,
    8.8,
    'Overwhelmingly Positive',
    97,
    180552,
    86,
  ],
  ['1062090', 'Timberborn', 20.99, 34.99, 8.6, 'Very Positive', 93, 41870],
  ['774361', 'Blasphemous', 6.24, 24.99, 8.5, 'Very Positive', 90, 33456, 78],
  ['1868140', 'Dave the Diver', 13.99, 19.99, 8.4, 'Overwhelmingly Positive', 97, 120044, 90],
];

const steamImage = (id: string, file: string) =>
  `https://cdn.cloudflare.steamstatic.com/steam/apps/${id}/${file}`;

export const seedOffers: Offer[] = rows.map(
  ([steamAppID, title, salePrice, normalPrice, dealRating, text, percent, count, metacritic]) => ({
    steamAppID,
    title,
    currency: 'USD',
    salePrice,
    normalPrice,
    savingsPercent: Math.round((1 - salePrice / normalPrice) * 10_000) / 100,
    ...(metacritic && { metacriticScore: metacritic }),
    steamRating: { text, percent, count },
    dealRating,
    imageUrl: steamImage(steamAppID, 'header.jpg'),
    thumbUrl: steamImage(steamAppID, 'capsule_231x87.jpg'),
    storeUrl: `https://store.steampowered.com/app/${steamAppID}`,
    lastChange: '2026-11-30T12:00:00.000Z',
  }),
);

export const offersUpdatedAt = '2026-12-01T12:00:00.000Z';

export type GameGenre = ApiSchemas['Game']['genre'];

/** Jogo da comunidade nas simulações; capa e imagens são desenhadas em SVG a partir do tom. */
export interface MockGame {
  id: string;
  devId: string;
  title: string;
  description: string;
  genre: GameGenre;
  hue: number;
  screens: number;
  version?: { id: string; label: string; notes: string; sizeBytes: number; createdAt: string };
  downloadCount: number;
  likes: number;
  dislikes: number;
  createdAt: string;
  publishedAt?: string;
  status: ApiSchemas['Game']['status'];
  rejectReason?: ApiSchemas['Game']['rejectReason'];
  /** Jogo criado pela tela: capa, imagens e versões enviadas; o estado sai deles. */
  uploads?: MockGameUploads;
}

/** Versão com o tamanho declarado e o que de fato chegou ao bucket simulado. */
export interface MockVersion {
  id: string;
  label: string;
  notes: string;
  filename: string;
  declaredSize: number;
  receivedBytes?: number;
  status: 'pending' | 'ready';
  createdAt: string;
}

export interface MockGameUploads {
  coverMediaId?: string;
  imageMediaIds: string[];
  versions: MockVersion[];
}

const CAJUEIRO = '6730c0a1f0d898f00ceae902';
const PIXELADOS = '6730c0a1f0d898f00ceae903';
export const MB = 1024 * 1024;

type GameRow = [
  id: string,
  devId: string,
  title: string,
  genre: GameGenre,
  hue: number,
  version: string,
  sizeMb: number,
  downloads: number,
  likes: number,
  dislikes: number,
  publishedAt: string,
  description: string,
];

const gameRows: GameRow[] = [
  [
    '6740b0a1f0d898f00ceae101',
    CAJUEIRO,
    'Castanha Saltitante',
    'platformer',
    28,
    '1.2',
    48,
    3400,
    199,
    13,
    '2026-11-20T15:00:00.000Z',
    'Corra, pule e desvie de obstáculos em fases geradas a cada partida. Trilha sonora original e três mundos.',
  ],
  [
    '6740b0a1f0d898f00ceae102',
    CAJUEIRO,
    'Pé de Caju',
    'platformer',
    95,
    '2.0',
    64,
    1900,
    108,
    12,
    '2026-11-12T15:00:00.000Z',
    'Suba a árvore mais alta da cidade antes que a ventania leve todos os cajus.',
  ],
  [
    '6740b0a1f0d898f00ceae103',
    CAJUEIRO,
    'Ventania',
    'adventure',
    190,
    '0.9',
    120,
    820,
    39,
    5,
    '2026-10-30T15:00:00.000Z',
    'Uma pipa perdida atravessa o litoral cearense em busca da criança que a soltou.',
  ],
  [
    '6740b0a1f0d898f00ceae104',
    PIXELADOS,
    'Labirinto do Benfica',
    'puzzle',
    140,
    '1.0',
    22,
    2000,
    130,
    13,
    '2026-11-18T15:00:00.000Z',
    'Monte o caminho entre os blocos do campus girando as peças do mapa.',
  ],
  [
    '6740b0a1f0d898f00ceae105',
    PIXELADOS,
    'Rota 116',
    'racing',
    0,
    '1.1',
    210,
    640,
    46,
    12,
    '2026-11-15T15:00:00.000Z',
    'Corrida de kart pela rodovia, com atalhos por dentro das cidades do caminho.',
  ],
  [
    '6740b0a1f0d898f00ceae106',
    PIXELADOS,
    'Cripta do Sertão',
    'rpg',
    265,
    '1.4',
    340,
    4800,
    286,
    15,
    '2026-11-02T15:00:00.000Z',
    'RPG por turnos em masmorras debaixo de uma cidade do interior.',
  ],
  [
    '6740b0a1f0d898f00ceae107',
    PIXELADOS,
    'Neon Iracema',
    'action',
    310,
    '1.0',
    96,
    2700,
    169,
    19,
    '2026-11-08T15:00:00.000Z',
    'Tiroteio em arena na orla, com ondas de robôs a cada noite.',
  ],
  [
    '6740b0a1f0d898f00ceae108',
    PIXELADOS,
    'Fazenda Aurora',
    'simulation',
    70,
    '0.8',
    180,
    920,
    66,
    11,
    '2026-10-25T15:00:00.000Z',
    'Cuide de uma fazenda no sertão e prepare a colheita para o período de chuva.',
  ],
  [
    '6740b0a1f0d898f00ceae109',
    PIXELADOS,
    'Torre de Ébano',
    'strategy',
    220,
    '1.3',
    75,
    1100,
    84,
    12,
    '2026-10-20T15:00:00.000Z',
    'Defenda a torre posicionando guardas e armadilhas entre as ondas.',
  ],
  [
    '6740b0a1f0d898f00ceae110',
    PIXELADOS,
    'Noite no Campus',
    'horror',
    0,
    '1.0',
    150,
    710,
    22,
    21,
    '2026-10-15T15:00:00.000Z',
    'Você ficou trancado no bloco de laboratórios depois do horário.',
  ],
];

export const seedGames: MockGame[] = [
  ...gameRows.map(
    ([
      id,
      devId,
      title,
      genre,
      hue,
      label,
      sizeMb,
      downloadCount,
      likes,
      dislikes,
      publishedAt,
      description,
    ]): MockGame => ({
      id,
      devId,
      title,
      description,
      genre,
      hue,
      screens: 3,
      version: {
        id: `v-${id}`,
        label,
        notes: id === '6740b0a1f0d898f00ceae101' ? 'Fase 3 mais fácil' : '',
        sizeBytes: sizeMb * MB,
        createdAt: publishedAt,
      },
      downloadCount,
      likes,
      dislikes,
      createdAt: publishedAt,
      publishedAt,
      status: 'published',
    }),
  ),
  {
    id: '6740b0a1f0d898f00ceae199',
    devId: CAJUEIRO,
    title: 'Projeto Secreto',
    description: 'Ainda em análise.',
    genre: 'other',
    hue: 0,
    screens: 0,
    downloadCount: 0,
    likes: 0,
    dislikes: 0,
    createdAt: '2026-12-01T15:00:00.000Z',
    status: 'pending',
  },
  {
    id: '6740b0a1f0d898f00ceae198',
    devId: CAJUEIRO,
    title: 'Fase Bônus',
    description: 'Uma das imagens foi recusada.',
    genre: 'platformer',
    hue: 40,
    screens: 1,
    version: {
      id: 'v-6740b0a1f0d898f00ceae198',
      label: '0.1',
      notes: '',
      sizeBytes: 12 * MB,
      createdAt: '2026-11-28T15:00:00.000Z',
    },
    downloadCount: 0,
    likes: 0,
    dislikes: 0,
    createdAt: '2026-11-28T15:00:00.000Z',
    status: 'rejected',
    rejectReason: 'invalid_image',
  },
];

/** Versões anteriores à atual, para o histórico da tela de edição. */
export const seedPastVersions: Record<
  string,
  { label: string; notes: string; sizeMb: number; createdAt: string }[]
> = {
  '6740b0a1f0d898f00ceae101': [
    {
      label: '1.1',
      notes: 'Correções de colisão',
      sizeMb: 47,
      createdAt: '2026-11-12T15:00:00.000Z',
    },
    { label: '1.0', notes: 'Lançamento', sizeMb: 45, createdAt: '2026-11-05T15:00:00.000Z' },
  ],
};

export type LibraryStatus = ApiSchemas['LibraryItem']['status'];

/** Item de biblioteca guardado: título e miniatura são cópias feitas ao adicionar. */
export interface MockLibraryEntry {
  userId: string;
  itemKey: string;
  title: string;
  thumbUrl?: string;
  status: LibraryStatus;
  addedAt: string;
  updatedAt: string;
}

const NINA = '6730c0a1f0d898f00ceae901';

function seedEntry(itemKey: string, status: LibraryStatus, at: string): MockLibraryEntry {
  const [kind, refId] = itemKey.split(':') as ['offer' | 'game', string];
  const game = kind === 'game' ? seedGames.find(({ id }) => id === refId) : undefined;
  const offer =
    kind === 'offer' ? seedOffers.find(({ steamAppID }) => steamAppID === refId) : undefined;
  const thumbUrl = game ? gameArt(game.title, game.hue) : offer?.thumbUrl;
  return {
    userId: NINA,
    itemKey,
    title: game?.title ?? offer?.title ?? 'Pixel Antigo',
    ...(thumbUrl && { thumbUrl }),
    status,
    addedAt: at,
    updatedAt: at,
  };
}

/**
 * Biblioteca da Nina: um jogo baixável, ofertas e um jogo que o dev excluiu
 * (o item fica, marcado como indisponível). Cripta do Sertão fica de fora de propósito.
 */
export const seedLibrary: MockLibraryEntry[] = [
  seedEntry('game:6740b0a1f0d898f00ceae101', 'playing', '2026-11-28T10:00:00.000Z'),
  seedEntry('offer:367520', 'wishlist', '2026-11-26T10:00:00.000Z'),
  seedEntry('game:6740b0a1f0d898f00ceae104', 'done', '2026-11-24T10:00:00.000Z'),
  seedEntry('offer:1145360', 'owned', '2026-11-22T10:00:00.000Z'),
  seedEntry('game:6740b0a1f0d898f00ceae000', 'wishlist', '2026-11-20T10:00:00.000Z'),
];

/** Capa ou imagem do jogo desenhada em SVG, para a simulação não depender de arquivos. */
export function gameArt(title: string, hue: number, index = 0, width = 460, height = 215) {
  const shift = (hue + index * 40) % 360;
  const label = index === 0 ? title : `${title} · ${index}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${shift} 70% 38%)"/><stop offset="1" stop-color="hsl(${(shift + 50) % 360} 65% 22%)"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/><circle cx="${width * 0.78}" cy="${height * 0.3}" r="${height * 0.22}" fill="hsl(${shift} 90% 75% / 0.35)"/><text x="24" y="${height - 28}" font-family="sans-serif" font-size="${Math.round(height / 8)}" font-weight="700" fill="white">${label}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export type Reaction = NonNullable<ApiSchemas['ItemSummary']['myReaction']>;

/** Voto de um usuário num item; as contagens do item já incluem estes votos. */
export interface MockReaction {
  userId: string;
  itemKey: string;
  value: Reaction;
}

export const seedReactions: MockReaction[] = [
  { userId: NINA, itemKey: 'game:6740b0a1f0d898f00ceae101', value: 'like' },
  { userId: NINA, itemKey: 'offer:367520', value: 'like' },
];

/** Gostei e não gostei das ofertas, que não têm contagem própria como os jogos. */
export const seedOfferVotes: Record<string, { likes: number; dislikes: number }> = {
  '367520': { likes: 41, dislikes: 3 },
  '1145360': { likes: 87, dislikes: 2 },
};

export interface MockComment {
  id: string;
  itemKey: string;
  parentId?: string;
  userId: string;
  text: string | null;
  deleted: boolean;
  /** Curtidas de quem não tem conta no mock; as das contas entram em `likedBy`. */
  likeCount: number;
  likedBy?: string[];
  createdAt: string;
  updatedAt: string;
}

const CASTANHA_KEY = 'game:6740b0a1f0d898f00ceae101';
const commentId = (index: number) => `6750c0a1f0d898f00ceae${String(index).padStart(3, '0')}`;
const minutesAgo = (base: string, minutes: number) =>
  new Date(Date.parse(base) - minutes * 60_000).toISOString();

const castanhaTexts: [userId: string, text: string, likes: number][] = [
  [NINA, 'Muito bom! A fase 3 é difícil, mas os controles respondem bem.', 12],
  [PIXELADOS, 'A trilha do segundo mundo ficou na cabeça o dia inteiro.', 5],
  [NINA, 'Zerei em duas horas. Queria um modo contra o relógio.', 3],
  [PIXELADOS, 'Rodou liso num notebook de 2015.', 2],
  [NINA, 'O pulo duplo demora um pouco para responder no teclado.', 1],
  [PIXELADOS, 'As fases geradas variam bastante, cada partida é diferente.', 4],
  [NINA, 'Joguei com controle e funcionou sem configurar nada.', 0],
  [PIXELADOS, 'Faltou só salvar o progresso no meio do mundo.', 2],
  [NINA, 'O chefe do terceiro mundo é o melhor momento do jogo.', 6],
  [PIXELADOS, 'Bom para jogar em intervalos curtos.', 0],
  [NINA, 'Baixei a v1.0 e a v1.2 corrigiu o travamento do menu.', 1],
  [PIXELADOS, 'Primeiro jogo da plataforma que eu baixei.', 0],
];

/** Horário de referência dos comentários de exemplo. */
export const commentsUpdatedAt = '2026-12-01T18:00:00.000Z';

/**
 * Castanha Saltitante tem doze comentários (dá duas páginas) e uma resposta do estúdio;
 * a oferta de Hollow Knight tem dois.
 */
export const seedComments: MockComment[] = [
  ...castanhaTexts.map(([userId, text, likeCount], index) => {
    const at = minutesAgo(commentsUpdatedAt, 120 + index * 600);
    return {
      id: commentId(index + 1),
      itemKey: CASTANHA_KEY,
      userId,
      text,
      deleted: false,
      likeCount,
      createdAt: at,
      updatedAt: at,
    };
  }),
  {
    id: commentId(50),
    itemKey: CASTANHA_KEY,
    parentId: commentId(1),
    userId: CAJUEIRO,
    text: 'Obrigado! A fase 3 fica um pouco mais fácil na v1.3.',
    deleted: false,
    likeCount: 4,
    createdAt: minutesAgo(commentsUpdatedAt, 60),
    updatedAt: minutesAgo(commentsUpdatedAt, 60),
  },
  {
    id: commentId(60),
    itemKey: 'offer:367520',
    userId: PIXELADOS,
    text: 'Por esse preço vale cada centavo.',
    deleted: false,
    likeCount: 3,
    createdAt: minutesAgo(commentsUpdatedAt, 300),
    updatedAt: minutesAgo(commentsUpdatedAt, 300),
  },
  {
    id: commentId(61),
    itemKey: 'offer:367520',
    userId: CAJUEIRO,
    text: 'Um dos melhores metroidvanias que já joguei.',
    deleted: false,
    likeCount: 1,
    createdAt: minutesAgo(commentsUpdatedAt, 2000),
    updatedAt: minutesAgo(commentsUpdatedAt, 2000),
  },
];
