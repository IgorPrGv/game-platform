import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, unwrap, type PublicProfile, type SessionUser } from '@/shared/api/client';
import { sessionKey } from '@/shared/session/session-query';
import { useLeaveSession } from '@/shared/session/use-session';
import { profileKey } from './profile-queries';

type ProfileChanges = { displayName?: string; bio?: string; avatarMediaId?: string | null };

/** Aplica a resposta do `PATCH /me` à sessão e ao perfil público já carregado. */
export function useApplyProfile() {
  const queryClient = useQueryClient();

  return (user: SessionUser, changes: ProfileChanges) => {
    queryClient.setQueryData(sessionKey, user);
    queryClient.setQueryData<PublicProfile>(profileKey(user.username), (profile) => {
      if (!profile) return profile;
      const next: PublicProfile = { ...profile, displayName: user.displayName };
      if (changes.bio !== undefined) next.bio = changes.bio;
      if (user.avatarUrl) next.avatarUrl = user.avatarUrl;
      else delete next.avatarUrl;
      return next;
    });
  };
}

export function useUpdateProfile() {
  const applyProfile = useApplyProfile();

  return useMutation({
    mutationFn: (changes: ProfileChanges) => unwrap(api.PATCH('/api/v1/me', { body: changes })),
    onSuccess: (user, changes) => applyProfile(user, changes),
  });
}

export function useEnableDeveloper() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => unwrap(api.POST('/api/v1/auth/dev')),
    onSuccess: async (user) => {
      queryClient.setQueryData(sessionKey, user);
      await queryClient.invalidateQueries({ queryKey: profileKey(user.username) });
    },
  });
}

export function useDeleteAccount() {
  const leaveSession = useLeaveSession();

  return useMutation({
    mutationFn: () => unwrap(api.DELETE('/api/v1/me')),
    onSuccess: leaveSession,
  });
}
