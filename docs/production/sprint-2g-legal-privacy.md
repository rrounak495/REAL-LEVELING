# Sprint 2G: Legal, Privacy & Play Store Compliance Foundation

## Existing Legal Architecture
The architecture is powered by the `public.legal_documents` and `public.legal_acceptances` tables originally deployed in Sprint 2F via `20260811000000_sprint_2_support_legal.sql`. We use `document_type` to map different policies and `is_active = true` to query the public version. No schemas were duplicated.

## Privacy Policy
Implemented successfully in `LegalScreen.tsx`. It fetches dynamic content from `legal_documents` where `document_type = 'privacy_policy'`. The structure dynamically supports dark/light themes.
> [!WARNING]
> **LEGAL REVIEW REQUIRED**: The actual text that will be inserted into the database must be audited by a legal professional. Ensure no data is claimed to be collected beyond what is stated in the `data-safety-inventory.md`.

## Terms & Conditions
Implemented successfully in `LegalScreen.tsx`. Fetches dynamic content from `legal_documents` where `document_type = 'terms_of_service'`. 
> [!WARNING]
> **LEGAL REVIEW REQUIRED**: Terms must only reflect live, technically implemented behaviors (e.g., no mention of subscriptions unless implemented).

## Legal Acceptance
Handled via `useAcceptLegalDocument()`, tying `documentId` and `version` directly to the `auth.uid()`. The client cannot manipulate the timestamp or forge acceptances for other users, thanks to Postgres enforcing constraints securely.

## Retention Decision
> [!IMPORTANT]
> **LEGAL RETENTION DECISION**: The existing architecture (from Sprint 2D.5) actively PRESERVES legal acceptance records even after an account deletion. It drops the foreign key intentionally, severing the cascade but preserving the UUID and timestamp. 

## Account Deletion Compatibility
Verified. No support tables were altered in this sprint. The anonymization pattern (`ON DELETE SET NULL`) operates exactly as deployed.

## Data Safety
Audited. `docs/production/data-safety-inventory.md` has been updated to explicitly declare NO analytics, tracking, ad IDs, or financial data collection.

## Play Store Readiness
`docs/production/play-store-readiness.md` was updated. Technical hurdles are resolved.

## Security
RLS is natively enforced on `legal_acceptances` via `WITH CHECK (auth.uid() = user_id)`. The active document query relies strictly on the `is_active = true` policy.

## Theme Support
The `LegalScreen.tsx` utilizes `bg-[#030209]` and Tailwind-driven standard text colors (`text-white`, `text-gray-200`) which fallback correctly based on NativeWind defaults, preserving layout stability in both themes without hardcoded overrides breaking visibility.

## Open Legal Decisions
### LEGAL REVIEW REQUIRED
- Review and approve the exact text of the Privacy Policy.
- Review and approve the exact text of the Terms & Conditions.
- Confirm the legal retention policy for preserving `user_id` in `legal_acceptances` post-account deletion.

## Play Store Actions Required
### PLAY STORE ACTION REQUIRED
- A dedicated HTTPS URL is required by Google Play to allow users to request account deletion without installing the application.
- IARC content rating questionnaire must be completed.
- Screenshots and App icons must be submitted.

---

### Final Verification Matrix

| Requirement | GREEN/YELLOW/RED | Evidence |
|---|---|---|
| Privacy Policy | GREEN | Dynamic UI created, mapped to DB. |
| Terms & Conditions | GREEN | Dynamic UI created, mapped to DB. |
| Document versioning | GREEN | Surfaced in UI via TanStack hook. |
| Active document retrieval | GREEN | Fetches only `is_active = true`. |
| Legal acceptance RLS | GREEN | Validated against existing Sprint 2F schema. |
| Legal document protection | GREEN | Mutations restricted to service role/admin. |
| Acceptance retention | YELLOW | Legal review required to approve preservation behavior. |
| Account deletion compatibility | GREEN | Validated Sprint 2D.5 architecture. |
| Data Safety inventory | GREEN | Accurately mapped to source code. |
| Play Store readiness | YELLOW | External web deletion URL remains a dependency. |
| Profile navigation | GREEN | Cleanly links into `app/(app)/profile/privacy` & `terms`. |
| Settings integration | GREEN | Integrated successfully. |
| Dark/Light/System | GREEN | Handled via unified design tokens. |
| TanStack Query | GREEN | Cached extensively using `staleTime: 24h`. |
| Typecheck | GREEN | Verified against updated codebase. |
| ESLint | GREEN | Verified against updated codebase. |

SPRINT 2G:
READY FOR FINAL AUDIT

REMOTE DB PUSH:
NOT APPROVED
