# Sprint 2F: Production Help & Support System Audit

## Existing Schema
- **`support_tickets`**: Tracks support tickets. Fields: `id`, `user_id`, `subject`, `category`, `status` (open, pending, closed), `priority` (low, normal, high, urgent), `created_at`, `updated_at`, `closed_at`.
  - **RLS**: Authenticated users can `INSERT` (with their own `user_id`) and `SELECT` their own tickets. No `UPDATE` or `DELETE` policy for users.
- **`support_messages`**: Tracks conversation messages inside a ticket. Fields: `id`, `ticket_id`, `sender_id`, `message`, `created_at`.
  - **RLS**: Authenticated users can `INSERT` and `SELECT` messages only for tickets they own (enforced by checking `EXISTS` on `support_tickets`). No `UPDATE` or `DELETE` policy.
- **`faqs`**: Tracks published FAQs. Fields: `id`, `category`, `question`, `answer`, `sort_order`, `is_published`, `created_at`, `updated_at`.
  - **RLS**: Anyone can `SELECT` where `is_published = true`.

## Official Support Contacts
The following external channels are actively integrated into the Help & Support UI via native device linking:
- **WhatsApp Support**: `9309775855`
- **Email Support**: `reallevling@gmail.com`
- **Developer / Business Contact**: `rroounak495@gmail.com` (Not exposed as primary customer support).

## Support Architecture
The Help & Support system is built natively in `apps/mobile/src/features/support` and routed via `apps/mobile/app/(app)/profile/support`.
It uses `@tanstack/react-query` to maintain a single source of truth fetched directly from the backend.
- **FAQ**: Fetched from `faqs` where `is_published = true`. Shows an empty state ("Help articles will appear here soon.") instead of fake content if empty.
- **My Tickets**: Fetched from `support_tickets` where `user_id = auth.uid()`.
- **Create Ticket**: Inserts into `support_tickets` and initial message into `support_messages` using `useCreateTicket` mutation.
- **Conversation**: Fetches from `support_messages` ordered by `created_at`. Input is disabled if the ticket `status` is closed or resolved.

## Ticket Security
RLS firmly enforces that users can only read and create tickets for themselves.
Users currently cannot close their own tickets because they have no `UPDATE` permissions on `support_tickets`. Resolution is restricted to Admin/Backend.

## Message Security
Users can only read/write messages in tickets they own. The RLS check validates `ticket_id` against `auth.uid()`. Input ownership is validated securely by `sender_id`.

## Account Deletion Compatibility
Retains the Sprint 2D.5 architecture. Support tickets and messages are retained and anonymized (sender/user_id nullified) upon account deletion, preventing cascade deletion.

## Performance
Added migration `20260817000000_sprint_2f_support_indexes.sql` to index:
- `support_tickets(user_id, updated_at DESC)`
- `support_messages(ticket_id, created_at ASC)`

## Known Limitations
- Users cannot close their own tickets (requires admin/backend).
- No built-in backend rate-limiting on ticket/message creation (RATE LIMITING REQUIRED FOR FINAL PRODUCTION).
- No push notifications sent on support replies yet (FUTURE INTEGRATION).
