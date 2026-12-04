/**
 * src/features/profile/utils/profileIdentity.ts
 *
 * Pure, canonical identity resolution helpers for Leveler usernames and display names.
 * Ensures `public.profiles` (and its user-scoped persistent cache) remains authoritative
 * across cold restarts, Google OAuth session restores, token refreshes, and transient
 * profile fetch failures.
 */

export interface AuthUserLike {
  id?: string | null;
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
}

export interface ProfileRecordLike {
  id?: string | null;
  username?: string | null;
  display_name?: string | null;
  avatar_url?: string | null;
  bio?: string | null;
}

export interface ProfileIdentitySnapshot {
  userId: string;
  username: string | null;
  displayName: string | null;
  avatarUrl?: string | null;
  bio?: string | null;
  hasCustomUsername: boolean;
  updatedAt: string;
}

const UUID_OR_HEX_PREFIX_RE = /^[0-9a-f]{6}$/i;

function trimOrNull(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Checks whether a username matches the auto-generated placeholder created by
 * the PostgreSQL `handle_new_user()` trigger (`'Hunter' || substr(new.id::text, 1, 6)`).
 */
export function isDefaultGeneratedUsername(
  username: string | null | undefined,
  userId?: string | null,
): boolean {
  const clean = trimOrNull(username);
  if (!clean) return true;

  if (userId && userId.length >= 6) {
    const generated = `hunter${userId.slice(0, 6).toLowerCase()}`;
    return clean.toLowerCase() === generated;
  }

  // Fallback pattern check when userId is unavailable in a stateless context
  if (clean.toLowerCase().startsWith('hunter') && clean.length === 12) {
    return UUID_OR_HEX_PREFIX_RE.test(clean.slice(6));
  }

  return false;
}

/**
 * Extracts Google account fallback name from auth user_metadata (full_name / name).
 */
export function getGoogleAccountName(authUser?: AuthUserLike | null): string | null {
  const meta = authUser?.user_metadata;
  if (!meta) return null;
  return trimOrNull(meta['full_name']) ?? trimOrNull(meta['name']) ?? null;
}

/**
 * Determines whether the user has an explicitly chosen/custom username (either in
 * authoritative DB profile, durable user-scoped cache, or custom auth metadata).
 */
export function hasCustomUsernameForUser(
  profile?: ProfileRecordLike | null,
  authUser?: AuthUserLike | null,
  cached?: ProfileIdentitySnapshot | null,
): boolean {
  const userId = profile?.id ?? authUser?.id ?? cached?.userId ?? null;

  const validProfile = !profile?.id || !userId || profile.id === userId ? profile : null;
  const validCached = cached && (!userId || cached.userId === userId) ? cached : null;

  if (validProfile && !isDefaultGeneratedUsername(validProfile.username, userId)) {
    return true;
  }

  if (validCached?.hasCustomUsername && trimOrNull(validCached.username)) {
    return true;
  }

  const metaCustom =
    trimOrNull(authUser?.user_metadata?.['custom_username']) ??
    trimOrNull(authUser?.user_metadata?.['username']);
  if (metaCustom && !isDefaultGeneratedUsername(metaCustom, userId)) {
    return true;
  }

  return false;
}

/**
 * Resolves the authoritative username/name to display across Home, Profile, DailyBriefing, and Ranks.
 *
 * Precedence:
 * 1. Authoritative DB `profile.username` (when customized / non-default)
 * 2. User-scoped persisted local cache `cached.username` (when `hasCustomUsername` is true)
 * 3. Custom auth metadata (`custom_username` / non-default `username`) — only before DB profile resolves
 * 4. First Google login fallback (when user has NOT chosen a custom username yet):
 *    `getGoogleAccountName(authUser)` / `profile.display_name`
 * 5. Remaining safe fallbacks: `profile.username` -> `cached.username` -> email prefix -> `defaultFallback`
 */
export function resolveDisplayUsername(params: {
  profile?: ProfileRecordLike | null | undefined;
  authUser?: AuthUserLike | null | undefined;
  cached?: ProfileIdentitySnapshot | null | undefined;
  defaultFallback?: string | undefined;
}): string {
  const { profile, authUser, cached, defaultFallback = 'LEVELER' } = params;
  const userId = authUser?.id ?? profile?.id ?? cached?.userId ?? null;

  const matchingProfile =
    profile && (!userId || !profile.id || profile.id === userId) ? profile : null;
  const matchingCached = cached && userId && cached.userId === userId ? cached : null;

  const profileUsername = trimOrNull(matchingProfile?.username);
  if (profileUsername && !isDefaultGeneratedUsername(profileUsername, userId)) {
    return profileUsername;
  }

  const cachedUsername = trimOrNull(matchingCached?.username);
  if (matchingCached?.hasCustomUsername && cachedUsername) {
    return cachedUsername;
  }

  const metaCustomUsername =
    trimOrNull(authUser?.user_metadata?.['custom_username']) ??
    trimOrNull(authUser?.user_metadata?.['username']);
  if (metaCustomUsername && !isDefaultGeneratedUsername(metaCustomUsername, userId)) {
    return metaCustomUsername;
  }

  // First Google login or user has not chosen a custom username yet:
  // use Google account name (or DB-seeded display_name) as initial displayed username.
  const googleName = getGoogleAccountName(authUser);
  const profileDisplayName = trimOrNull(matchingProfile?.display_name);
  const cachedDisplayName = trimOrNull(matchingCached?.displayName);
  if (googleName) {
    return googleName;
  }
  if (profileDisplayName) {
    return profileDisplayName;
  }
  if (cachedDisplayName) {
    return cachedDisplayName;
  }

  if (profileUsername) return profileUsername;
  if (cachedUsername) return cachedUsername;
  if (metaCustomUsername) return metaCustomUsername;

  const emailLocal = trimOrNull(authUser?.email?.split('@')[0]);
  if (emailLocal) return emailLocal;

  return defaultFallback;
}

/**
 * Merges a freshly fetched remote profile with previous query data and durable local cache.
 * If the remote profile fetch fails (returns null), preserves the existing custom identity
 * so transient outages never cause fallback to Google account metadata.
 */
export function mergeRemoteProfilePreservingCustom<T extends ProfileRecordLike>(
  remoteProfile: T | null,
  previousProfile: T | null,
  cached: ProfileIdentitySnapshot | null,
  userId: string,
): T | null {
  const matchingCached = cached && cached.userId === userId ? cached : null;
  const matchingPrev =
    previousProfile && (!previousProfile.id || previousProfile.id === userId)
      ? previousProfile
      : null;

  if (remoteProfile && (!remoteProfile.id || remoteProfile.id === userId)) {
    const remoteUsername = trimOrNull(remoteProfile.username);
    // Remote DB is authoritative; if remote username is unexpectedly blank while cache holds a custom one, preserve it.
    if (!remoteUsername && matchingCached?.hasCustomUsername && matchingCached.username) {
      return {
        ...remoteProfile,
        username: matchingCached.username,
      };
    }
    return remoteProfile;
  }

  // Transient backend failure: keep previous authoritative profile if available
  if (matchingPrev) {
    return matchingPrev;
  }

  // Or reconstruct minimal safe profile from durable user-scoped local cache
  if (matchingCached && (matchingCached.username || matchingCached.displayName)) {
    return {
      id: userId,
      username: matchingCached.username ?? '',
      display_name: matchingCached.displayName ?? null,
      avatar_url: matchingCached.avatarUrl ?? null,
      bio: matchingCached.bio ?? null,
    } as T;
  }

  return null;
}

/**
 * Produces an updated user_metadata object after a confirmed profile save,
 * storing the chosen custom username without letting Google full_name override it.
 */
export function applyCustomUsernameToAuthMetadata(
  userMetadata: Record<string, unknown> | undefined,
  username: string,
  displayName?: string | null,
): Record<string, unknown> {
  const cleanUsername = username.trim();
  const next: Record<string, unknown> = {
    ...(userMetadata ?? {}),
    username: cleanUsername,
    custom_username: cleanUsername,
  };

  if (displayName !== undefined) {
    const cleanDisplayName = trimOrNull(displayName);
    if (cleanDisplayName) {
      next['display_name'] = cleanDisplayName;
    } else {
      delete next['display_name'];
    }
  }

  return next;
}

/**
 * Reapplies a user-scoped custom username onto an incoming Supabase Auth session's
 * user_metadata during session restoration, token refresh, or Google OAuth re-login.
 */
export function preserveCustomUsernameOnSessionUser<T extends AuthUserLike>(
  incomingUser: T | null | undefined,
  cached: ProfileIdentitySnapshot | null,
): T | null | undefined {
  if (!incomingUser || !incomingUser.id || !cached) return incomingUser;
  if (cached.userId !== incomingUser.id) return incomingUser;
  if (!cached.hasCustomUsername || !trimOrNull(cached.username)) return incomingUser;

  const cleanUsername = cached.username!.trim();
  const currentMeta = incomingUser.user_metadata ?? {};
  const nextMeta: Record<string, unknown> = {
    ...currentMeta,
    username: cleanUsername,
    custom_username: cleanUsername,
  };
  if (cached.displayName) {
    nextMeta['display_name'] = cached.displayName;
  } else {
    delete nextMeta['display_name'];
  }

  return {
    ...incomingUser,
    user_metadata: nextMeta,
  };
}
