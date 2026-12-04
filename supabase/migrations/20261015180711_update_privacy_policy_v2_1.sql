-- Migration: 20261010143500_update_privacy_policy_v2_1.sql
-- Description: Update Privacy Policy to version 2.1 with accurate photo, camera, and storage deletion disclosures for Google Play compliance.

UPDATE public.legal_documents 
SET is_active = false 
WHERE document_type = 'privacy_policy';

INSERT INTO public.legal_documents (document_type, version, title, is_active, effective_at, content)
VALUES (
'privacy_policy',
'2.1',
'Privacy Policy',
true,
now(),
'# Privacy Policy

**Effective Date:** October 10, 2026
**Last Updated:** October 10, 2026
**Version:** 2.1

Welcome to **REAL LEVELING** ("we," "our," or "us"). We are an independent project operated by its founders, Rounak Indal Rathod and Sagar Jha, based in CBD Belapur, Maharashtra, India. We are committed to protecting your personal information and your right to privacy.

This Privacy Policy explains how we collect, use, and share your information when you use our mobile application (the "App") and our website at https://realleveling.com (collectively, the "Services").

If you have any questions or concerns about this policy, please contact us at **rrounak495@gmail.com** or **reallevling@gmail.com**.

## 1. Information We Collect

### Account Information
* **Email & Password:** If you register directly, we collect your email address and a securely hashed password via our authentication provider.
* **Google Sign-In:** If you choose "Continue with Google," we receive your basic Google account information (name, email, profile picture) via Google''s authentication service to create and access your account.

### Profile & Preference Information
* Your chosen username, display name, gender, bio, country, and timezone.
* Fitness preferences you provide: your fitness goal, experience level, training location preference, and available daily time.
* Optional body metrics you may choose to enter: current weight and goal weight (used only to personalize your in-app fitness missions; never shared publicly).

### Photos You Select
* **Profile Avatar:** You may optionally select an image from your device''s photo gallery to personalize your profile avatar. We request gallery access only at the moment you choose to upload an avatar — never in the background. The App does not request or require Camera access, and social feed posts in the current release are text-only.

### App Activity & Progression
* Your in-app progress: level, XP, coins, gems, achievements, streaks, and inventory items.
* Missions and workout tasks you accept or complete (all fitness/workout data is self-reported by you within the App — we do not access external health apps or sensors).
* Boss battle participation, personal records, and reward history.

### Social Activity
* Friends, followers, and any users you block or report.
* Feed posts, comments, and reactions you create.
* Leaderboard rankings.

### Push Notification Data
* A device notification token, used solely to deliver push notifications relevant to your missions, achievements, and social activity.

### Support Communications
* Any messages, subject lines, or category information you provide when you contact our support team through the App.

## 2. Information We DO NOT Collect
We do **not** collect:
* Your precise GPS location.
* Data from Google Fit, Apple Health, or any other third-party health/fitness platform.
* Camera access or audio recordings.
* Payment or credit card information — in-app currency (coins, gems) is currently earned only through in-app activity and is never purchased with real money.
* Advertising identifiers — the App does not display third-party advertisements.
* Any data through third-party analytics or crash-reporting tools.

## 3. How We Use Your Information
We use your information to:
* Create and secure your account, and keep you signed in.
* Operate core App features: generate missions, calculate XP/levels, and run boss battles.
* Show your username, avatar, and activity to other users where the App''s social features are designed to be public (e.g., leaderboards, friend lists, feed).
* Send you push notifications about your progress, social activity, or important updates.
* Respond to your support requests and fix bugs.
* Detect and prevent cheating, abuse, or violations of our Terms & Conditions.

## 4. How We Share Your Information
We only share your information with:
* **Service Providers:** Supabase (our backend database, authentication, and cloud file storage provider) and Expo (our push notification delivery service).
* **Google:** Solely to process "Continue with Google" sign-in.
* **Other Users:** Information you have made part of your public profile or social activity (username, avatar, level, posts) is visible to other users of the App, as intended by these features.
* **Legal Requirements:** If required by law, court order, or governmental request.

We do not sell your personal information to anyone, for any purpose.

## 5. Data Retention
We retain your personal and gameplay information for as long as your account remains active. When you delete your account, your authentication record, profile, progression history, and uploaded media assets (such as custom avatars) are deleted immediately from active storage. Routine encrypted database backups maintained by our infrastructure provider are overwritten and purged in accordance with standard backup retention cycles.

## 6. Account Deletion
You can permanently delete your account and all associated data at any time from within the App: navigate to **Settings → Danger Zone → Delete Account**. This action is permanent and immediately deletes your authentication record, profile, progression, stats, and uploaded media files in Supabase Storage.

You may also request account deletion by emailing **reallevling@gmail.com** from the email address associated with your account.

Operational support ticket messages and legal consent logs are retained in anonymized format for customer support history and regulatory compliance.

## 7. Children''s Privacy
REAL LEVELING is not directed at children under the age of 13, and we do not knowingly collect personal information from children under 13. If you believe a child under 13 has provided us with personal information, please contact us so we can promptly delete it.

## 8. Your Rights
Depending on your location, you may have the right to access, correct, or delete your personal information. You can update most of your information directly within the App''s settings, or contact us at **rrounak495@gmail.com** or **reallevling@gmail.com** for assistance.

## 9. Changes to This Policy
We may update this Privacy Policy from time to time. If we make material changes, we will update the "Last Updated" date above and, where appropriate, notify you within the App or via the website.

## 10. Contact Us
For any privacy-related inquiries, please contact:
**Privacy Email:** rrounak495@gmail.com
**Support Email:** reallevling@gmail.com
**Operations:** CBD Belapur, Maharashtra, India'
);
