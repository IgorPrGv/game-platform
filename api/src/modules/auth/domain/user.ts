export type Role = 'player' | 'dev';

export interface User {
  id: string;
  username: string;
  email: string;
  displayName: string;
  roles: Role[];
  passwordHash: string;
}

export type NewUser = Omit<User, 'id'>;

export abstract class UserRepository {
  abstract create(user: NewUser): Promise<User>;
  abstract findByLogin(login: string): Promise<User | null>;
  abstract findById(id: string): Promise<User | null>;
}

export abstract class PasswordHasher {
  abstract hash(password: string): Promise<string>;
  abstract verify(password: string, hash?: string): Promise<boolean>;
}
