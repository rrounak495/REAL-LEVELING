# Privacy Policy — REAL LEVELING

**Effective Date:** October 26, 2026  
**Last Updated:** October 26, 2026  
**Version:** 3.0  
**Application:** REAL LEVELING (Mobile Application & Web Services)  
**Official Website:** https://realleveling.com  
**General Support:** reallevling@gmail.com  
**Privacy & Legal Inquiries:** rrounak495@gmail.com  

---

## 1. Introduction & Overview

Welcome to **REAL LEVELING** ("we," "our," or "us"). REAL LEVELING is an independent gamified fitness and personal progression platform operated by its founders, **Rounak Indal Rathod** and **Sagar Jha**, based in CBD Belapur, Maharashtra, India.

We are committed to respecting your privacy, protecting your personal data, and providing complete transparency regarding how your information is collected, processed, stored, and protected. This Privacy Policy governs your use of the REAL LEVELING mobile application (the "App"), our website located at https://realleveling.com, and related online services (collectively, the "Services").

By creating an account, accessing, or using REAL LEVELING, you acknowledge that you have read, understood, and agree to the data collection and processing practices described in this Privacy Policy. If you do not agree with this policy, please do not use our Services.

---

## 2. Information We Collect

We collect information in three ways: information you provide directly, information collected automatically through device sensors and app interactions, and information generated through your gameplay and progression.

### 2.1 Account & Authentication Information
* **Direct Registration:** When you register directly, we collect your email address and a securely salted and hashed password managed through our cloud authentication service.
* **Google Sign-In:** If you choose "Continue with Google," we receive your Google account email address, verified name, and profile picture URL through Google OAuth. We do not receive or store your Google password.
* **Secure Session Persistence:** On mobile devices, authentication session tokens are stored using encrypted secure storage (`expo-secure-store`) integrated with the Android Keystore system (utilizing hardware-backed TEE or StrongBox Keymaster where supported by the device hardware) and the iOS Keychain. Android operating system backups are explicitly disabled (`allowBackup="false"`) to prevent session token extraction.

### 2.2 Profile & Customization Information
* **Hunter Identity:** Your selected username, public display name, bio, gender, country, and timezone.
* **Profile Avatar:** You may optionally select an image from your device's photo gallery (`expo-image-picker`) to customize your Hunter avatar. We request gallery read access only at the moment you choose to upload an image. We never access your camera or background photo library. Uploaded images are stored securely in our private cloud storage.

### 2.3 Private Biometrics & Personalization (Strictly Segregated)
* **Body Metrics & Preferences:** You may optionally enter your current body weight, goal weight, preferred training location (e.g., home, gym, outdoor), and available daily workout time.
* **Database Isolation & Security (SEC-03):** Unlike public profile data, all private biometric metrics are stored in a physically segregated database table (`user_biometrics`) protected by strict database-level Row-Level Security (RLS) where `auth.uid() = user_id`. These metrics are stripped and masked to `NULL` in the public profiles table, ensuring they can never be queried, scraped, or viewed by other users. They are used exclusively to personalize your daily fitness missions and workout calculations.

### 2.4 Device Sensor & Physical Activity Tracking
* **Internal Hardware Step Counter:** With your explicit permission, the App accesses your device's internal pedometer and hardware motion sensors via `expo-sensors` (`android.permission.ACTIVITY_RECOGNITION` on Android and `NSMotionUsageDescription` on iOS).
* **Activity Metrics:** We collect your daily step count, estimated distance traveled (in kilometers), and active exercise duration. These metrics are synchronized to your private `user_daily_activity` records with owner-only access controls to update your Physical Performance stats, calculate Hunter ranks, and award in-game progression.
* **No External Health Suite Access:** We do **NOT** connect to or import data from Google Fit, Apple Health, Health Connect, or third-party fitness wearables. All activity data originates strictly from your device's local hardware sensor or your self-reported task completions.

### 2.5 AI Coach Conversations (Google Gemini Flash Lite)
* **Interactive Coaching:** The App features an AI Coach designed to provide motivating, concise workout tips, mission explanations, and fitness encouragement.
* **Data Transmitted to AI Provider:** When you send a message to the AI Coach, your message text and the recent conversation history (up to the last 10 messages) are transmitted securely via a Supabase Edge Function to Google Cloud's Generative Language API powered by **Google Gemini Flash Lite (`gemini-3.5-flash-lite`)**.
* **Data Not Sent to AI:** We **never** transmit your email, account password, user ID, real name, GPS location, device identifiers, or private body weight metrics to the Gemini AI API.
* **Chat Log Retention:** Your conversation history is stored in a private database table (`ai_coach_messages`) accessible only to your authenticated account (`auth.uid() = user_id`). You can delete your AI chat messages at any time.

### 2.6 Social Activity & User-Generated Content
* **Social Feed:** Posts, workout completion logs, comments, and reactions you share on the social feed.
* **Friend Connections & Blocking:** Friend requests, mutual friendships, and your list of blocked users (`user_blocks`). Blocked user lists are strictly protected so only you can view or modify who you have blocked.
* **Friend Privacy Controls:** You can enable the "Hide your profile from friends" toggle (`hide_profile_from_friends`) at any time. When enabled, your name, rank, level, and avatar are hidden from friends' searches and views.
* **Leaderboards:** If public, your username, avatar, level, rank tier, XP, and streak count are displayed on global and friend leaderboards.

### 2.7 App Progression, Virtual Economy & Rewards
* **RPG Progression:** Hunter rank (E-Rank through National Rank), level, experience points (XP), daily compulsory mission completion, 30-day progressive challenge state, and unlocked achievement badges.
* **Virtual Currencies & Inventory:** In-game Gold Coins and Diamonds/Gems balances, purchased virtual shop items, equipment, and consumables. These currencies have zero real-world monetary value and are earned purely through gameplay.

### 2.8 Push Notifications & Customer Support
* **Push Notifications:** If permitted, we store an Expo Push Notification token linked to your account to send mission reminders, streak alerts, and social notifications. You can toggle push notifications off in Settings at any time.
* **Customer Support:** When you submit a support ticket in the App, we collect the subject category, your description of the issue, and associated diagnostic timestamps.

---

## 3. Information We DO NOT Collect

To prevent ambiguity, REAL LEVELING explicitly does **NOT** collect:
1. **Precise GPS or Real-Time Location:** We do not request location permissions or track your geographic coordinates.
2. **Camera or Microphone Recordings:** Camera and microphone permissions are explicitly disabled and removed in our application manifest.
3. **Financial, Banking, or Credit Card Data:** There are currently no paid subscriptions, in-app purchases, or credit card processing systems active in the App.
4. **Third-Party Health Platforms:** No integration with Google Fit, Apple Health, Health Connect, or biometric medical hardware.
5. **Advertising Tracking Identifiers:** We do not collect Google Advertising ID (AAID) or IDFA, and we do not serve third-party ads.
6. **Third-Party Behavioral Analytics:** We do not embed third-party analytics or user-tracking SDKs (such as Firebase Analytics, Facebook SDK, PostHog, or Mixpanel) in the mobile client runtime.

---

## 4. How We Use Your Information

We process your data strictly for legitimate operational purposes:
* **Account Administration:** To authenticate your identity, manage sessions, and secure your account.
* **Core Gameplay & Progression:** To calculate XP, level-ups, Hunter ranks, streak milestones, virtual coin/diamond rewards, and boss battle outcomes.
* **Fitness Personalization:** To tailor mission difficulty, daily goals, and workout recommendations based on your stated experience level and private biometric preferences.
* **Activity Verification:** To record daily steps and active minutes for RPG stat progression.
* **AI Coaching:** To generate context-aware, motivating fitness guidance using Google Gemini Flash Lite.
* **Social Engagement:** To power the social feed, friend connections, leaderboard rankings, and user blocking.
* **Safety & Integrity:** To prevent cheating, botting, automated sensor manipulation, abuse, and harassment.
* **Customer Support:** To investigate, troubleshoot, and respond to bug reports and user inquiries.

---

## 5. How We Share Your Information

We do not sell, rent, lease, or monetize your personal information to third parties. We share information only with trusted infrastructure providers necessary to operate the Services:

| Provider | Service Provided | Location / Infrastructure | Data Shared | Privacy Link |
| :--- | :--- | :--- | :--- | :--- |
| **Supabase Inc.** | Backend-as-a-Service (PostgreSQL, Auth, Cloud Storage, Edge Functions) | Hosted on AWS (Cloud) | Account credentials, profile, biometrics, activity, progression, support tickets | [Supabase Privacy](https://supabase.com/privacy) |
| **Google Cloud / DeepMind** | Generative AI Language Model (Gemini Flash Lite) | United States / Global | Chat prompt text and immediate message history (NO account PII, weight, or user IDs) | [Google Cloud Privacy](https://cloud.google.com/terms/cloud-privacy-notice) |
| **Google LLC** | Google Sign-In (OAuth) | Global | Basic OAuth verification tokens (only if Google Sign-In is chosen) | [Google Privacy](https://policies.google.com/privacy) |
| **Expo (650 Industries)** | Push Notification Delivery Relay | United States (Cloud) | Random push token, notification title and message body | [Expo Privacy](https://expo.dev/privacy) |

**Other Users:** Information you make public (username, avatar, rank, level, badges, feed posts, leaderboard stats) is visible to other authenticated users of the App, subject to your Friend Privacy settings and blocking controls.

**Legal Obligations:** We may disclose your information if required by law, subpoena, court order, or official governmental request, or to protect the vital rights, safety, and property of our users or the public.

---

## 6. Data Security & Storage Architecture

We implement layered technical and organizational safeguards:
1. **Encryption in Transit:** All communication between the mobile app, web services, Supabase backend APIs, and Google Gemini APIs is encrypted in transit using industry-standard HTTPS / TLS (TLS 1.2 or higher, as negotiated by the operating system and server).
2. **Encryption at Rest:** Account passwords are never stored in plaintext and are one-way hashed using salted cryptographic algorithms (bcrypt). Database volumes and cloud media storage buckets are encrypted at rest by our cloud infrastructure provider using standard AES-256 encryption.
3. **Client-Side Secure Token Storage:** Authentication session tokens are stored in secure storage (`expo-secure-store`) utilizing the Android Keystore system (leveraging hardware-backed security modules where available on supported hardware) and the iOS Keychain. Insecure plaintext storage fallback is strictly prohibited in production release builds.
4. **Android Backup Protection:** `android:allowBackup="false"` is enforced in the native Android manifest, preventing extraction of local app databases or credentials via Android Debug Bridge (ADB).
5. **Database Row-Level Security (RLS):** Every PostgreSQL table enforces strict owner-only RLS policies. Users cannot access, query, or modify other users' private biometrics, challenge states, AI chats, daily activity, or blocked lists.

---

## 7. Data Retention & Account Deletion

### 7.1 Data Retention Policy
We retain your personal and gameplay data for as long as your account remains active. If your account is inactive, your data remains stored securely until you request deletion.

### 7.2 In-App Instant Account Deletion
You can permanently and irreversibly delete your account at any time directly within the App:
1. Open the App and navigate to **Profile → Settings → Danger Zone → Delete Account**.
2. Type **DELETE** to confirm your intent.
3. Tap **Permanently Delete My Account**.

**What Happens Immediately Upon Deletion:**
* The secure Edge Function `delete-account` authenticates your request and permanently deletes all uploaded media assets from cloud storage buckets (`avatars` and `feed_images`).
* Your user record in `auth.users` is deleted via the Admin API.
* All associated personal records cascade and are permanently purged: profile, private biometrics (`user_biometrics`), daily activity (`user_daily_activity`), AI coach messages (`ai_coach_messages`), progression, stats, inventory, achievements, friends, and social posts.
* Your local app cache, session tokens, and MMKV storage are wiped immediately.

### 7.3 What Data is Retained Post-Deletion:
* **Legal Acceptance Records:** For regulatory compliance and dispute defense, records confirming that a specific user ID accepted our Terms & Conditions and Privacy Policy (along with the document version and timestamp) are retained in `legal_acceptances`.
* **Anonymized Support Records:** If you submitted customer support tickets, the ticket text is retained for operational quality history, but your personal user ID is permanently severed and set to `NULL` (`ON DELETE SET NULL`).
* **Encrypted Backups:** Standard encrypted infrastructure backups maintained by our cloud hosting provider are overwritten and purged on routine backup rotation cycles (up to 30 days).

### 7.4 Web / Email Deletion Requests
If you cannot access the mobile application, you may request permanent account deletion via our public website at **https://realleveling.com/delete-account** or by sending an email from your registered account email to **reallevling@gmail.com** with the subject line "Account Deletion Request".

---

## 8. Children's Privacy

REAL LEVELING is strictly intended for individuals who are at least **13 years of age** (or the applicable minimum legal age in your jurisdiction). We do not knowingly solicit, collect, or process personal information from children under 13.

If we discover that a child under 13 has provided us with personal data, we will immediately take steps to permanently delete that information and terminate the associated account. If you believe a child under 13 has created an account, please notify us immediately at **reallevling@gmail.com**.

---

## 9. Your Legal Rights & Choices

Depending on your country or state of residence (including India under the Digital Personal Data Protection Act, 2023, the European Economic Area / UK under the GDPR, and California under the CCPA/CPRA), you have rights regarding your personal data:

* **Right of Access & Portability:** You can request a summary of the personal data we hold about you.
* **Right to Rectification:** You can update or correct your username, display name, bio, and fitness preferences directly in the App's profile and settings screens.
* **Right to Erasure (Right to be Forgotten):** You have the right to permanently delete your account and all associated data via in-app settings or email request.
* **Right to Restrict or Object to Processing:** You can disable push notifications, disable hardware pedometer tracking, or enable the "Hide profile from friends" toggle at any time.
* **Right to Withdraw Consent:** Where processing is based on consent (such as activity sensor access or gallery access), you can revoke permission at any time in your device's system settings.

To exercise any statutory rights, please contact our privacy team at **rrounak495@gmail.com** or **reallevling@gmail.com**. We will respond to verified requests within thirty (30) days without charging a fee.

---

## 10. International Data Transfers

Our backend services and database infrastructure are hosted by Supabase in secure data centers (principally in the United States and global AWS regions). If you access our Services from India, the European Union, the United Kingdom, or other regions, your data may be transferred to and processed in countries whose data protection laws may differ from those in your jurisdiction. We ensure appropriate technical safeguards, encryption, and contractual protections are in place to secure your data.

---

## 11. Changes to This Privacy Policy

We may update this Privacy Policy from time to time to reflect product enhancements, security updates, legal requirements, or architectural changes. When material modifications are made:
* We will update the "Effective Date," "Last Updated," and "Version" at the top of this policy.
* We will publish the updated document in the App and on our public website at **https://realleveling.com/privacy**.
* Where required by law, we will notify you through an in-app notice or push notification before the changes take effect.

Your continued use of REAL LEVELING after the effective date of an updated Privacy Policy constitutes your acceptance of the revised terms.

---

## 12. Contact Information & Grievance Redressal

If you have questions, feedback, concerns, or requests regarding this Privacy Policy or our data handling practices, please contact us:

* **Privacy & Grievance Officer:** Rounak Indal Rathod
* **Legal Inquiries Email:** rrounak495@gmail.com
* **General Support Email:** reallevling@gmail.com
* **Official Website:** https://realleveling.com
* **Operating Location:** CBD Belapur, Navi Mumbai, Maharashtra, India
