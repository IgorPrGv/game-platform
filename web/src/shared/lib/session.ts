/** Usuário da sessão, como em `GET /api/v1/auth/me` (esquema `SessionUser` do contrato). */
export interface SessionUser {
  id: string;
  username: string;
  displayName: string;
  roles: string[];
  avatarUrl?: string;
}

export const isDeveloper = (user: SessionUser) => user.roles.includes('dev');
