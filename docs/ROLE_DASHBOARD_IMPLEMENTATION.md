# ROVER MARKET — unified role dashboard implementation

## Delivery branch
`feat/unified-role-workspaces`

## Compatibility
- Keeps the current static HTML/CSS/ES module frontend.
- Keeps Netlify as hosting and Functions runtime.
- Keeps Supabase Auth, the existing `profiles`, `workspaces`, `workspace_members`, `roles`, `permissions`, and `role_permissions` tables.
- Does not replace the public catalog, product endpoint, or current Supabase migrations.
- Uses the existing account page and the existing Supabase JS CDN version already pinned by the project.

## Implemented in this slice
- `src/identity/role-engine.js`: loads only active workspace memberships for the authenticated user, resolves role labels and role-permission mappings, selects the preferred active workspace, and maps each role to a permission-aware module list.
- `src/account.js`: account sign-in/sign-up, recovery, profile, workspace switching/creation and unified role dashboard.
- `account.html`: role dashboard mount point.
- `account.css`: responsive module grid and role context styling.

## Roles represented
- Buyer: profile, orders, cart, saved products/comparison, seller conversations, returns.
- Store owner: overview, catalog, inventory, orders, customers, analytics, payouts, team, subscription.
- Store manager, catalog manager, fulfillment manager: least-privilege subsets.
- Supplier owner/operator: connection management and synchronization.
- Support agent: assigned cases and replies.
- Platform admin: users, store moderation, billing, support/SLA, security audit.

Only modules backed by a current permission are displayed. Modules whose business tables and workflows do not exist yet are marked “Следующий этап”; they are not falsely presented as operational features.

## Security boundary
The role engine is a UI/navigation resolver only. It never writes roles or permissions and it never treats localStorage workspace selection as proof of authorization. Every actual data operation must be protected by Supabase RLS or a narrowly scoped server function. No service-role key is used in the browser.

## Not changed
- No live Supabase DDL or policy change was made in this delivery.
- Existing public catalog table and public active-products read policy remain untouched.
- No order, checkout, payment, refund, payout, supplier-sync or support-ticket feature is claimed to be live.
- No platform-admin membership is self-service; bootstrap must be performed through a controlled operator process.

## Verification checklist before merge/deploy
1. Sign up with a test email; verify the personal workspace and buyer membership are created by the existing auth trigger.
2. Sign in and verify profile, membership, role and permission queries load.
3. Create store and supplier workspaces; verify owner roles and workspace switching.
4. Confirm a user cannot select another user's workspace by editing localStorage.
5. Test each role using separate seeded test accounts and verify only its modules appear.
6. Run direct Supabase API/RLS negative tests for cross-workspace reads and writes.
7. Test password recovery, email confirmation and sign-out.
8. Run Netlify deploy preview and browser checks at desktop and mobile widths.

## Known database follow-up
- `public.products` is global and has no `workspace_id`; add seller-owned listings in an additive migration, preferably through a `store_products` relation and a controlled migration of existing catalog data.
- Buyer commerce, orders, messages, returns, support tickets, inventory, payout and supplier sync domain tables are not yet implemented.
- Supabase Advisor currently reports leaked-password protection disabled and duplicate permissive SELECT policies on `public.workspaces`. These should be addressed in a separate reviewed security migration / Auth configuration change.
