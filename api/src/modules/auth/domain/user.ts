export type Role = 'player' | 'dev';

export interface User {
  id: string;
  username: string;
  email: string;
  displayName: string;
  roles: Role[];
  passwordHash: string;
  avatarMediaId?: string;
}

export interface ProfileChanges {
  displayName?: string;
  bio?: string;
  avatarMediaId?: string | null;
}

export type PublicUser = Pick<
  User,
  'id' | 'username' | 'displayName' | 'avatarMediaId' | 'roles'
> & {
  bio: string;
};

export type NewUser = Omit<User, 'id' | 'avatarMediaId'>;

export abstract class UserRepository {
  abstract create(user: NewUser): Promise<User>;
  abstract findByLogin(login: string): Promise<User | null>;
  abstract updateProfile(id: string, changes: ProfileChanges): Promise<User | null>;
  abstract enableDeveloper(id: string): Promise<User | null>;
  abstract findPublicByUsername(username: string): Promise<PublicUser | null>;
  abstract markDeleting(id: string): Promise<boolean>;
  abstract deleteMarked(id: string): Promise<void>;
  abstract findById(id: string): Promise<User | null>;
}

export abstract class PasswordHasher {
  abstract hash(password: string): Promise<string>;
  abstract verify(password: string, hash?: string): Promise<boolean>;
}
