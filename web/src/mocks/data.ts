import type { Offer, SessionUser } from '@/shared/api/client';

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
