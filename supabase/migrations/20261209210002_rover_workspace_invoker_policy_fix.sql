-- Correct initial owner bootstrap under SECURITY INVOKER.
-- Only a creator can insert a workspace; only their first membership can be self-created.
drop policy if exists member_insert_initial_owner on public.workspace_members;
create policy member_insert_initial_owner on public.workspace_members for insert to authenticated
with check (
 user_id=(select auth.uid()) and status='active'
 and (
  (role_key='store_owner' and exists(select 1 from public.workspaces w where w.id=workspace_id and w.created_by=(select auth.uid()) and w.workspace_type='store'))
  or
  (role_key='supplier_owner' and exists(select 1 from public.workspaces w where w.id=workspace_id and w.created_by=(select auth.uid()) and w.workspace_type='supplier'))
 )
);
drop policy if exists workspace_select_creator on public.workspaces;
create policy workspace_select_creator on public.workspaces for select to authenticated
using(created_by=(select auth.uid()));
