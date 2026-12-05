import type {
  ApiSchemas,
  Comment,
  ItemSummary,
  GameSummary,
  LibraryItem,
  OwnGame,
  PublicProfile,
  SessionUser,
} from '@/shared/api/client';
import {
  gameArt,
  MB,
  seedAccounts,
  seedComments,
  seedGames,
  seedLibrary,
  seedOffers,
  seedOfferVotes,
  seedPastVersions,
  seedReactions,
  type GameGenre,
  type MockAccount,
  type MockComment,
  type MockGame,
  type MockLibraryEntry,
  type MockVersion,
  type Reaction,
} from './data';

const SESSION_KEY = 'mock-session';

/** Lê e grava no navegador sem quebrar quando o armazenamento estiver bloqueado. */
const storage = {
  get(): string | null {
    try {
      return globalThis.localStorage?.getItem(SESSION_KEY) ?? null;
    } catch {
      return null;
    }
  },
  set(value: string | null) {
    try {
      if (value === null) globalThis.localStorage?.removeItem(SESSION_KEY);
      else globalThis.localStorage?.setItem(SESSION_KEY, value);
    } catch {
      // Sem armazenamento, a sessão simulada dura só até recarregar a página.
    }
  },
};

type Media = ApiSchemas['Media'];

/** Mídia simulada: o "S3" guarda o arquivo como data URL e o processamento termina em `readyAt`. */
interface MockMedia {
  id: string;
  ownerId: string;
  purpose: Media['purpose'];
  /** Jogo da capa ou da imagem. */
  refId?: string;
  contentType: string;
  uploaded: boolean;
  /** Arquivo recebido não começa como JPEG nem PNG. */
  invalid: boolean;
  dataUrl?: string;
  readyAt?: number;
}

const newId = () => crypto.randomUUID().replaceAll('-', '').slice(0, 24);

/** Tempo simulado do processamento da imagem; os testes zeram. */
const DEFAULT_PROCESSING_MS = 2_000;

/** Estado em memória das simulações: contas, sessão atual (o "cookie"), mídias e ofertas. */
export const mockDb = {
  accounts: structuredClone(seedAccounts),
  offers: structuredClone(seedOffers),
  games: structuredClone(seedGames),
  library: structuredClone(seedLibrary),
  reactions: structuredClone(seedReactions),
  offerVotes: structuredClone(seedOfferVotes),
  comments: structuredClone(seedComments),
  media: new Map<string, MockMedia>(),
  sessionId: storage.get(),
  offersAvailable: true,
  processingMs: DEFAULT_PROCESSING_MS,

  reset() {
    this.accounts = structuredClone(seedAccounts);
    this.offers = structuredClone(seedOffers);
    this.games = structuredClone(seedGames);
    this.library = structuredClone(seedLibrary);
    this.reactions = structuredClone(seedReactions);
    this.offerVotes = structuredClone(seedOfferVotes);
    this.comments = structuredClone(seedComments);
    this.media = new Map();
    this.seedUploads();
    this.offersAvailable = true;
    this.processingMs = DEFAULT_PROCESSING_MS;
    this.signOut();
  },

  currentAccount() {
    return this.accounts.find(({ id }) => id === this.sessionId) ?? null;
  },

  currentUser(): SessionUser | null {
    const account = this.currentAccount();
    return account ? this.toSessionUser(account) : null;
  },

  avatarUrl(account: MockAccount) {
    return account.avatarMediaId ? this.media.get(account.avatarMediaId)?.dataUrl : undefined;
  },

  toSessionUser(account: MockAccount): SessionUser {
    const { id, username, displayName, roles } = account;
    const avatarUrl = this.avatarUrl(account);
    return { id, username, displayName, roles, ...(avatarUrl && { avatarUrl }) };
  },

  publicProfile(username: string): PublicProfile | null {
    const account = this.accounts.find((item) => item.username === username.toLowerCase());
    if (!account) return null;
    const avatarUrl = this.avatarUrl(account);
    return {
      username: account.username,
      displayName: account.displayName,
      bio: account.bio,
      ...(avatarUrl && { avatarUrl }),
      // O contrato só manda a lista de jogos para quem tem o papel de desenvolvedor.
      ...(account.roles.includes('dev') && {
        games: this.publishedGames()
          .filter((game) => game.devId === account.id)
          .map((game) => this.gameSummary(game)),
      }),
    };
  },

  signIn(username: string) {
    const account = this.accounts.find((item) => item.username === username);
    if (!account) throw new Error(`Conta simulada inexistente: ${username}`);
    this.sessionId = account.id;
    storage.set(account.id);
    return this.toSessionUser(account);
  },

  signOut() {
    this.sessionId = null;
    storage.set(null);
  },

  findByLogin(login: string) {
    const value = login.trim().toLowerCase();
    return this.accounts.find(({ username, email }) => username === value || email === value);
  },

  register(account: Pick<MockAccount, 'username' | 'email' | 'password'> & { asDev?: boolean }) {
    const created: MockAccount = {
      id: newId(),
      username: account.username.toLowerCase(),
      displayName: account.username.toLowerCase(),
      email: account.email.toLowerCase(),
      password: account.password,
      roles: account.asDev ? ['player', 'dev'] : ['player'],
      bio: '',
    };
    this.accounts.push(created);
    return this.signIn(created.username);
  },

  deleteAccount(id: string) {
    this.accounts = this.accounts.filter((account) => account.id !== id);
    this.library = this.library.filter((item) => item.userId !== id);
    for (const { itemKey } of this.reactions.filter((item) => item.userId === id)) {
      this.react(id, itemKey, null);
    }
    this.comments = this.comments.filter((comment) => comment.userId !== id);
    for (const [mediaId, item] of this.media) if (item.ownerId === id) this.media.delete(mediaId);
    this.signOut();
  },

  createMedia(ownerId: string, purpose: Media['purpose'], contentType: string, refId?: string) {
    const item: MockMedia = {
      id: newId(),
      ownerId,
      purpose,
      ...(refId && { refId }),
      contentType,
      uploaded: false,
      invalid: false,
    };
    this.media.set(item.id, item);
    return item;
  },

  /** O arquivo chegou ao "S3": começa o processamento simulado. */
  receiveUpload(mediaId: string, bytes: Uint8Array) {
    const item = this.media.get(mediaId);
    if (!item) return false;
    const png = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
    const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    item.uploaded = true;
    item.invalid = !png && !jpeg;
    item.dataUrl = `data:${png ? 'image/png' : 'image/jpeg'};base64,${toBase64(bytes)}`;
    item.readyAt = Date.now() + this.processingMs;
    return true;
  },

  /** Jogos do catálogo: só os publicados, do mais novo ao mais antigo. */
  publishedGames() {
    for (const game of this.games) this.refreshGame(game);
    return this.games
      .filter((game) => game.status === 'published')
      .sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''));
  },

  searchGames(q: string, genre?: GameGenre) {
    const term = fold(q.trim());
    return this.publishedGames().filter(
      (game) => (!term || fold(game.title).includes(term)) && (!genre || game.genre === genre),
    );
  },

  /** Jogo visível para quem pede: publicado, ou de qualquer estado para o próprio dev. */
  visibleGame(id: string) {
    const game = this.games.find((item) => item.id === id);
    if (!game) return undefined;
    this.refreshGame(game);
    return game.status === 'published' || game.devId === this.sessionId ? game : undefined;
  },

  /**
   * Capa, imagens e versões dos jogos de exemplo viram mídias e versões simuladas, como as
   * enviadas pela tela; assim o estado sai sempre delas. A última imagem de um jogo recusado
   * é a recusada.
   */
  seedUploads() {
    for (const game of this.games) {
      if (game.uploads) continue;
      const seeded = (purpose: Media['purpose'], dataUrl: string, invalid = false) => {
        const item: MockMedia = {
          id: newId(),
          ownerId: game.devId,
          purpose,
          refId: game.id,
          contentType: 'image/svg+xml',
          uploaded: true,
          invalid,
          dataUrl,
          readyAt: 0,
        };
        this.media.set(item.id, item);
        return item.id;
      };
      const version = (
        label: string,
        notes: string,
        sizeBytes: number,
        createdAt: string,
        id = newId(),
      ): MockVersion => ({
        id,
        label,
        notes,
        filename: `${fold(game.title).replace(/[^a-z0-9]+/g, '-')}-${label}.zip`,
        declaredSize: sizeBytes,
        receivedBytes: sizeBytes,
        status: 'ready',
        createdAt,
      });
      game.uploads = {
        ...(game.screens > 0 && {
          coverMediaId: seeded('game-cover', gameArt(game.title, game.hue)),
        }),
        imageMediaIds: Array.from({ length: game.screens }, (_, index) =>
          seeded(
            'game-image',
            gameArt(game.title, game.hue, index + 1, 1280, 720),
            game.status === 'rejected' && index === game.screens - 1,
          ),
        ),
        versions: [
          ...(seedPastVersions[game.id] ?? []).map(({ label, notes, sizeMb, createdAt }) =>
            version(label, notes, sizeMb * MB, createdAt),
          ),
          ...(game.version
            ? [
                version(
                  game.version.label,
                  game.version.notes,
                  game.version.sizeBytes,
                  game.version.createdAt,
                  game.version.id,
                ),
              ]
            : []),
        ],
      };
    }
  },

  updateGame(game: MockGame, changes: Partial<Pick<MockGame, 'title' | 'description' | 'genre'>>) {
    Object.assign(game, changes);
  },

  /** Some o jogo e as mídias dele; a biblioteca guarda o título e passa a indicar "removido". */
  deleteGame(game: MockGame) {
    this.games = this.games.filter(({ id }) => id !== game.id);
    for (const [mediaId, item] of this.media)
      if (item.refId === game.id) this.media.delete(mediaId);
  },

  /** Versões do jogo, das mais novas às mais antigas. */
  versions(game: MockGame) {
    return [...(game.uploads?.versions ?? [])]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((version) => this.versionView(version));
  },

  /** Jogos do dev, do mais novo ao mais antigo, em qualquer estado. */
  myGames(devId: string) {
    return this.games
      .filter((game) => game.devId === devId)
      .map((game) => this.refreshGame(game))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  createGame(devId: string, input: Pick<MockGame, 'title' | 'description' | 'genre'>) {
    const now = new Date().toISOString();
    const game: MockGame = {
      id: newId(),
      devId,
      ...input,
      hue: 0,
      screens: 0,
      downloadCount: 0,
      likes: 0,
      dislikes: 0,
      createdAt: now,
      status: 'pending',
      uploads: { imageMediaIds: [], versions: [] },
    };
    this.games.push(game);
    return game;
  },

  /** A capa nova substitui a anterior; as imagens se somam, até 3 (contadas antes de chamar). */
  attachGameMedia(game: MockGame, item: MockMedia) {
    const uploads = (game.uploads ??= { imageMediaIds: [], versions: [] });
    if (item.purpose === 'game-cover') uploads.coverMediaId = item.id;
    else uploads.imageMediaIds.push(item.id);
  },

  imageCount(game: MockGame) {
    return game.uploads ? game.uploads.imageMediaIds.length : game.screens;
  },

  removeGameImage(game: MockGame, mediaId: string) {
    const uploads = game.uploads;
    if (!uploads?.imageMediaIds.includes(mediaId)) return false;
    uploads.imageMediaIds = uploads.imageMediaIds.filter((id) => id !== mediaId);
    this.media.delete(mediaId);
    return true;
  },

  createVersion(
    game: MockGame,
    input: Pick<MockVersion, 'label' | 'notes' | 'filename'> & { sizeBytes: number },
  ) {
    const uploads = (game.uploads ??= { imageMediaIds: [], versions: [] });
    const version: MockVersion = {
      id: newId(),
      label: input.label,
      notes: input.notes,
      filename: input.filename,
      declaredSize: input.sizeBytes,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    uploads.versions.push(version);
    return version;
  },

  findVersion(game: MockGame, versionId: string) {
    return game.uploads?.versions.find(({ id }) => id === versionId);
  },

  /** O build chegou ao "S3"; a API mede o tamanho só no `complete`. */
  receiveBuild(gameId: string, versionId: string, bytes: number) {
    const game = this.games.find(({ id }) => id === gameId);
    const version = game && this.findVersion(game, versionId);
    if (!version) return false;
    version.receivedBytes = bytes;
    return true;
  },

  versionView(version: MockVersion) {
    return {
      id: version.id,
      label: version.label,
      notes: version.notes,
      filename: version.filename,
      ...(version.status === 'ready' && { sizeBytes: version.receivedBytes }),
      status: version.status,
      createdAt: version.createdAt,
    };
  },

  ownerMedia(game: MockGame) {
    const view = (id: string) => {
      const item = this.media.get(id);
      return item && this.mediaView(item);
    };
    const coverMedia = game.uploads?.coverMediaId && view(game.uploads.coverMediaId);
    return {
      ...(coverMedia && { coverMedia }),
      imageMedia: (game.uploads?.imageMediaIds ?? [])
        .map(view)
        .filter((item) => item !== undefined),
    };
  },

  /** Capa e imagens prontas do jogo enviado pela tela. */
  uploadedArt(game: MockGame) {
    const ready = (id?: string) => {
      const item = id ? this.media.get(id) : undefined;
      const view = item && this.mediaView(item);
      return view?.status === 'ready' ? view.url : undefined;
    };
    return {
      cover: ready(game.uploads?.coverMediaId),
      images: (game.uploads?.imageMediaIds ?? []).map(ready).filter((url) => url !== undefined),
    };
  },

  /**
   * Estado do jogo enviado pela tela, como a API recalcula (seção 7.2 do contrato): alguma imagem
   * recusada o recusa; capa e imagens prontas e uma versão pronta o publicam.
   */
  refreshGame(game: MockGame) {
    const uploads = game.uploads;
    if (!uploads) return game;
    const ids = [...(uploads.coverMediaId ? [uploads.coverMediaId] : []), ...uploads.imageMediaIds];
    const views = ids.map((id) => {
      const item = this.media.get(id);
      return item && this.mediaView(item);
    });
    const rejected = views.find((view) => view?.status === 'rejected');
    const current = uploads.versions
      .filter(({ status }) => status === 'ready')
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    const published =
      !!uploads.coverMediaId && !!current && views.every((view) => view?.status === 'ready');

    game.status = rejected ? 'rejected' : published ? 'published' : 'pending';
    if (rejected?.reason) game.rejectReason = rejected.reason;
    else delete game.rejectReason;
    if (current) {
      game.version = {
        id: current.id,
        label: current.label,
        notes: current.notes,
        sizeBytes: current.receivedBytes ?? current.declaredSize,
        createdAt: current.createdAt,
      };
    } else delete game.version;
    if (published) game.publishedAt ??= new Date().toISOString();
    return game;
  },

  gameSummary(game: MockGame): GameSummary {
    const dev = this.accounts.find(({ id }) => id === game.devId);
    const cover = this.uploadedArt(game).cover;
    return {
      id: game.id,
      title: game.title,
      genre: game.genre,
      ...(cover && { coverUrl: cover, thumbUrl: cover }),
      devUsername: dev?.username ?? 'removido',
      downloadCount: game.downloadCount,
      likes: game.likes,
    };
  },

  gameDetail(game: MockGame): OwnGame {
    const dev = this.accounts.find(({ id }) => id === game.devId);
    const devAvatar = dev && this.avatarUrl(dev);
    const isOwner = game.devId === this.sessionId;
    this.refreshGame(game);
    const { cover: coverUrl, images } = this.uploadedArt(game);
    return {
      id: game.id,
      title: game.title,
      description: game.description,
      genre: game.genre,
      ...(coverUrl && { coverUrl }),
      imageUrls: images,
      dev: {
        username: dev?.username ?? 'removido',
        displayName: dev?.displayName ?? 'Conta removida',
        ...(devAvatar && { avatarUrl: devAvatar }),
      },
      ...(game.version && { currentVersion: game.version }),
      downloadCount: game.downloadCount,
      likes: game.likes,
      dislikes: game.dislikes,
      commentCount: this.commentCount(`game:${game.id}`),
      createdAt: game.createdAt,
      ...(game.publishedAt && { publishedAt: game.publishedAt }),
      ...(isOwner && { status: game.status }),
      ...(isOwner && game.rejectReason && { rejectReason: game.rejectReason }),
      // Fora do contrato atual (pedido à API): a mídia de cada imagem, para o dono remover ou trocar.
      ...(isOwner && this.ownerMedia(game)),
    };
  },

  inLibrary(userId: string, itemKey: string) {
    return this.library.some((item) => item.userId === userId && item.itemKey === itemKey);
  },

  /** Jogo excluído ou fora do catálogo fica marcado; oferta expirada não (seção 3.6 do contrato). */
  libraryItem(entry: MockLibraryEntry): LibraryItem {
    const [kind, refId] = entry.itemKey.split(':') as [LibraryItem['kind'], string];
    const unavailable =
      kind === 'game' &&
      !this.games.some((game) => game.id === refId && game.status === 'published');
    return {
      itemKey: entry.itemKey,
      kind,
      refId,
      title: entry.title,
      ...(entry.thumbUrl && { thumbUrl: entry.thumbUrl }),
      status: entry.status,
      unavailable,
      addedAt: entry.addedAt,
    };
  },

  /** Título e miniatura de quem pode entrar na biblioteca agora; `undefined` se não existe. */
  libraryTarget(itemKey: string) {
    const [kind, refId] = itemKey.split(':');
    if (kind === 'offer') {
      const offer = this.offers.find(({ steamAppID }) => steamAppID === refId);
      return offer && { title: offer.title, thumbUrl: offer.thumbUrl };
    }
    const game = this.games.find(({ id }) => id === refId);
    if (!game || this.refreshGame(game).status !== 'published') return undefined;
    return { title: game.title, thumbUrl: this.gameSummary(game).thumbUrl };
  },

  /** Contagem de votos do item: a do jogo, ou a da oferta; `undefined` se o item não existe. */
  votesFor(itemKey: string) {
    const [kind, refId = ''] = itemKey.split(':');
    if (kind === 'game') return this.visibleGame(refId);
    if (!this.offers.some(({ steamAppID }) => steamAppID === refId)) return undefined;
    return (this.offerVotes[refId] ??= { likes: 0, dislikes: 0 });
  },

  /** Comentários contados direto dos registros, como pede RF-OPI-04. */
  commentCount(itemKey: string) {
    return this.comments.filter((comment) => comment.itemKey === itemKey && !comment.deleted)
      .length;
  },

  itemSummary(itemKey: string): ItemSummary | undefined {
    const votes = this.votesFor(itemKey);
    if (!votes) return undefined;
    const summary: ItemSummary = {
      itemKey,
      likes: votes.likes,
      dislikes: votes.dislikes,
      commentCount: this.commentCount(itemKey),
    };
    const userId = this.sessionId;
    if (!userId) return summary;
    const mine = this.reactions.find((item) => item.userId === userId && item.itemKey === itemKey);
    return {
      ...summary,
      ...(mine && { myReaction: mine.value }),
      inLibrary: this.inLibrary(userId, itemKey),
    };
  },

  /** Um voto por usuário e item: votar de novo troca o voto; `null` remove. */
  react(userId: string, itemKey: string, value: Reaction | null) {
    const votes = this.votesFor(itemKey);
    const index = this.reactions.findIndex(
      (item) => item.userId === userId && item.itemKey === itemKey,
    );
    const previous = this.reactions[index]?.value;
    if (previous === value) return;
    if (votes && previous === 'like') votes.likes -= 1;
    if (votes && previous === 'dislike') votes.dislikes -= 1;
    if (votes && value === 'like') votes.likes += 1;
    if (votes && value === 'dislike') votes.dislikes += 1;
    if (index >= 0) this.reactions.splice(index, 1);
    if (value) this.reactions.push({ userId, itemKey, value });
  },

  commentView(comment: MockComment): Comment {
    const author = this.accounts.find(({ id }) => id === comment.userId);
    const avatarUrl = author && this.avatarUrl(author);
    return {
      id: comment.id,
      itemKey: comment.itemKey,
      ...(comment.parentId && { parentId: comment.parentId }),
      text: comment.deleted ? null : comment.text,
      deleted: comment.deleted,
      author: {
        username: author?.username ?? 'removido',
        displayName: author?.displayName ?? 'Conta removida',
        ...(avatarUrl && { avatarUrl }),
      },
      imageUrls: [],
      likeCount: comment.likeCount + (comment.likedBy?.length ?? 0),
      replyCount: this.comments.filter(({ parentId }) => parentId === comment.id).length,
      ...(this.sessionId && { likedByMe: !!comment.likedBy?.includes(this.sessionId) }),
      createdAt: comment.createdAt,
      updatedAt: comment.updatedAt,
    };
  },

  /** Curte (`true`) ou tira a curtida (`false`); curtir duas vezes não conta em dobro. */
  likeComment(comment: MockComment, userId: string, liked: boolean) {
    const others = (comment.likedBy ?? []).filter((id) => id !== userId);
    comment.likedBy = liked ? [...others, userId] : others;
  },

  newCommentId: newId,

  mediaView(item: MockMedia): Media {
    const base = { id: item.id, purpose: item.purpose };
    if (!item.uploaded || Date.now() < (item.readyAt ?? 0)) return { ...base, status: 'pending' };
    if (item.invalid) return { ...base, status: 'rejected', reason: 'invalid_image' };
    return { ...base, status: 'ready', url: item.dataUrl, thumbUrl: item.dataUrl };
  },
};

/** Minúsculas e sem acento, para a busca achar "sertao" em "Sertão". */
const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

export function toBase64(bytes: Uint8Array) {
  let binary = '';
  for (let start = 0; start < bytes.length; start += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000));
  }
  return btoa(binary);
}

mockDb.seedUploads();
