import { Injectable } from '@nestjs/common';
import { DomainError } from '../../../shared/errors/domain-error.js';
import { PasswordHasher, UserRepository, type Role, type User } from '../domain/user.js';

interface Registration {
  username: string;
  email: string;
  password: string;
  asDev?: boolean;
}

function sessionUser(user: User) {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    roles: user.roles,
  };
}

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly passwords: PasswordHasher,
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
    return sessionUser(user);
  }

  async login(login: string, password: string) {
    const user = await this.users.findByLogin(login.trim().toLowerCase());
    const matches = await this.passwords.verify(password, user?.passwordHash);
    if (!user || !matches) throw new DomainError('Unauthorized', 'invalid_credentials');
    return sessionUser(user);
  }

  async getSession(id: string) {
    const user = await this.users.findById(id);
    if (!user) throw new DomainError('Unauthorized');
    return sessionUser(user);
  }
}
