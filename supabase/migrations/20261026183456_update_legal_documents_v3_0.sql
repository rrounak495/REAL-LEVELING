-- Migration: 20261026060000_update_legal_documents_v3_0.sql
-- Description: Update Privacy Policy to Version 3.0 and Terms & Conditions to Version 2.0
--              to reflect AI Coach (Gemini Flash Lite), Pedometer hardware tracking,
--              biometric data isolation (user_biometrics), dual virtual economy (Coins & Diamonds),
--              and Play Store Data Safety requirements.

-- 1. Deactivate existing active Privacy Policy and Terms of Service
UPDATE public.legal_documents 
SET is_active = false 
WHERE document_type IN ('privacy_policy', 'terms_of_service');

-- 2. Insert Canonical Privacy Policy Version 3.0
INSERT INTO public.legal_documents (document_type, version, title, is_active, effective_at, content)
VALUES (
'privacy_policy',
'3.0',
'Privacy Policy',
true,
now(),
$POLICY$
# Privacy Policy — REAL LEVELING

**Effective Date:** October 26, 2026  
**Last Updated:** October 26, 2026  
**Version:** 3.0  
**Application:** REAL LEVELING (Mobile Application & Web Services)  
**Official Website:** https://realleveling.com  
**General Support:** reallevling@gmail.com  
**Privacy & Legal Inquiries:** rrounak495@gmail.com  

## 1. Introduction & Overview
Welcome to **REAL LEVELING** ("we," "our," or "us"). REAL LEVELING is an independent gamified fitness and personal progression platform operated by its founders, **Rounak Indal Rathod** and **Sagar Jha**, based in CBD Belapur, Maharashtra, India.

We are committed to respecting your privacy, protecting your personal data, and providing complete transparency regarding how your information is collected, processed, stored, and protected. This Privacy Policy governs your use of the REAL LEVELING mobile application (the "App"), our website located at https://realleveling.com, and related online services (collectively, the "Services").

## 2. Information We Collect

### 2.1 Account & Authentication Information
* **Direct Registration:** Email address and a securely salted and hashed password managed through our cloud authentication service.
* **Google Sign-In:** Email address, verified name, and profile picture URL through Google OAuth. We do not receive or store your Google password.
* **Secure Session Persistence:** On mobile devices, authentication session tokens are stored using encrypted secure storage (`expo-secure-store`) integrated with the Android Keystore system (utilizing hardware-backed TEE or StrongBox Keymaster where supported by the device hardware) and the iOS Keychain. Android backups are explicitly disabled (`allowBackup="false"`).

### 2.2 Profile & Customization Information
* **Hunter Identity:** Username, display name, bio, gender, country, and timezone.
* **Profile Avatar:** Optional custom image selected from your device's photo gallery (`expo-image-picker`). We request gallery read access only at the moment of selection. Camera access is never requested or used.

### 2.3 Private Biometrics & Personalization (Strictly Segregated)
* **Body Metrics & Preferences:** Optional body weight, goal weight, preferred training location, and available daily workout time.
* **Database Isolation & Security (SEC-03):** Stored in a dedicated private table (`user_biometrics`) protected by database-level Row-Level Security (RLS) where `auth.uid() = user_id`. These fields are masked to `NULL` in the world-readable `profiles` table to eliminate scraping risk.

### 2.4 Device Sensor & Physical Activity Tracking
* **Internal Hardware Step Counter:** Accessed via `expo-sensors` (`android.permission.ACTIVITY_RECOGNITION` on Android and `NSMotionUsageDescription` on iOS).
* **Activity Metrics:** Daily step count, estimated distance (km), and active duration synced to `user_daily_activity` with owner-only access controls (`auth.uid() = user_id`).
* **No External Health Suite Access:** We do **NOT** connect to Google Fit, Apple Health, Health Connect, or third-party fitness wearables.

### 2.5 AI Coach Conversations (Google Gemini Flash Lite)
* **Interactive Coaching:** Workout tips, mission explanations, and habit encouragement.
* **Data Transmitted to AI Provider:** Prompt text and recent chat history (up to last 10 messages) transmitted securely via Supabase Edge Function to Google Cloud's Generative Language API powered by **Google Gemini Flash Lite (`gemini-3.5-flash-lite`)**.
* **Data Not Sent to AI:** We never transmit your email, account password, user ID, real name, GPS location, device identifiers, or private body weight metrics to the Gemini AI API.
* **Chat Log Retention:** Stored in private database table `ai_coach_messages` with owner-only access controls (`auth.uid() = user_id`).

### 2.6 Social Activity & User-Generated Content
* **Social Feed:** Posts, workout completion logs, comments, and reactions you share on the social feed.
* **Friend Connections & Blocking:** Friend requests, mutual friendships, and your list of blocked users (`user_blocks`).
* **Friend Privacy Controls:** "Hide your profile from friends" toggle (`hide_profile_from_friends`) allows hiding your name, rank, level, and avatar from friends.
* **Leaderboards:** Public username, avatar, level, rank tier, XP, and streak count.

### 2.7 App Progression, Virtual Economy & Rewards
* **RPG Progression:** Hunter rank (E-Rank through National Rank), level, XP, daily compulsory mission completion, 30-day challenge state, and achievement badges.
* **Virtual Currencies & Inventory:** In-game Gold Coins and Diamonds/Gems balances, virtual shop items, and equipment. Currencies have zero real-world cash value and are earned purely through gameplay.

### 2.8 Push Notifications & Customer Support
* **Push Notifications:** Expo Push Notification token linked to your account for reminders and social alerts. Toggleable in Settings.
* **Customer Support:** Support ticket category, issue description, and diagnostic timestamps.

## 3. Information We DO NOT Collect
REAL LEVELING explicitly does **NOT** collect:
1. Precise GPS or real-time location.
2. Camera or microphone recordings.
3. Financial, banking, or credit card data.
4. Third-party health platform data (Google Fit, Apple Health, Health Connect).
5. Advertising tracking identifiers (AAID, IDFA).
6. Third-party behavioral analytics or crash-tracking SDKs.

## 4. How We Use Your Information
* Authenticate identity and manage sessions.
* Operate core gameplay, missions, XP, levels, and ranks.
* Tailor fitness recommendations based on your preferences.
* Track daily steps and active minutes for RPG stat progression.
* Provide interactive AI coaching via Google Gemini Flash Lite.
* Power social feed, friend connections, leaderboards, and user blocking.
* Prevent cheating, botting, and security abuses.
* Troubleshoot and respond to customer support tickets.

## 5. How We Share Your Information
We do not sell, rent, or monetize your personal information. We share information only with trusted infrastructure providers:
* **Supabase Inc.:** Backend database, Auth, Cloud Storage, Edge Functions (AWS Cloud).
* **Google Cloud / DeepMind:** Generative AI Language Model (Gemini Flash Lite) for AI Coach text generation.
* **Google LLC:** Google Sign-In (OAuth), only if selected by user.
* **Expo (650 Industries):** Push notification delivery relay.
* **Other Users:** Public profile information (username, avatar, rank, level, public feed posts) as intended by social features, subject to Friend Privacy and blocking settings.
* **Legal Requirements:** Compliance with law, court order, or official governmental request.

## 6. Data Security & Storage Architecture
* Encrypted in transit using industry-standard HTTPS / TLS (TLS 1.2 or higher, as negotiated by client and server).
* Passwords hashed using salted cryptographic algorithms (bcrypt); database volumes and cloud media storage buckets encrypted at rest by cloud infrastructure provider (AES-256).
* Session tokens stored in secure storage via `expo-secure-store` leveraging Android Keystore / iOS Keychain.
* Android backup disabled (`allowBackup="false"`).
* Database Row-Level Security (RLS) on all private user tables.

## 7. Data Retention & Account Deletion
* **In-App Account Deletion:** Accessible via **Profile → Settings → Danger Zone → Delete Account** (type DELETE to confirm). Immediately deletes authentication records, profile, private biometrics, daily activity, AI coach messages, progression, and all uploaded media files in cloud storage (`avatars`, `feed_images`).
* **Retained Data:** Legal acceptance records (`legal_acceptances`) are preserved for compliance defense; customer support ticket text is retained with user IDs permanently severed and anonymized (`sender_id = NULL`).
* **Web / Email Deletion:** Available at https://realleveling.com/delete-account or via email to reallevling@gmail.com.

## 8. Children's Privacy
REAL LEVELING is strictly intended for individuals who are at least 13 years of age. We do not knowingly collect personal data from children under 13.

## 9. Your Legal Rights
Under applicable laws (including India's DPDP Act 2023, GDPR, CCPA): right to access, rectify, delete, restrict processing, and withdraw consent. Contact rrounak495@gmail.com or reallevling@gmail.com.

## 10. Contact Information & Grievance Redressal
* **Grievance Officer:** Rounak Indal Rathod
* **Legal Inquiries:** rrounak495@gmail.com
* **General Support:** reallevling@gmail.com
* **Official Website:** https://realleveling.com
* **Operating Location:** CBD Belapur, Navi Mumbai, Maharashtra, India
$POLICY$
);

-- 3. Insert Canonical Terms & Conditions Version 2.0
INSERT INTO public.legal_documents (document_type, version, title, is_active, effective_at, content)
VALUES (
'terms_of_service',
'2.0',
'Terms & Conditions',
true,
now(),
$TERMS$
# Terms & Conditions — REAL LEVELING

**Effective Date:** October 26, 2026  
**Last Updated:** October 26, 2026  
**Version:** 2.0  
**Application:** REAL LEVELING (Mobile Application & Web Services)  
**Official Website:** https://realleveling.com  
**General Support:** reallevling@gmail.com  
**Legal & Grievance:** rrounak495@gmail.com  

## 1. Acceptance of Terms
Welcome to **REAL LEVELING**. These Terms & Conditions ("Terms") constitute a legally binding agreement between you and the operators of REAL LEVELING, **Rounak Indal Rathod** and **Sagar Jha**, based in CBD Belapur, Maharashtra, India. By downloading, registering, or using the Services, you agree to these Terms and our Privacy Policy.

## 2. Eligibility
You must be at least 13 years of age to use REAL LEVELING. If you are under the age of majority in your jurisdiction, you represent that your parent or legal guardian has reviewed and agreed to these Terms on your behalf.

## 3. Account Registration & Security
* You must provide accurate registration details.
* You are responsible for maintaining the confidentiality of your login credentials.
* Accounts are personal and non-transferable.

## 4. Important Fitness & Health Disclaimer
* **Not Medical Advice:** REAL LEVELING is for general fitness, motivation, and entertainment only. It does not provide medical advice, diagnosis, or clinical treatment.
* **Assumption of Risk:** Physical workouts and challenges carry inherent risks. You voluntarily perform exercises at your own risk.
* **Doctor Consultation:** Consult a healthcare provider before beginning any exercise regimen, especially if you have pre-existing medical conditions.
* **Stop if Unwell:** Immediately stop physical activity and seek medical help if you experience pain, dizziness, or shortness of breath.

## 5. AI Coach Guidance & Generative AI Limitations
* **Automated System:** AI Coach is powered by automated machine learning via **Google Gemini Flash Lite (`gemini-3.5-flash-lite`)**.
* **Informational & Motivational Only:** Guidance is intended strictly for general workout tips and encouragement.
* **Potential for Errors:** Generative models may occasionally produce inaccurate statements. AI Coach is not a doctor, nutritionist, or personal trainer. Apply common sense and do not rely on AI as professional healthcare advice.

## 6. Virtual Economy & Currencies
* **In-Game Currencies:** Gold Coins and Diamonds/Gems, along with XP, levels, and items, are virtual goods with ZERO real-world cash value.
* **Non-Monetary & Non-Refundable:** Cannot be redeemed, exchanged, or refunded for real currency, goods, or services, and cannot be traded outside the App.
* **No Real-Money Purchases:** All virtual items are earned purely through gameplay in the current release.
* **Right to Balance:** We reserve the right to modify currency payout rates, mission difficulties, and pricing to maintain game balance.

## 7. Device Sensor Tracking & Fair Play
* With permission, the App reads internal pedometer hardware to track steps.
* Cheating, botting, automating steps, emulating sensors, or submitting fraudulent activity to manipulate leaderboards or challenges is strictly prohibited and grounds for stat reset or account termination.

## 8. User-Generated Content & Code of Conduct
* You grant us a non-exclusive, worldwide license to display your public profile and feed posts within the App.
* Harassment, bullying, hate speech, explicit sexual content, violence, and intellectual property infringement are strictly prohibited.
* Users can report and block other users. We reserve the right to moderate content and ban offending accounts.

## 9. Intellectual Property
All trademarks, logos, artwork, software, Hunter progression systems, and assets belong exclusively to Rounak Indal Rathod and Sagar Jha.

## 10. Account Suspension & Deletion
* Users may delete their account at any time in **Profile → Settings → Danger Zone → Delete Account** (type DELETE to confirm).
* Deletion is permanent: all XP, ranks, coins, diamonds, and items are irreversibly destroyed upon deletion.
* We reserve the right to suspend or terminate accounts for violations of these Terms.

## 11. Disclaimer of Warranties & Limitation of Liability
* Services are provided "AS IS" and "AS AVAILABLE" without warranties of any kind.
* To the fullest extent permitted by applicable Indian law, we disclaim liability for indirect, incidental, or consequential damages.
* Nothing in these Terms excludes non-waivable statutory consumer rights under the Consumer Protection Act, 2019 of India.

## 12. Governing Law & Dispute Resolution
Governing law: Laws of India. Exclusive jurisdiction: Competent civil courts in Navi Mumbai / Thane / Mumbai, Maharashtra, India.

## 13. Contact Information
* **Founders:** Rounak Indal Rathod & Sagar Jha
* **General Support:** reallevling@gmail.com
* **Legal Inquiries:** rrounak495@gmail.com
* **Official Website:** https://realleveling.com
* **Operating Location:** CBD Belapur, Navi Mumbai, Maharashtra, India
$TERMS$
);
