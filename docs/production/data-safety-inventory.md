# Data Safety Inventory

This document maps all user data collected and managed by the REAL LEVELING app to assist with filling out the Google Play Data Safety section.

## Data Types NOT Collected
The following categories of data are explicitly **NOT COLLECTED** by this application:
- **Analytics / Tracking / Crash Reporting** (No third-party analytics SDKs)
- **Advertising Identifiers** (No third-party advertisements or ad networks)
- **Location Data** (Neither coarse nor precise GPS location)
- **Financial / Payment Information** (No real-money transactions, credit card handling, or in-app billing SDKs)
- **Health / Fitness Biometrics** (Fitness tasks are self-reported by the user; no integration with Health Connect, Google Fit, Apple Health, or medical sensors)
- **Contacts, Camera, Microphone** (Camera and microphone permissions are explicitly disabled and removed in Android manifest)

## Data Types Collected

### 1. Account Data (Authentication)
- **Data:** Email Address, Password (hashed), User ID (UUID).
- **Purpose:** App Functionality, Authentication.
- **Collected?** Yes.
- **Shared?** Yes (with Supabase, acting as our BaaS).
- **Retention:** Retained until account deletion.
- **Deletion:** Deletion initiated by user request.

### 2. Profile Data
- **Data:** Username, Avatar URL/ID, Role.
- **Purpose:** App Functionality, Personalization.
- **Collected?** Yes.
- **Shared?** Yes (Stored in Supabase, visible to other users if social features enabled).
- **Retention:** Retained until account deletion.
- **Deletion:** Cascades on account deletion.

### 2a. Photos & Videos (Photos)
- **Data:** User-selected profile avatar image from device gallery.
- **Purpose:** App Functionality, Account Personalization.
- **Collected?** Yes (Optional, user-initiated via image picker when customizing avatar).
- **Ephemeral?** No (Stored in Supabase Storage `avatars` bucket and linked to user profile).
- **Shared?** Visible to other users within the app's social features (feed, leaderboard); not shared with external third-party advertisers.
- **Retention:** Retained while active; replaced when user uploads a new avatar.
- **Deletion:** Purged from Supabase Storage and database upon user account deletion.

### 3. Progression & RPG Data (XP, Stats, Level)
- **Data:** `user_progression`, `user_stats`, `rewards_history`.
- **Purpose:** App Functionality, Core Loop.
- **Collected?** Yes.
- **Shared?** Yes (Stored in Supabase).
- **Retention:** Retained until account deletion.
- **Deletion:** Cascades on account deletion.

### 4. Achievements & Inventory
- **Data:** `user_achievements`, `user_inventory`.
- **Purpose:** App Functionality.
- **Collected?** Yes.
- **Shared?** Yes (Stored in Supabase).
- **Retention:** Retained until account deletion.
- **Deletion:** Cascades on account deletion.

### 5. Notifications & Settings
- **Data:** `user_settings`, `notification_preferences`.
- **Purpose:** App Functionality, Customization.
- **Collected?** Yes.
- **Shared?** Yes (Stored in Supabase).
- **Retention:** Retained until account deletion.
- **Deletion:** Cascades on account deletion.

### 6. Support Tickets
- **Data:** Support queries, user messages.
- **Purpose:** Customer Support, App Functionality.
- **Collected?** Yes.
- **Shared?** Yes (Stored in Supabase).
- **Retention:** Archival according to support policy.
- **Deletion:** PII anonymized upon account deletion; text preserved for operational history.

### 7. Legal Acceptance
- **Data:** Timestamps of TOS/Privacy Policy acceptance.
- **Purpose:** Legal Compliance.
- **Collected?** Yes.
- **Shared?** Yes (Stored in Supabase).
- **Retention:** **LEGAL RETENTION DECISION:** Existing architecture preserves legal acceptance records (user_id and timestamps) even after account deletion by intentionally dropping the strict foreign key.
- **Deletion:** Does not cascade by design (retained).

### 8. Device Information
- **Data:** Device push token (Expo Push Token).
- **Purpose:** Notifications.
- **Collected?** Yes (if push enabled).
- **Shared?** Yes (Expo).
- **Retention:** Cleared on logout or deletion.
- **Deletion:** Overwritten/Nullified.

## Third-Party SDKs
1. **Supabase (Database, Auth):** Primary data custodian.
2. **Expo (Core, Notifications):** Handles app build, local push scheduling, push notifications token relay.
3. **Zustand & MMKV:** Local-only device storage (not shared).
