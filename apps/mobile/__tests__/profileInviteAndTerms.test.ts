/* eslint-disable @typescript-eslint/no-require-imports */
export {};
const fs = require('fs');
const path = require('path');

declare const __dirname: string;

function assertTrue(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

const mobileRoot = path.resolve(__dirname, '..');
const profileScreenSrc = fs.readFileSync(
  path.join(mobileRoot, 'src/features/profile/screens/ProfileScreen.tsx'),
  'utf8',
);
const inviteBannerSrc = fs.readFileSync(
  path.join(mobileRoot, 'src/features/profile/components/InviteFriendsBanner.tsx'),
  'utf8',
);
const termsRouteSrc = fs.readFileSync(path.join(mobileRoot, 'app/(app)/profile/terms.tsx'), 'utf8');
const bannerAssetPath = path.join(mobileRoot, 'assets/images/invite_friends_banner.webp');

// 1. Invite banner artwork exists and is non-empty WebP
assertTrue(fs.existsSync(bannerAssetPath), 'invite_friends_banner.webp must exist');
assertTrue(fs.statSync(bannerAssetPath).size > 4096, 'invite_friends_banner.webp must be > 4 KB');

// 2. InviteFriendsBanner exact copy, share wiring, and artwork reference
assertTrue(inviteBannerSrc.includes('REAL LEVELING'), 'Brand label must be present');
assertTrue(inviteBannerSrc.includes('Invite Your Friends'), 'Heading line 1 must match');
assertTrue(inviteBannerSrc.includes('Up Together.'), 'Heading line 2 must match');
assertTrue(
  inviteBannerSrc.includes('Better habits are easier together.'),
  'Subtitle copy must match',
);
assertTrue(inviteBannerSrc.includes('Invite Friends'), 'CTA button label must match');
assertTrue(inviteBannerSrc.includes('Share.share('), 'Invite CTA must invoke Share.share');
assertTrue(
  inviteBannerSrc.includes('invite_friends_banner.webp'),
  'Banner must render bundled mountain artwork',
);

// 3. Support & Legal + Terms & Conditions + Account sections preserved in exact order
const supportIdx = profileScreenSrc.indexOf("id: 'support'");
const helpIdx = profileScreenSrc.indexOf("'Help & Support'");
const privacyIdx = profileScreenSrc.indexOf("'Privacy Policy'");
const termsIdx = profileScreenSrc.indexOf("'Terms & Conditions'");
const bannerRenderIdx = profileScreenSrc.indexOf('<InviteFriendsBanner />');
const accountLabelIdx = profileScreenSrc.indexOf('<SectionLabel label="ACCOUNT" />');
const footerIdx = profileScreenSrc.indexOf('<FooterCard />');
const logoutIdx = profileScreenSrc.indexOf('<LogoutButton />');
const deleteIdx = profileScreenSrc.indexOf('<DeleteAccountButton />');

assertTrue(
  supportIdx !== -1 && helpIdx > supportIdx && privacyIdx > helpIdx && termsIdx > privacyIdx,
  'Support & Legal items must stay in Help & Support -> Privacy Policy -> Terms & Conditions order',
);
assertTrue(
  profileScreenSrc.includes("'Rules and guidelines'") &&
    profileScreenSrc.includes("'/(app)/profile/terms'"),
  'Terms & Conditions card must keep subtitle and route',
);
assertTrue(
  bannerRenderIdx > termsIdx && accountLabelIdx > bannerRenderIdx,
  'InviteFriendsBanner must sit between SUPPORT & LEGAL and ACCOUNT sections',
);
assertTrue(
  footerIdx > accountLabelIdx && logoutIdx > footerIdx && deleteIdx > logoutIdx,
  'Account section cards (FooterCard, LogoutButton, DeleteAccountButton) must remain unchanged',
);
assertTrue(termsRouteSrc.includes('TermsScreen'), 'Terms route must render TermsScreen');

console.log('✅ All Profile Invite Banner & Terms & Conditions verification checks passed.');
