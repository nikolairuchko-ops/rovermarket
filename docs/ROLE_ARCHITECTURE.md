# ROVER MARKET — identity, roles and workspace architecture

## Status
Phase 1 foundation is applied to Supabase project `qyzeuoqovucxqbrffmgn`. The existing `public.products` table and its public-active-products read policy were not modified. All new public tables have RLS enabled. Supabase security advisor returned no lints at the time of the check.

## Design principles
1. One Supabase Auth identity per person; roles are memberships, not separate accounts.
2. A user may have several workspaces and several memberships. Switching workspace changes UI context only; every database operation rechecks membership and permission.
3. Separate identity, role, permission, resource status, subscription entitlement and billing status.
4. Least privilege and deny-by-default. Never authorize from user-editable `user_metadata`, client-supplied role names, workspace IDs alone, or a UI-only guard.
5. Tenant data is scoped by `workspace_id`; support access is case-assigned and time-bounded; platform admin access is separate and audited.
6. Secrets for supplier APIs, payment providers and privileged Supabase access remain server-side. Never ship service-role/secret keys to browsers.
7. Existing storefront remains static HTML/CSS/JS + Netlify Functions + Supabase REST. No Next.js migration is required.

## Interaction methodology

### Account and workspace lifecycle
- Signup/sign-in creates one Auth user, a personal profile and personal buyer workspace.
- Buyer features are available in the personal workspace.
- A seller creates a store workspace through `public.create_workspace('store', name, public_name)`; this atomically creates the workspace, owner membership and store draft.
- A supplier creates a supplier workspace through `public.create_workspace('supplier', name)`.
- Additional staff join only through invitation/acceptance workflows (Phase 2); clients cannot directly insert or mutate membership rows.
- Workspace selector lists only active memberships. A workspace can be suspended without deleting the account or other memberships.
- One person can be buyer, seller, supplier operator, and invited staff in other workspaces simultaneously.

### Buyer journey
Discover/search → compare/save → cart → checkout → payment authorization → order confirmation → shipment/tracking → delivery → review or return/refund. Buyer can only read/update own profile, addresses, cart, favorites, comparisons, orders, messages, reviews, return requests and notification preferences. Order line items preserve product name, SKU, price, tax and seller snapshot at purchase time.

### Seller journey
Create store draft → submit business/KYC details → platform review → verified/approved → configure catalog and stock → receive orders → fulfill/ship → handle buyer messages/returns → view analytics and payout ledger. A store's owner can invite staff with narrow roles. Commission and verification state are platform-controlled; sellers cannot edit them.

### Supplier journey
Create supplier workspace → register feed/API endpoint → verify ownership and credentials server-side → map source SKUs to marketplace products → preview changes → activate scheduled sync → monitor per-run results and reconcile orders/statuses. Credentials are encrypted/managed server-side and never returned to browser. Import is idempotent; price/stock changes have provenance and timestamps.

### Support journey
Ticket created by buyer/seller/supplier → classified and assigned → SLA clock starts → agent sees only the assigned case and minimum linked records → response/evidence → escalation/dispute decision → resolution/closure. Exceptional access is time-bounded, reason-coded and audited.

### ROVER CONTROL
Separate platform workspace; access requires explicit platform membership and strong authentication. Admin actions are audited. High-risk actions (suspend store/user, alter commission, refund, change plan) require reason, actor, before/after snapshot and, where appropriate, dual approval. Support agents are not platform admins.

## Roles vs permissions vs entitlements
- **Role** describes a membership function (buyer, store_owner, store_manager, catalog_manager, fulfillment_manager, supplier_owner, supplier_operator, support_agent, platform_admin).
- **Permission** is an atomic action (catalog.manage, orders.manage, workspace.manage_members, platform.billing.manage).
- **Resource status** gates workflows (store verification, account suspension, connection state).
- **Plan feature/limit** is a commercial entitlement (max active SKUs, staff seats, feed count, sync interval, analytics retention, API calls).
Effective access = authenticated identity + active membership + permission + valid resource state + active entitlement/limit. A plan never grants a role; a role never bypasses plan limits.

## Role / permission matrix

| Capability | Buyer | Store owner | Store manager | Catalog manager | Fulfillment manager | Supplier owner | Supplier operator | Support agent | Platform admin |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Own profile | ✓ | ✓ | — | — | — | ✓ | — | — | audited |
| Own purchases | ✓ | — | — | — | — | — | — | assigned case | audited |
| Store settings | — | ✓ | — | — | — | — | — | — | moderate |
| Catalog/prices/stock | — | ✓ | ✓ | ✓ | — | — | — | — | moderate |
| Store orders/customers | — | ✓ | ✓ | — | ✓ | — | — | assigned case | audited |
| Store analytics | — | ✓ | ✓ | — | — | — | — | — | audited |
| Payout view | — | ✓ | restricted | — | — | — | — | assigned case | audited |
| Supplier connections | — | — | — | — | — | ✓ | limited sync | — | audited |
| Support cases | own | own store | own store | — | own store | own supplier | — | assigned only | manage |
| Plan management | personal plan | store plan | — | — | — | supplier plan | — | — | manage catalog |
| Platform user/billing/security | — | — | — | — | — | — | — | — | ✓ |

The database seeds a conservative starter role-permission mapping. The matrix above is the product policy; staff-invitation flows must only allow a safe subset of workspace roles.

## Data model

### Phase 1 tables (applied)
- `profiles(user_id → auth.users)`
- `workspaces(id, workspace_type, created_by, status)`
- `roles`, `permissions`, `role_permissions`
- `workspace_members(workspace_id, user_id, role_key, status)`
- `stores(workspace_id → workspaces)`
- `supplier_connections(workspace_id → workspaces)`
- `plans`, `plan_features`, `subscriptions(workspace_id → workspaces)`
- `audit_logs(actor_user_id, workspace_id, action, resource)`

### Phase 2 domain tables (planned)
- Buyer: `customer_addresses`, `carts`, `cart_items`, `favorites`, `product_comparisons`, `notifications`, `notification_preferences`.
- Commerce: `orders`, `order_items`, `order_events`, `payments`, `refunds`, `return_requests`, `shipments`, `reviews`, `conversations`, `conversation_members`, `messages`.
- Seller: `store_products`, `inventory_locations`, `inventory_levels`, `inventory_movements`, `store_customers`, `payout_accounts`, `payouts`, `commission_rules`.
- Supplier: `supplier_product_mappings`, `sync_jobs`, `sync_job_items`, `supplier_order_mappings`, `integration_secrets` (private schema / encrypted server-managed values).
- Support: `support_tickets`, `support_assignments`, `support_messages`, `disputes`, `sla_policies`, `sla_events`.
- Billing: `subscription_events`, `payment_transactions`, `invoices`, `entitlement_usage`, `billing_webhook_events`.
- Governance: `admin_action_approvals`, `security_events`, `access_grants`.

### Relationship rules
- Every tenant-owned record carries `workspace_id` and references its workspace.
- Orders contain buyer user/workspace and seller workspace; order items contain immutable commercial snapshots.
- Conversations explicitly enumerate participants; no implicit access through seller role.
- Payment/refund/payout records are provider-event driven and append-only where possible.
- Supplier imports keep source identifiers and source timestamps; sync jobs are idempotent.
- Entitlement usage is measured server-side, not accepted from client counters.

## RLS and server authorization
- RLS enabled on all exposed-schema tables.
- Membership and permission helpers live in non-exposed `private` schema, use `auth.uid()`, fixed empty search_path and no user-controlled metadata.
- Update policies require both USING and WITH CHECK.
- Membership table writes are locked; invitation/acceptance will be implemented as narrowly-scoped RPCs.
- Subscription lifecycle writes are locked to trusted billing webhooks/admin backend.
- Store verification and commission fields cannot be updated by sellers.
- Supplier connection writes are locked until server-side credential validation exists.
- Audit log has no client insert/update/delete.
- `SECURITY DEFINER` is reserved for narrowly scoped RPC/trigger functions, with fixed search_path and explicit identity checks.
- Public catalog remains read-only to anon/authenticated, only active products visible.

## Subscription model
Plans are audience-specific (buyer/seller/supplier), versioned by stable plan code, and carry feature flags and numeric limits. Subscription states: trialing, active, past_due, paused, cancelled, expired. Cancellation at period end preserves paid access until period expiry. Failed payment enters grace/past_due according to policy; no hard deletion of invoices/events. Entitlement resolver returns effective features and limits for a workspace and feature key. Trial eligibility is recorded per workspace/audience to prevent repeated trial abuse. Pricing/plan edits do not retroactively rewrite historical invoices.

## Security and operational requirements
- MFA required for platform admins and recommended/required for seller owners before payouts.
- Email verification before checkout; stronger verification for payouts and supplier credentials.
- Rate limits on auth, checkout, messages, reviews, supplier sync and support endpoints.
- Validate ownership and state transitions server-side; use idempotency keys for checkout, payment webhooks, refunds and sync jobs.
- Never trust client-supplied price, commission, payment status, seller ID or stock quantity at checkout.
- Store payment provider tokens, not raw card data.
- Audit privileged access and sensitive reads; redact secrets and PII from logs.
- Define retention, export, erasure and legal hold policies before public launch.

## Implementation roadmap
1. **Foundation (done):** profile, workspaces, memberships, role/permission registry, store/supplier workspaces, plan/subscription skeleton, RLS, signup bootstrap.
2. **Auth and workspace UX:** login, email verification, reset, session handling, workspace picker, seller/supplier onboarding, invitations, membership RPC, audit triggers.
3. **Buyer commerce:** addresses, cart, favorites, comparison, orders and immutable order snapshots.
4. **Seller operations:** product ownership model, inventory, order fulfillment, returns, messaging, analytics.
5. **Supplier integrations:** feed/API secrets, mapping, preview, scheduled sync, stock/price reconciliation, order/status exchange.
6. **Billing:** plans, feature/limit resolver, trials, provider checkout/webhooks, invoices, cancellations, dunning.
7. **Support and ROVER CONTROL:** tickets, assignment, SLA, disputes, moderation, approvals, admin dashboard.
8. **Hardening:** adversarial RLS tests, abuse/rate-limit tests, backup/restore drill, observability, accessibility and load tests.

## Current implementation boundaries
The Phase 1 schema is present in the live Supabase project. The catalog frontend and `/.netlify/functions/products` remain untouched. No buyer checkout, payment processing, seller payout or supplier synchronization is claimed to be live yet. Do not enable paid plans or accept real payments until the billing provider, legal terms, refund rules and webhook verification are implemented.
