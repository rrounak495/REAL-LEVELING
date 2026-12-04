# Sprint 2H: Cache Isolation Test Plan

This document outlines the strict validation procedure to ensure that User A's persisted data is entirely destroyed upon logout and never inherited by User B.

## Context
The application utilizes MMKV (`AsyncStorage` adapter) and `zustand/middleware` (`persist`) to cache user-scoped data (`progression.store`, `mission.store`, `task.store`, `history.store`) for offline access. By default, Zustand `persist` does not clear itself across app restarts or logouts. Sprint 2H explicitly implemented a global `clearUserZustandStores()` purge on `signOut`.

## Test Procedure

### 1. User A Setup
1. Log in as **User A**.
2. Complete one custom task to gain XP.
3. Observe:
   - Level/XP increases.
   - Tasks list updates.
   - History logs the completion.
4. Navigate to Settings and change the Theme to Dark Mode (or alternate language).

### 2. The Logout Trigger
5. Tap **Logout**.
6. At this point, the backend `signOut` fires.
7. `queryClient.clear()` fires (wiping in-memory TanStack cache).
8. `clearUserZustandStores()` fires (wiping MMKV `state-*` keys EXCEPT `state-real-leveling-settings`).
9. Application returns to the Login screen.

### 3. User B Verification (Immediate Login)
10. Immediately log in as **User B** on the same device.
11. Observe:
    - Theme remains Dark Mode (Device preference persisted).
    - **Total XP** is correctly User B's XP.
    - **Custom Tasks** list is strictly User B's tasks.
    - **History** is strictly User B's history.
    - **No "flash"** of User A's data appears while User B's data loads.

### 4. Cold Start Verification
12. Repeat the above with an app force-kill between steps 9 and 10.
13. User B logging in after a cold start must still experience perfectly isolated state.

## Conclusion
If User B sees any of User A's tasks, missions, or XP values, **the test fails** and deployment must be aborted.
