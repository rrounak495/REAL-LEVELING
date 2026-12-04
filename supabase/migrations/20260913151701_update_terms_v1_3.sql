INSERT INTO public.legal_documents (document_type, version, title, is_active, effective_at, content)
VALUES (
'terms_of_service',
'1.3',
'Terms & Conditions',
true,
now(),
'# Terms & Conditions

**Effective Date:** September 13, 2026
**Last Updated:** September 13, 2026
**Version:** 1.3

Welcome to **REAL LEVELING**. These Terms & Conditions ("Terms") govern your access to and use of our mobile application (the "App") and website at https://realleveling.com. The App is independently operated by Rounak Indal Rathod and Sagar Jha, based in CBD Belapur, Maharashtra, India.

By creating an account or using the App, you agree to be bound by these Terms. If you do not agree to these Terms, do not use the App.

## 1. Eligibility
You must be at least 13 years of age to use this App. By using the App, you represent and warrant that you meet this requirement.

## 2. Account Registration & Security
* You must provide accurate information when registering, whether you register directly with an email and password or via "Continue with Google."
* You are responsible for maintaining the confidentiality of your account credentials.
* You may not share your account or use another user''s account.

## 3. Fitness & Health Disclaimer
**IMPORTANT:** REAL LEVELING includes fitness/workout-related activities.
* **Not Medical Advice:** REAL LEVELING is not a medical service. The App does not provide medical diagnosis, treatment, or professional medical advice. Fitness and workout information is for general informational, entertainment, and self-improvement purposes only.
* **Assumption of Risk:** Users participate in physical activities at their own discretion and risk. You should consider your own physical condition before performing exercises.
* **Professional Consultation:** You should consult an appropriately qualified healthcare or professional provider when appropriate, especially if you have medical conditions, injuries, pain, or concerns about exercise.
* **Stop if Unwell:** You should immediately stop an activity if you experience pain, dizziness, difficulty breathing, or other concerning symptoms and seek appropriate professional help.

## 4. App Functionality & Progression
* **XP and Levels:** XP, levels, coins, and gems are virtual progression metrics with no real-world monetary value.
* **Avatar Evolution:** Avatar evolution and progression are tied to your engagement with the App.
* **Missions & Streaks:** We reserve the right to alter mission difficulties, XP payouts, and streak logic at any time to balance the App''s ecosystem.
* **Boss Battles & Leaderboards:** Exploiting bugs, automating gameplay, or providing false self-reported data to gain an unfair advantage in social or competitive features is strictly prohibited.

## 5. User-Generated Content & Social Features
When you interact with the social feed, reactions, or leaderboards:
* You may not post offensive, abusive, illegal, or highly objectionable content.
* You grant us a non-exclusive license to display your public profile (username, avatar, level) and feed posts to other users within the App.
* We reserve the right to moderate, remove content, or ban accounts that violate these guidelines without prior notice.

## 6. Prohibited Conduct
You agree NOT to:
* Reverse engineer, decompile, or attempt to extract the source code of the App.
* Interfere with or disrupt the backend infrastructure.
* Submit fraudulent support tickets or abuse the reporting system.
* Harass, threaten, or impersonate other users.

## 7. Account Suspension and Termination
We reserve the right to suspend or terminate your account at any time, for any reason, including violation of these Terms. You may terminate these Terms by deleting your account through the App settings or by requesting deletion at **reallevling@gmail.com**. Certain information may be retained where legally required.

## 8. Subscriptions, Payments & Advertising
* **Subscriptions:** While the App''s architecture may support premium features in the future, subscriptions are not currently implemented and are not available for purchase.
* **Advertising:** The App currently does not serve any third-party advertisements.
When subscription features and payments are officially launched, these Terms will be updated to govern billing, renewals, and refunds.

## 9. Disclaimer of Warranties & Limitation of Liability
The App is provided on an "as is" and "as available" basis. To the fullest extent permitted by applicable law, the operators of REAL LEVELING disclaim all warranties and shall not be liable for any indirect, incidental, special, consequential, or punitive damages arising out of your use or inability to use the App.

## 10. Governing Law & Jurisdiction
These Terms shall be governed by and construed in accordance with the laws of India, without regard to its conflict of law principles. Any legal action or proceeding related to the App shall be brought exclusively in the competent courts located in Maharashtra, India.

## 11. Changes to Terms
We may modify these Terms at any time. We will notify you of significant changes via the App or email. Continued use of the App constitutes acceptance of the modified Terms.

## 12. Contact Information
If you have any questions about these Terms, please contact us:
**General Support:** reallevling@gmail.com
**Legal Inquiries:** rrounak495@gmail.com
**Official Website:** https://realleveling.com'
);

UPDATE public.legal_documents 
SET is_active = false 
WHERE id = 'bf8910f5-1341-4523-aa7a-b7d6446302a3';
