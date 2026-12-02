import { queryOptions } from '@tanstack/react-query';
import { api, unwrap } from '@/shared/api/client';

export const profileKey = (username: string) => ['users', username.toLowerCase()] as const;

/** `GET /users/{username}`: perfil público; é também de onde vem a bio para editar. */
export const publicProfileQuery = (username: string) =>
  queryOptions({
    queryKey: profileKey(username),
    queryFn: () => unwrap(api.GET('/api/v1/users/{username}', { params: { path: { username } } })),
  });
