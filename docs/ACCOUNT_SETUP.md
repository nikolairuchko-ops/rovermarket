# ROVER MARKET — Account and workspace setup

## Implemented in this phase

- Supabase email/password sign-up and sign-in.
- Email confirmation redirect to the site root.
- Password recovery email and password update after the recovery link.
- Persistent browser session and sign-out.
- Personal profile editing (display name and phone).
- Workspace list and active workspace selection.
- Store and supplier workspace creation through the `create_workspace` RPC.
- The existing product catalog remains in place and is not coupled to account state.

## Supabase Auth dashboard configuration

In **Authentication → URL Configuration**:

1. Set **Site URL** to the canonical public site URL.
2. Add the canonical site root and local development URL (if used) to **Redirect URLs**, for example:
   - `https://rover-market.netlify.app/`
   - `http://localhost:8888/`
3. Keep email confirmation enabled for production.
4. Review the confirmation and password recovery email templates. The browser client uses the implicit browser flow and redirects to the site root; Supabase JS detects the returned session/recovery tokens.

If a custom domain is connected later, add its root URL to the allowlist and use it as the canonical Site URL.

## Security boundaries

- The browser uses only the Supabase publishable key. It is public by design; never put a `sb_secret_*` or service-role key in frontend code.
- User metadata is used only as an initial display-name fallback. It does not grant roles or permissions.
- Public sign-up does not offer a platform-admin role.
- Workspace context is a UI selection, not an authorization credential. Database RLS and permission checks remain authoritative.
- Store and supplier creation is delegated to the existing `SECURITY INVOKER` RPC; the client cannot write subscriptions, audit rows, or supplier connection credentials directly.
- The catalog's existing Netlify Function and public product-read policy were not changed.

## Validation still required

The code is committed, but end-to-end sign-up, email confirmation, password recovery, and cross-workspace denial tests require a real test mailbox/account and a browser session. Also confirm the Supabase redirect allowlist above. Do not treat the interface being deployed as proof that those flows have passed.

## Next development slice

Add a server-validated active-workspace context, store onboarding/review workflow, supplier connection wizard, and permission-aware workspace navigation. Then add orders and billing through server-controlled workflows.
