import { Injectable } from '@nestjs/common';
import { DomainError } from '../../../shared/errors/domain-error.js';
import { UserRepository } from '../../auth/domain/user.js';
import { GamesService } from '../../games/application/games.service.js';
import { MediaService } from '../../media/application/media.service.js';

@Injectable()
export class UsersService {
  constructor(
    private readonly users: UserRepository,
    private readonly games: GamesService,
    private readonly media: MediaService,
  ) {}

  async publicProfile(username: string) {
    const user = await this.users.findPublicByUsername(username);
    if (!user) throw new DomainError('NotFound');

    const [avatarUrl, games] = await Promise.all([
      this.media.avatarUrl(user.id, user.avatarMediaId),
      user.roles.includes('dev') ? this.games.publishedByDeveloper(user.id) : undefined,
    ]);
    return {
      username: user.username,
      displayName: user.displayName,
      bio: user.bio,
      ...(avatarUrl && { avatarUrl }),
      ...(games && { games }),
    };
  }
}
