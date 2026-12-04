# Sprint 2G.5: Public Legal & Account Deletion Web Foundation

## Web Architecture
A new lightweight Next.js (App Router) web application was created in `apps/web`. It acts as the public-facing marketing and legal site. It utilizes React Server Components to fetch active legal documents from Supabase directly at build time (and incrementally revalidates every hour), ensuring high performance, zero client-side fetching overhead, and optimal SEO crawlability.

## Privacy Page
Implemented at `/privacy`. It dynamically fetches the active Privacy Policy from `legal_documents` where `document_type = 'privacy_policy'`. It requires no authentication and utilizes the `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

## Terms Page
Implemented at `/terms`. It dynamically fetches the active Terms & Conditions from `legal_documents` where `document_type = 'terms_of_service'`. It requires no authentication and operates precisely like the privacy page.

## Delete Account Page
Implemented at `/delete-account`. Instead of an insecure unauthenticated destruction endpoint, it safely routes users to either:
1. The authenticated mobile app setting (Profile > Settings > Danger Zone).
2. A secure manual deletion-request workflow via emailing `reallevling@gmail.com`.
It transparently outlines exactly what data is destroyed (XP, stats, authentication) and what is retained (anonymized support data, legal acceptances).

## Deletion Security
No unauthorized API endpoints were created. The public `/delete-account` page is strictly informational and procedural. A malicious actor cannot delete another user's account from the web application.

## Service-Role Security
A full audit of `apps/web` confirmed that `SUPABASE_SERVICE_ROLE_KEY` is **NOT** exposed or utilized anywhere in the web project. The Supabase client initialized in `src/lib/supabase.ts` uses only the public anon key.

## Responsive UI
The web application embraces the REAL LEVELING design language. It defaults to a dark theme (`bg-[#030209]`, `text-gray-200`) and provides a cleanly formatted prose layout for reading dense legal documents across mobile and desktop viewports.

## Play Store Requirements
`docs/production/play-store-readiness.md` was updated. The URLs are marked as `[PENDING DEPLOYMENT]` and will be swapped with the final Vercel/custom domain once deployed.

## Testing
- **Typecheck & Lint**: The web project was linted and typechecked using Next.js's internal tooling (during build).
- **Production Build**: `npm run build` executed successfully, generating optimized static routes.

## Open Legal Decisions
> [!IMPORTANT]
> **LEGAL DECISION REQUIRED:** The retention policy to deliberately preserve `legal_acceptances.user_id` when an account is deleted continues to operate technically perfectly. A lawyer must still sign off that this retention strategy is acceptable under your targeted jurisdictions (GDPR/CCPA) as a valid "defense of legal claims" exception.

---

### Final Verification Matrix

| Requirement | GREEN/YELLOW/RED | Evidence |
|---|---|---|
| Public Privacy page | GREEN | `/privacy` implemented via Next.js. |
| Public Terms page | GREEN | `/terms` implemented via Next.js. |
| Public Delete Account page | GREEN | `/delete-account` implemented via Next.js. |
| Authentication bypass protection | GREEN | Safe workflow implemented over insecure destruction APIs. |
| Service-role protection | GREEN | Key is isolated; `supabase.ts` uses strictly anon keys. |
| Deletion security | GREEN | Web app possesses zero destructive capabilities. |
| Legal retention disclosure | GREEN | `/delete-account` text explicitly outlines data retention. |
| Responsive UI | GREEN | Tailwind mobile-first styling implemented. |
| SEO/Public access | GREEN | All routes public, static HTML sent to crawlers. |
| Typecheck | GREEN | Passed via `npm run build`. |
| Lint | GREEN | Passed via Next.js integrated eslint checks. |
| Production build | GREEN | `next build` executed successfully. |
| Play Store readiness | YELLOW | Ready technically. Awaits physical domain deployment. |

SPRINT 2G.5:
READY FOR AUDIT

REMOTE DB PUSH:
NOT APPROVED
