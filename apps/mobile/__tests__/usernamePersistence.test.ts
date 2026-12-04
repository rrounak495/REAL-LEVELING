/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * __tests__/usernamePersistence.test.ts
 *
 * Comprehensive regression tests verifying that a user's custom username
 * persists across app restarts, force-stops, Google OAuth session restores,
 * token refreshes, metadata updates, and transient network failures.
 */
import {
  applyCustomUsernameToAuthMetadata,
  hasCustomUsernameForUser,
  isDefaultGeneratedUsername,
  mergeRemoteProfilePreservingCustom,
  preserveCustomUsernameOnSessionUser,
  resolveDisplayUsername,
  type AuthUserLike,
  type ProfileIdentitySnapshot,
  type ProfileRecordLike,
} from '../src/features/profile/utils/profileIdentity';

export {};
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
declare const __dirname: string;
declare const process: { argv?: string[] };

const MOBILE_ROOT = path.resolve(__dirname, '..');

function readSource(relPath: string): string {
  return fs.readFileSync(path.join(MOBILE_ROOT, relPath), 'utf8');
}

const TEST_USER_ID = 'a1b2c3d4-0000-4000-8000-000000000001';
const OTHER_USER_ID = 'ffffffff-0000-4000-8000-000000000002';

// Lightweight simulated persistent storage + authoritative profile repository for end-to-end flow checks
interface SimulatedBackend {
  profilesTable: Map<string, ProfileRecordLike>;
  persistentStorage: ProfileIdentitySnapshot | null;
  shouldFailWrite: boolean;
  shouldFailRead: boolean;
}

function createSimulation(initialGoogleName: string): SimulatedBackend {
  const db = new Map<string, ProfileRecordLike>();
  db.set(TEST_USER_ID, {
    id: TEST_USER_ID,
    // Matches Supabase handle_new_user(): 'Hunter' || substr(id, 1, 6)
    username: `Hunter${TEST_USER_ID.slice(0, 6)}`,
    display_name: initialGoogleName,
    bio: null,
    avatar_url: 'https://lh3.googleusercontent.com/avatar.png',
  });
  return {
    profilesTable: db,
    persistentStorage: null,
    shouldFailWrite: false,
    shouldFailRead: false,
  };
}

function simulateSettingsUsernameSave(
  sim: SimulatedBackend,
  authUser: AuthUserLike,
  newUsername: string,
  newDisplayName?: string | null,
): { success: boolean; updatedAuthUser: AuthUserLike; error?: string } {
  const cleanUsername = newUsername.trim();
  if (sim.shouldFailWrite) {
    // Failed network update must NOT update durable storage, query cache, or auth store metadata
    return { success: false, updatedAuthUser: authUser, error: 'Network request failed' };
  }

  const current = sim.profilesTable.get(TEST_USER_ID);
  const nextRow: ProfileRecordLike = {
    ...(current ?? { id: TEST_USER_ID }),
    username: cleanUsername,
    ...(newDisplayName !== undefined ? { display_name: newDisplayName } : {}),
  };
  sim.profilesTable.set(TEST_USER_ID, nextRow);

  sim.persistentStorage = {
    userId: TEST_USER_ID,
    username: cleanUsername,
    displayName: nextRow.display_name ?? null,
    avatarUrl: nextRow.avatar_url ?? null,
    bio: nextRow.bio ?? null,
    hasCustomUsername: !isDefaultGeneratedUsername(cleanUsername, TEST_USER_ID),
    updatedAt: new Date().toISOString(),
  };

  const updatedAuthUser: AuthUserLike = {
    ...authUser,
    user_metadata: applyCustomUsernameToAuthMetadata(
      authUser.user_metadata ?? undefined,
      cleanUsername,
      nextRow.display_name,
    ),
  };

  return { success: true, updatedAuthUser };
}

export function runUsernamePersistenceTests(): boolean {
  console.log('[TEST] Running Username Persistence & Google OAuth Regression Tests...');

  // ── 1. First Google login initializes username from Google account name when no custom username exists ──
  {
    const googleAuthUser: AuthUserLike = {
      id: TEST_USER_ID,
      email: 'alex.mercer@gmail.com',
      user_metadata: {
        full_name: 'Alex Mercer',
        name: 'Alex Mercer',
        avatar_url: 'https://lh3.googleusercontent.com/avatar.png',
      },
    };
    const initialDbProfile: ProfileRecordLike = {
      id: TEST_USER_ID,
      username: `Hunter${TEST_USER_ID.slice(0, 6)}`, // Default handle_new_user() placeholder
      display_name: 'Alex Mercer',
    };

    assert.equal(isDefaultGeneratedUsername(initialDbProfile.username, TEST_USER_ID), true);
    assert.equal(hasCustomUsernameForUser(initialDbProfile, googleAuthUser, null), false);
    assert.equal(
      resolveDisplayUsername({
        profile: initialDbProfile,
        authUser: googleAuthUser,
        cached: null,
        defaultFallback: 'LEVELER',
      }),
      'Alex Mercer',
      'First Google login should show Google account name before custom username is selected',
    );
    // Custom username named literally "hunter_pro" or "Hunter" is NOT treated as generated placeholder
    assert.equal(isDefaultGeneratedUsername('hunter_pro', TEST_USER_ID), false);
    assert.equal(isDefaultGeneratedUsername('Hunter', TEST_USER_ID), false);
  }

  // ── 2. Changing username in Settings saves to authoritative profile storage ──
  // ── 3. Saved custom username persists across DB & cache even if display_name still held Google name ──
  {
    const sim = createSimulation('Alex Mercer');
    const googleAuthUser: AuthUserLike = {
      id: TEST_USER_ID,
      email: 'alex.mercer@gmail.com',
      user_metadata: { full_name: 'Alex Mercer', name: 'Alex Mercer' },
    };

    const res = simulateSettingsUsernameSave(sim, googleAuthUser, 'shadow_monarch');
    assert.equal(res.success, true);
    assert.equal(sim.profilesTable.get(TEST_USER_ID)?.username, 'shadow_monarch');
    assert.equal(sim.persistentStorage?.username, 'shadow_monarch');
    assert.equal(sim.persistentStorage?.hasCustomUsername, true);
    assert.equal(res.updatedAuthUser.user_metadata?.['username'], 'shadow_monarch');
  }

  // Execute synchronous-style explicit assertions for Cases 3, 4, 5, 6, 7, 8
  const sim = createSimulation('Alex Mercer');
  const initialGoogleUser: AuthUserLike = {
    id: TEST_USER_ID,
    email: 'alex.mercer@gmail.com',
    user_metadata: {
      full_name: 'Alex Mercer',
      name: 'Alex Mercer',
      avatar_url: 'https://lh3.googleusercontent.com/avatar.png',
    },
  };

  // Persist custom username into authoritative DB + persistent local cache
  const dbProfileAfterSave: ProfileRecordLike = {
    ...sim.profilesTable.get(TEST_USER_ID),
    username: 'shadow_monarch',
    // Simulate legacy display_name still holding Google full_name
    display_name: 'Alex Mercer',
  };
  sim.profilesTable.set(TEST_USER_ID, dbProfileAfterSave);
  sim.persistentStorage = {
    userId: TEST_USER_ID,
    username: 'shadow_monarch',
    displayName: 'Alex Mercer',
    hasCustomUsername: true,
    updatedAt: new Date().toISOString(),
  };

  // ── 4. Restarting / force-closing app restores saved custom username (never reverts to Google name) ──
  {
    // On restart, SecureStore / Supabase getSession returns Google metadata WITHOUT custom username in-memory
    const restoredSessionUserFromGoogle: AuthUserLike = {
      id: TEST_USER_ID,
      email: 'alex.mercer@gmail.com',
      user_metadata: {
        full_name: 'Alex Mercer',
        name: 'Alex Mercer',
      },
    };

    // Immediate frame-1 render BEFORE remote DB query finishes uses rehydrated persistentStorage
    const frameOneHomeName = resolveDisplayUsername({
      profile: null,
      authUser: restoredSessionUserFromGoogle,
      cached: sim.persistentStorage,
      defaultFallback: 'LEVELER',
    });
    assert.equal(
      frameOneHomeName,
      'shadow_monarch',
      'Restart must immediately resolve persisted custom username instead of Google full_name',
    );

    // Even when backend profile fetch is temporarily unavailable on startup, never fall back to Google name
    const mergedOfflineProfile = mergeRemoteProfilePreservingCustom(
      null,
      null,
      sim.persistentStorage,
      TEST_USER_ID,
    );
    assert.equal(mergedOfflineProfile?.username, 'shadow_monarch');
    assert.equal(
      resolveDisplayUsername({
        profile: mergedOfflineProfile,
        authUser: restoredSessionUserFromGoogle,
        cached: sim.persistentStorage,
        defaultFallback: 'LEVELER',
      }),
      'shadow_monarch',
      'Transient profile fetch failure must never revert to Google metadata',
    );
  }

  // ── 5. Google OAuth session restoration / token refresh does NOT overwrite custom username ──
  {
    const tokenRefreshUserWithoutUsername: AuthUserLike = {
      id: TEST_USER_ID,
      email: 'alex.mercer@gmail.com',
      user_metadata: {
        full_name: 'Alex Mercer',
        name: 'Alex Mercer',
      },
    };

    const guardedUser = preserveCustomUsernameOnSessionUser(
      tokenRefreshUserWithoutUsername,
      sim.persistentStorage,
    );
    assert.equal(guardedUser?.user_metadata?.['username'], 'shadow_monarch');
    assert.equal(guardedUser?.user_metadata?.['custom_username'], 'shadow_monarch');
    assert.equal(
      resolveDisplayUsername({
        profile: sim.profilesTable.get(TEST_USER_ID),
        authUser: guardedUser,
        cached: sim.persistentStorage,
      }),
      'shadow_monarch',
    );
  }

  // ── 6. Google metadata refresh (e.g. Google account display name changed remotely) preserves custom username ──
  {
    const refreshedGoogleUser: AuthUserLike = {
      id: TEST_USER_ID,
      email: 'alex.mercer@gmail.com',
      user_metadata: {
        full_name: 'Alexander J. Mercer Official',
        name: 'Alexander J. Mercer Official',
      },
    };
    const mergedDb = mergeRemoteProfilePreservingCustom(
      sim.profilesTable.get(TEST_USER_ID)!,
      null,
      sim.persistentStorage,
      TEST_USER_ID,
    );
    assert.equal(
      resolveDisplayUsername({
        profile: mergedDb,
        authUser: refreshedGoogleUser,
        cached: sim.persistentStorage,
      }),
      'shadow_monarch',
      'Remote Google name change must never override user-selected custom username',
    );

    // Cross-user isolation check: User A's cached username must NEVER bleed into User B
    const differentGoogleUser: AuthUserLike = {
      id: OTHER_USER_ID,
      email: 'other@gmail.com',
      user_metadata: { full_name: 'Other Google User' },
    };
    assert.equal(
      resolveDisplayUsername({
        profile: null,
        authUser: differentGoogleUser,
        cached: sim.persistentStorage, // belongs to TEST_USER_ID
        defaultFallback: 'LEVELER',
      }),
      'Other Google User',
      'Cached custom username must be strictly scoped by userId',
    );
  }

  // ── 7. Home, Profile Header, HeroCard, DailyBriefing, Ranks display identical username & static wiring check ──
  {
    const profileFromDb = sim.profilesTable.get(TEST_USER_ID)!;
    const homeResolved = resolveDisplayUsername({
      profile: profileFromDb,
      authUser: initialGoogleUser,
      cached: sim.persistentStorage,
      defaultFallback: 'LEVELER',
    });
    const profileHeaderResolved = resolveDisplayUsername({
      profile: profileFromDb,
      authUser: initialGoogleUser,
      cached: sim.persistentStorage,
      defaultFallback: 'Player',
    });
    const heroCardResolved = resolveDisplayUsername({
      profile: profileFromDb,
      authUser: initialGoogleUser,
      cached: sim.persistentStorage,
      defaultFallback: 'Leveler',
    });
    const dailyBriefingResolved = resolveDisplayUsername({
      profile: profileFromDb,
      authUser: initialGoogleUser,
      cached: sim.persistentStorage,
      defaultFallback: 'Leveler',
    });
    const ranksResolved = resolveDisplayUsername({
      authUser: preserveCustomUsernameOnSessionUser(initialGoogleUser, sim.persistentStorage),
      cached: sim.persistentStorage,
      defaultFallback: 'You',
    });

    assert.equal(homeResolved, 'shadow_monarch');
    assert.equal(profileHeaderResolved, 'shadow_monarch');
    assert.equal(heroCardResolved, 'shadow_monarch');
    assert.equal(dailyBriefingResolved, 'shadow_monarch');
    assert.equal(ranksResolved, 'shadow_monarch');

    // Static source wiring guards so UI screens cannot regress to raw user_metadata.full_name
    const homeHeaderSrc = readSource('src/components/home/HomeHeaderSection.tsx');
    assert.ok(homeHeaderSrc.includes('resolveDisplayUsername'));
    assert.ok(homeHeaderSrc.includes('useProfileQueries'));
    assert.ok(homeHeaderSrc.includes('useProfileIdentityStore'));
    assert.ok(!homeHeaderSrc.includes('user?.user_metadata?.full_name'));

    const profileHeaderSrc = readSource('src/features/profile/components/ProfileHeader.tsx');
    assert.ok(profileHeaderSrc.includes('resolveDisplayUsername'));
    assert.ok(profileHeaderSrc.includes('useProfileIdentityStore'));
    assert.ok(!profileHeaderSrc.includes('user?.user_metadata?.full_name'));

    const heroCardSrc = readSource('src/features/profile/components/HeroCard.tsx');
    assert.ok(heroCardSrc.includes('resolveDisplayUsername'));
    assert.ok(heroCardSrc.includes('useProfileIdentityStore'));

    const dailyBriefingSrc = readSource('src/components/system/DailyBriefing.tsx');
    assert.ok(dailyBriefingSrc.includes('resolveDisplayUsername'));
    assert.ok(dailyBriefingSrc.includes('useProfileIdentityStore'));

    const ranksSrc = readSource('app/(app)/(tabs)/ranks.tsx');
    assert.ok(ranksSrc.includes('resolveDisplayUsername'));
    assert.ok(ranksSrc.includes('useProfileIdentityStore'));

    const editModalSrc = readSource('src/features/profile/components/EditProfileModal.tsx');
    assert.ok(editModalSrc.includes("t('profile.displayNameLabel', 'DISPLAY NAME')"));
    assert.ok(!editModalSrc.includes('full_name: displayName.trim()'));

    const profileQueriesSrc = readSource('src/hooks/useProfileQueries.ts');
    assert.ok(profileQueriesSrc.includes('mergeRemoteProfilePreservingCustom'));
    assert.ok(profileQueriesSrc.includes('useProfileIdentityStore'));
    assert.ok(profileQueriesSrc.includes('isDefaultGeneratedUsername'));
    assert.ok(profileQueriesSrc.includes("queryKey: ['leaderboard']"));
    assert.ok(!profileQueriesSrc.includes('const username = resolveDisplayUsername('));

    const authStoreSrc = readSource('src/store/auth.store.ts');
    assert.ok(authStoreSrc.includes('preserveCustomUsernameOnSessionUser'));
    assert.ok(authStoreSrc.includes('onFinishHydration'));
    assert.ok(authStoreSrc.includes('syncProfileMetadata'));

    const authCleanupSrc = readSource('src/lib/auth-cleanup.ts');
    assert.ok(authCleanupSrc.includes('useProfileIdentityStore.getState().reset()'));

    assert.ok(ranksSrc.includes('s.identity?.userId === authUser.id'));
    assert.ok(ranksSrc.includes('useProfileQueries'));

    // Placeholder profile with empty username must NOT shadow hydrated cached custom username
    assert.equal(
      resolveDisplayUsername({
        profile: { id: TEST_USER_ID, username: '', display_name: null },
        authUser: initialGoogleUser,
        cached: sim.persistentStorage,
      }),
      'shadow_monarch',
    );

    // Explicitly cleared display_name must remove stale display_name during session restore
    const userWithStaleDisplayMeta: AuthUserLike = {
      id: TEST_USER_ID,
      user_metadata: {
        full_name: 'Alex Mercer',
        display_name: 'Old Display Name',
      },
    };
    const clearedCached: ProfileIdentitySnapshot = {
      userId: TEST_USER_ID,
      username: 'shadow_monarch',
      displayName: null,
      hasCustomUsername: true,
      updatedAt: new Date().toISOString(),
    };
    const restoredCleared = preserveCustomUsernameOnSessionUser(
      userWithStaleDisplayMeta,
      clearedCached,
    );
    assert.equal(restoredCleared?.user_metadata?.['username'], 'shadow_monarch');
    assert.equal(restoredCleared?.user_metadata?.['display_name'], undefined);
  }

  // ── 8. Failed network update must NOT falsely succeed or corrupt saved custom username ──
  {
    const failSim = createSimulation('Alex Mercer');
    // First establish saved custom username
    failSim.profilesTable.set(TEST_USER_ID, {
      id: TEST_USER_ID,
      username: 'shadow_monarch',
      display_name: 'Shadow Monarch',
    });
    failSim.persistentStorage = {
      userId: TEST_USER_ID,
      username: 'shadow_monarch',
      displayName: 'Shadow Monarch',
      hasCustomUsername: true,
      updatedAt: '2026-01-01T00:00:00.000Z',
    };
    const priorAuthUser: AuthUserLike = {
      id: TEST_USER_ID,
      user_metadata: {
        full_name: 'Alex Mercer',
        username: 'shadow_monarch',
        custom_username: 'shadow_monarch',
      },
    };

    failSim.shouldFailWrite = true;
    const failedSave = simulateSettingsUsernameSave(failSim, priorAuthUser, 'broken_name');
    assert.equal(failedSave.success, false);
    assert.equal(failSim.profilesTable.get(TEST_USER_ID)?.username, 'shadow_monarch');
    assert.equal(failSim.persistentStorage?.username, 'shadow_monarch');
    assert.equal(failedSave.updatedAuthUser.user_metadata?.['username'], 'shadow_monarch');

    // Verify failure guard is present in useProfileQueries updateProfileMutation
    const profileQueriesSrc = readSource('src/hooks/useProfileQueries.ts');
    assert.ok(
      profileQueriesSrc.includes('if (!profileRes.success) throw profileRes.error;'),
      'Failed profile write must throw before onSuccess can touch cache/stores',
    );
  }

  console.log('[TEST] All Username Persistence & Google OAuth Regression Tests PASSED!');
  return true;
}

if (
  typeof process !== 'undefined' &&
  process.argv?.some((arg) => arg.includes('usernamePersistence.test'))
) {
  runUsernamePersistenceTests();
}
