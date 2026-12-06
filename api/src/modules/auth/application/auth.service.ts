import { Injectable } from '@nestjs/common';
import { DomainError } from '../../../shared/errors/domain-error.js';
import { MediaService } from '../../media/application/media.service.js';
import {
  PasswordHasher,
  UserRepository,
  type ProfileChanges,
  type Role,
  type User,
} from '../domain/user.js';

interface Registration {
  username: string;
  email: string;
  password: string;
  asDev?: boolean;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly passwords: PasswordHasher,
    private readonly media: MediaService,
  ) {}

  async register({ username, email, password, asDev }: Registration) {
    const name = username.toLowerCase();
    const roles: Role[] = asDev ? ['player', 'dev'] : ['player'];
    const passwordHash = await this.passwords.hash(password);
    const user = await this.users.create({
      username: name,
      email: email.toLowerCase(),
      displayName: name,
      roles,
      passwordHash,
    });
    return this.sessionUser(user);
  }

  async login(login: string, password: string) {
    const user = await this.users.findByLogin(login.trim().toLowerCase());
    const matches = await this.passwords.verify(password, user?.passwordHash);
    if (!user || !matches) throw new DomainError('Unauthorized', 'invalid_credentials');
    return this.sessionUser(user);
  }

  async getSession(id: string) {
    const user = await this.users.findById(id);
    if (!user) throw new DomainError('Unauthorized');
    return this.sessionUser(user);
  }

  async updateProfile(id: string, changes: ProfileChanges) {
    if (changes.avatarMediaId) await this.media.requireAvatar(id, changes.avatarMediaId);
    const user = await this.users.updateProfile(id, changes);
    if (!user) throw new DomainError('Unauthorized');
    return this.sessionUser(user);
  }

  async enableDeveloper(id: string) {
    const user = await this.users.enableDeveloper(id);
    if (!user) throw new DomainError('Unauthorized');
    return this.sessionUser(user);
  }

  private async sessionUser(user: User) {
    const avatarUrl = await this.media.avatarUrl(user.id, user.avatarMediaId);
    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      roles: user.roles,
      ...(avatarUrl && { avatarUrl }),
    };
  }
}
