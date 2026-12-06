import { Injectable } from '@nestjs/common';
import { mongo } from 'mongoose';
import { DomainError } from '../../../shared/errors/domain-error.js';
import {
  BUILD_DOWNLOAD_SECONDS,
  BUILD_UPLOAD_SECONDS,
  GameFiles,
} from '../infrastructure/game-files.js';
import {
  gameObjectId,
  MongoGamesRepository,
  type Game,
  type GameInput,
  type MediaInfo,
  type Version,
} from '../infrastructure/mongo-games.repository.js';

interface Page {
  page: number;
  pageSize: number;
}
interface VersionInput {
  label: string;
  notes?: string;
  filename: string;
  sizeBytes: number;
}

function versionView(version: Version) {
  return {
    id: version.versionId.toHexString(),
    label: version.label,
    notes: version.notes,
    filename: version.filename,
    sizeBytes: version.sizeBytes,
    status: version.status,
    createdAt: version.createdAt.toISOString(),
  };
}

@Injectable()
export class GamesService {
  constructor(
    private readonly games: MongoGamesRepository,
    private readonly files: GameFiles,
  ) {}

  async create(ownerId: string, input: GameInput) {
    return this.details(await this.games.create(ownerId, input), true);
  }

  async list({ q, genre, page, pageSize }: Page & { q?: string; genre?: Game['genre'] }) {
    const search = q?.trim().toLowerCase();
    const { games, ...rest } = await this.games.list(
      {
        status: 'published',
        ...(genre && { genre }),
        ...(search && { titleLower: { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') } }),
      },
      page,
      pageSize,
      { publishedAt: -1, _id: -1 },
    );
    const items = await Promise.all(games.map((game) => this.card(game)));
    return { ...rest, items };
  }

  async publishedByDeveloper(ownerId: string) {
    const games = await this.games.publishedByDeveloper(ownerId);
    return Promise.all(games.map((game) => this.card(game)));
  }

  private async card(game: Game) {
    const [images, author, stats] = await Promise.all([
      this.games.gameMedia(game),
      this.games.author(game),
      this.games.stats(game._id),
    ]);
    const cover = game.coverMediaId ? images[0] : undefined;
    return {
      id: game._id.toHexString(),
      title: game.title,
      genre: game.genre,
      coverUrl: await this.files.imageUrl(cover?.key),
      thumbUrl: await this.files.imageUrl(cover?.thumbKey),
      devUsername: author.username,
      downloadCount: game.downloadCount,
      likes: stats.likes,
    };
  }

  async mine(ownerId: string, { page, pageSize }: Page) {
    const { games, ...rest } = await this.games.list(
      { devId: new mongo.ObjectId(ownerId) },
      page,
      pageSize,
      { createdAt: -1, _id: -1 },
    );
    return { ...rest, items: await Promise.all(games.map((game) => this.details(game, true))) };
  }

  async get(id: string, userId?: string) {
    const game = await this.games.find(id);
    const owner = !!game && game.devId.toHexString() === userId;
    if (!game || (!owner && game.status !== 'published')) throw new DomainError('NotFound');
    return this.details(game, owner);
  }

  async update(id: string, ownerId: string, input: Partial<GameInput>) {
    const game = await this.ownedGame(id, ownerId);
    return this.details(await this.games.update(game, input), true);
  }

  async removeImage(id: string, mediaId: string, ownerId: string) {
    const game = await this.ownedGame(id, ownerId);
    const media = gameObjectId(mediaId);
    if (!media) throw new DomainError('NotFound');
    await this.files.remove(await this.games.detachImage(game, media));
  }

  async remove(id: string, ownerId: string) {
    const game = await this.ownedGame(id, ownerId);
    await this.files.remove(await this.games.remove(game));
  }

  async versions(id: string, ownerId: string) {
    const game = await this.ownedGame(id, ownerId);
    return [...game.versions]
      .sort(
        (left, right) =>
          right.createdAt.getTime() - left.createdAt.getTime() ||
          right.versionId.toHexString().localeCompare(left.versionId.toHexString()),
      )
      .map(versionView);
  }

  async createVersion(
    id: string,
    ownerId: string,
    { label, notes, filename, sizeBytes }: VersionInput,
  ) {
    const game = await this.ownedGame(id, ownerId);
    if (game.versions.length >= 20) throw new DomainError('Conflict');
    const versionId = new mongo.ObjectId();
    const fileKey = `games/${game._id.toHexString()}/${versionId.toHexString()}/${filename}`;
    const createdAt = new Date();
    const upload = await this.files.issueUpload(fileKey);
    await this.games.addVersion(game, {
      versionId,
      label,
      notes: notes ?? '',
      filename,
      declaredSize: sizeBytes,
      fileKey,
      createdAt,
      status: 'pending',
    });
    return {
      versionId: versionId.toHexString(),
      upload,
      expiresAt: new Date(createdAt.getTime() + BUILD_UPLOAD_SECONDS * 1000).toISOString(),
    };
  }

  async completeVersion(id: string, versionId: string, ownerId: string) {
    const game = await this.ownedGame(id, ownerId);
    const version = game.versions.find(
      (item) => item.versionId.toHexString() === versionId.toLowerCase(),
    );
    if (!version) throw new DomainError('NotFound');
    if (version.status === 'ready') {
      await this.games.refreshPublication(game._id);
      return versionView(version);
    }
    const uploaded = await this.files.inspect(version.fileKey);
    if (!uploaded || uploaded.size !== version.declaredSize) throw new DomainError('Conflict');
    return versionView(await this.games.finishVersion(game, version, uploaded.versionId));
  }

  async download(id: string, userId: string) {
    const game = await this.games.find(id);
    if (!game || game.status !== 'published')
      throw new DomainError('NotFound', 'game_not_available');
    if (!(await this.games.inLibrary(game, userId)))
      throw new DomainError('Forbidden', 'not_in_library');
    const version = game.versions.find((item) => item.versionId.equals(game.currentVersionId));
    if (version?.status !== 'ready' || !version.sizeBytes)
      throw new DomainError('NotFound', 'game_not_available');
    const issuedAt = Date.now();
    const url = await this.files.download(version);
    if (!(await this.games.countDownload(game, version)))
      throw new DomainError('NotFound', 'game_not_available');
    return {
      url,
      expiresAt: new Date(issuedAt + BUILD_DOWNLOAD_SECONDS * 1000).toISOString(),
      filename: version.filename,
      sizeBytes: version.sizeBytes,
    };
  }

  private async ownedGame(id: string, ownerId: string) {
    const game = await this.games.find(id);
    if (!game) throw new DomainError('NotFound');
    if (game.devId.toHexString() !== ownerId) throw new DomainError('Forbidden');
    return game;
  }

  /** Estado de cada imagem para o dono, como em `GET /media/{id}`; sem registro, conta como indisponível. */
  private async mediaView(
    media: MediaInfo | undefined,
    id: mongo.ObjectId,
    purpose: 'game-cover' | 'game-image',
  ) {
    const status = media?.status ?? 'rejected';
    return {
      id: id.toHexString(),
      purpose,
      status,
      ...(status === 'ready' &&
        media?.key &&
        media.thumbKey && {
          url: await this.files.imageUrl(media.key),
          thumbUrl: await this.files.imageUrl(media.thumbKey),
        }),
      ...(status === 'rejected' && { reason: media?.reason ?? 'unavailable' }),
    };
  }

  private async details(game: Game, owner: boolean) {
    const [images, author, stats] = await Promise.all([
      this.games.gameMedia(game),
      this.games.author(game),
      this.games.stats(game._id),
    ]);
    const cover = game.coverMediaId ? images[0] : undefined;
    const screenshots = game.coverMediaId ? images.slice(1) : images;
    const current = game.versions.find((version) =>
      version.versionId.equals(game.currentVersionId),
    );
    const currentVersion = current?.sizeBytes
      ? {
          id: current.versionId.toHexString(),
          label: current.label,
          notes: current.notes,
          sizeBytes: current.sizeBytes,
          createdAt: current.createdAt.toISOString(),
        }
      : undefined;
    const imageUrls = await Promise.all(
      screenshots.flatMap((image) =>
        image?.status === 'ready' && image.key ? [this.files.imageUrl(image.key)] : [],
      ),
    );
    return {
      id: game._id.toHexString(),
      title: game.title,
      description: game.description,
      genre: game.genre,
      coverUrl: cover?.status === 'ready' ? await this.files.imageUrl(cover.key) : undefined,
      imageUrls: imageUrls.filter((url): url is string => !!url),
      dev: {
        username: author.username,
        displayName: author.displayName,
        avatarUrl: await this.files.imageUrl(author.avatarKey),
      },
      currentVersion,
      downloadCount: game.downloadCount,
      ...stats,
      createdAt: game.createdAt.toISOString(),
      publishedAt: game.publishedAt?.toISOString(),
      ...(owner && {
        status: game.status,
        rejectReason: game.rejectReason,
        ...(game.coverMediaId && {
          coverMedia: await this.mediaView(cover, game.coverMediaId, 'game-cover'),
        }),
        imageMedia: await Promise.all(
          game.imageMediaIds.map((mediaId, index) =>
            this.mediaView(screenshots[index], mediaId, 'game-image'),
          ),
        ),
      }),
    };
  }
}
