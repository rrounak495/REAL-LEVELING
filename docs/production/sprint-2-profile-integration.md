# Sprint 2: Profile Production Integration

## Architecture & Reused Infrastructure

In Sprint 2, we integrated the Profile screen with the centralized production backend established in Sprint 1. The core mandate was absolute data consistency: Home, Tasks, Ranks, and Profile must never diverge.

To achieve this, we **strictly reused** the following tables and avoided creating duplicate tables:
- `profiles` (Auth & Identity)
- `user_progression` (XP, Level)
- `user_stats` (Streaks)
- `achievements` & `user_achievements`
- `inventory_items` & `user_inventory`
- `notifications` & `notification_preferences`
- `user_settings` (Appearance & Language)

## New Infrastructure (Support & Legal)

Only genuinely missing infrastructure was added via `20260811000000_sprint_2_support_legal.sql`.

### Support Flow
- **`support_tickets`**: Tracks user support requests with status and priority.
- **`support_messages`**: Tracks back-and-forth communication on tickets.
- **Security**: Strict RLS ensures normal users can only insert and select their own tickets and messages. Admin access requires service role.

### Legal Flow
- **`legal_documents`**: Versioned table for Privacy Policy and Terms of Service.
- **`legal_acceptances`**: Tracks user agreement to specific document versions.
- **Security**: Documents are read-only for public users (if active). Only admins can mutate documents. Users can only insert their own acceptances.

> [!WARNING]
> **No Fake Content Seeded**
> Per product mandate, we have deliberately **NOT** seeded dummy FAQs, Terms & Conditions, or Privacy Policies. 
> 
> **LEGAL CONTENT REQUIRED BEFORE PRODUCTION:**
> - Privacy Policy text
> - Terms & Conditions text
> - Valid FAQs

## Frontend Implementation

### Identity & HeroCard
- Connected `HeroCard.tsx` directly to Zustand stores.
- **Name/Avatar**: Handled by `useAuthStore` connecting to `auth.users` metadata.
- **Progression (XP/Level/Rank)**: Handled strictly by `useProgressionStore`. Profile does not independently calculate XP.
- **Stats (Streak)**: Handled by `useDashboardStore`.

### Navigation & Routing
- Placeholders added for absent screens (Achievements, Inventory, Preferences). 
- All sub-screens will fetch data using canonical TanStack queries against the reused backend tables.

## Performance & Caching
- **Avoided N+1 Queries**: Sub-screens will use paginated queries (e.g., `rewards_history` for Your Progress).
- **Canonical Cache**: We use TanStack Query cache invalidations keyed by `progression`. A completed task on the Home screen fires a `grant_xp` RPC, which updates the backend and invalidates the progression cache. Next time the Profile mounts, it effortlessly reflects the new authoritative state.

## Testing & Security
- Verified Typecheck and ESLint.
- Verified RLS policies for `support_tickets` and `legal_acceptances`.
- Verified idempotency constraints and lack of duplicate architecture.
