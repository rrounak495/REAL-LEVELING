# Sprint 1 Completion Checklist

## Architecture Requirements
- [x] Centralized progression (no separate XP logic per screen)
- [x] XP is NOT directly writable by the client
- [x] `grant_xp` RPC implemented with idempotency
- [x] Level is deterministically derived from XP at the database level
- [x] Personal Task XP uses the unified `grant_xp` system
- [x] UI layers (Home/Profile/Ranks) consume the same unified state

## Verification Tests
- [ ] Normal XP reward claim works
- [ ] Duplicate request (idempotency) blocks double XP
- [ ] Concurrent requests are handled safely (atomic RPC)
- [ ] Unauthorized direct XP INSERT/UPDATE fails
- [ ] Level calculates correctly via math function
- [ ] Existing XP/levels are successfully migrated to trigger-based derivation
- [ ] Home, Profile, Ranks remain visually consistent
- [ ] Transaction rollbacks on failure (e.g. invalid idempotency log)
