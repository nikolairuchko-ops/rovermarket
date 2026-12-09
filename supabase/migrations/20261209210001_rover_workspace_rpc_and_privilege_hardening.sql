-- ROVER MARKET Phase 1.1: tighten direct writes and safely bootstrap store/supplier workspaces.
-- Followed by 20261209210002_rover_workspace_invoker_policy_fix.sql.
create or replace function public.create_workspace(
  p_workspace_type text, p_name text, p_public_name text default null
)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare v_user_id uuid := auth.uid(); v_workspace_id uuid; v_role_key text;
begin
 if v_user_id is null then raise exception 'Authentication required' using errcode='28000'; end if;
 if p_workspace_type not in ('store','supplier') then raise exception 'Unsupported workspace type' using errcode='22023'; end if;
 if p_name is null or char_length(trim(p_name))<2 or char_length(trim(p_name))>160 then
   raise exception 'Invalid workspace name' using errcode='22023'; end if;
 v_role_key := case when p_workspace_type='store' then 'store_owner' else 'supplier_owner' end;
 insert into public.workspaces(workspace_type,name,created_by)
 values(p_workspace_type,trim(p_name),v_user_id) returning id into v_workspace_id;
 insert into public.workspace_members(workspace_id,user_id,role_key,status)
 values(v_workspace_id,v_user_id,v_role_key,'active');
 if p_workspace_type='store' then
   insert into public.stores(workspace_id,public_name)
   values(v_workspace_id,coalesce(nullif(trim(p_public_name),''),trim(p_name)));
 end if;
 return v_workspace_id;
end; $$;
revoke all on function public.create_workspace(text,text,text) from public,anon;
grant execute on function public.create_workspace(text,text,text) to authenticated;

-- Clients may not assign roles, alter billing lifecycle, verification, commissions or audit.
revoke insert,update,delete on public.workspace_members from authenticated;
revoke insert,update,delete on public.workspaces from authenticated;
grant update(name,slug) on public.workspaces to authenticated;
revoke insert,update,delete on public.stores from authenticated;
grant update(legal_name,public_name,description,country_code) on public.stores to authenticated;
revoke insert,update,delete on public.subscriptions from authenticated;
revoke insert,update,delete on public.supplier_connections from authenticated;
revoke insert,update,delete on public.audit_logs from authenticated;

-- The creator may establish only their own first owner membership in a new tenant.
grant insert(workspace_type,name,created_by) on public.workspaces to authenticated;
grant insert(workspace_id,user_id,role_key,status) on public.workspace_members to authenticated;
grant insert(workspace_id,public_name) on public.stores to authenticated;

drop policy if exists workspace_insert_creator on public.workspaces;
drop policy if exists workspace_update_manage on public.workspaces;
create policy workspace_update_manage on public.workspaces for update to authenticated
using(private.has_workspace_permission(id,'store.update'))
with check(private.has_workspace_permission(id,'store.update'));
drop policy if exists members_insert_manage on public.workspace_members;
drop policy if exists members_update_manage on public.workspace_members;
drop policy if exists stores_insert_owner on public.stores;
drop policy if exists stores_update_owner on public.stores;
create policy stores_update_owner on public.stores for update to authenticated
using(private.has_workspace_permission(workspace_id,'store.update'))
with check(private.has_workspace_permission(workspace_id,'store.update'));
drop policy if exists subscriptions_insert_owner on public.subscriptions;
drop policy if exists subscriptions_update_owner on public.subscriptions;
