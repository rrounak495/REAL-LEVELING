# Premium Product Master Audit & V1 Classification

## 1. V1 Product Definition & Route Classification

| Screen / Feature | Classification | Justification | Action Plan |
|------------------|----------------|---------------|-------------|
| **Auth/Onboarding** | A. MUST SHIP | Core entry. | Polish visual hierarchy and animations. |
| **Home (Dashboard)**| A. MUST SHIP | Core loop. | Wire up Avatar header, Mission details. Refine cards. |
| **Missions/Tasks** | A. MUST SHIP | Core loop. | Hook up "START" button to proper mission session UI. |
| **Progression/Stats**| A. MUST SHIP | Core RPG loop. | Verify authoritative XP handling (already GREEN). |
| **Social Feed** | B. SHOULD SHIP | Viral retention loop. | Add premium "Comments" Bottom Sheet. |
| **Leaderboards** | B. SHOULD SHIP | Engagement loop. | Verified GREEN. |
| **Boss Battles** | B. SHOULD SHIP | Engagement loop. | Verified GREEN. |
| **Avatar Evolution** | A. MUST SHIP | Core visual reward. | Ensure legacy Equipment HUD is removed from `AvatarPreview`. |
| **Guilds** | C. FUTURE PRODUCT | Backend unfinished, "Create" button dead. | Lock "CREATE GUILD" with a premium "Coming Soon" toast/overlay. |
| **Shop** | D. LEGACY / CONFLICTING | Sells deprecated weapons/armor. Orphaned. | **[REMOVE SAFELY]** Delete route and clean up UI code. |
| **Equipment** | D. LEGACY / CONFLICTING | Conflicts with Evolution Gallery. Orphaned. | **[REMOVE SAFELY]** Delete route and `EquipmentScreen`. |
| **Transformation Tracker**| C. FUTURE PRODUCT | Orphaned route. High potential but currently disconnected. | **[REMOVE SAFELY]** Remove from V1 navigation scope to avoid dead ends. |
| **Timeline/Memory Vault**| C. FUTURE PRODUCT | Orphaned prototypes. | **[REMOVE SAFELY]** Remove from V1 navigation scope. |
| **Settings/Support/Legal** | A. MUST SHIP | Required for Play Store. | Business copy required. UI is GREEN. |

## 2. Red Issues to Resolve (Zero Red Standard)
- **Dead Buttons:**
  - `MissionCard`: "START" button is an empty arrow function.
  - `Guild Hub`: "CREATE NEW GUILD" is dead.
  - `Feed`: Comment icon has no `onPress`.
  - `Home`: Header Avatar lacks navigation link to Profile.
- **Orphaned Legacy Routes:**
  - `/shop`, `/equipment`, `/transformation`, `/memory-vault`, `/timeline`, `/trophy-room`.
- **Mock Data:**
  - `boss.store.ts` injects a mocked daily total.
  - `RivalService` is a complete mock (to be removed or locked).
  - `dashboard.store.ts` has `console.log` for `editGoal`.

## 3. Premium UI & State Requirements
- **Social Feed:** Needs a premium Comments Bottom Sheet, replacing the dead button.
- **Mission Execution:** Needs an active "Mission Session" overlay/modal when "START" is tapped, which then triggers the authoritative backend completion rather than a silent/immediate dispatch.
- **Empty States:** Guild hub needs a proper empty state rather than a dead button.

## 4. Final Final Score Requirement Target
- Visual Score: 1
- UX Score: 1
- Backend: GREEN
- Security: GREEN
- Navigation: GREEN
- Assets: GREEN
- Legal: YELLOW (Pending Business Copy)
