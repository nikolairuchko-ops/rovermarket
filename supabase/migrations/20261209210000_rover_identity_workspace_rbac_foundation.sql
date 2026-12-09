-- ROVER MARKET Phase 1: identity, workspaces, RBAC and seller onboarding.
-- Additive only. Existing public.products and its policies are intentionally untouched.
create schema if not exists private;

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '', phone text, avatar_url text,
  locale text not null default 'uk' check (locale in ('uk','ru','en','de')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  workspace_type text not null check (workspace_type in ('personal','store','supplier','platform')),
  name text not null check (char_length(name) between 2 and 160),
  slug text unique,
  status text not null default 'active' check (status in ('active','suspended','closed','pending_review')),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.roles (
  role_key text primary key, label text not null,
  scope text not null check (scope in ('personal','workspace','platform')),
  description text not null default ''
);
create table if not exists public.permissions (
  permission_key text primary key, description text not null
);
create table if not exists public.role_permissions (
  role_key text not null references public.roles(role_key) on delete cascade,
  permission_key text not null references public.permissions(permission_key) on delete cascade,
  primary key(role_key,permission_key)
);
create table if not exists public.workspace_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role_key text not null references public.roles(role_key),
  status text not null default 'active' check (status in ('invited','active','suspended','removed')),
  invited_by uuid references auth.users(id), created_at timestamptz not null default now(),
  unique(workspace_id,user_id)
);
create index if not exists workspace_members_user_idx on public.workspace_members(user_id,status);
create index if not exists workspace_members_workspace_idx on public.workspace_members(workspace_id,status);

create table if not exists public.stores (
  workspace_id uuid primary key references public.workspaces(id) on delete cascade,
  legal_name text, public_name text not null, description text not null default '',
  country_code text not null default 'UA' check (country_code ~ '^[A-Z]{2}$'),
  verification_status text not null default 'draft'
    check (verification_status in ('draft','submitted','in_review','verified','rejected','suspended')),
  commission_bps integer not null default 1000 check (commission_bps between 0 and 5000),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.supplier_connections (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  connection_type text not null check (connection_type in ('xml','yml','api','csv','manual')),
  endpoint_url text,
  status text not null default 'draft'
    check (status in ('draft','pending_review','active','paused','error','revoked')),
  sync_frequency_minutes integer not null default 60 check (sync_frequency_minutes between 5 and 1440),
  last_sync_at timestamptz, created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists supplier_connections_workspace_idx on public.supplier_connections(workspace_id);

create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(), plan_code text not null unique,
  name text not null, audience text not null check (audience in ('buyer','seller','supplier')),
  billing_period text not null check (billing_period in ('monthly','yearly','free')),
  price_minor bigint not null default 0 check (price_minor >= 0),
  currency text not null default 'UAH' check (currency ~ '^[A-Z]{3}$'),
  trial_days integer not null default 0 check (trial_days between 0 and 90),
  is_active boolean not null default false, created_at timestamptz not null default now()
);
create table if not exists public.plan_features (
  plan_id uuid not null references public.plans(id) on delete cascade,
  feature_key text not null, enabled boolean not null default true,
  limit_value bigint check (limit_value is null or limit_value >= 0),
  primary key(plan_id,feature_key)
);
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  plan_id uuid not null references public.plans(id),
  status text not null default 'trialing'
    check (status in ('trialing','active','past_due','paused','cancelled','expired')),
  started_at timestamptz not null default now(), trial_ends_at timestamptz,
  current_period_start timestamptz, current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  provider text, provider_subscription_id text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists subscriptions_workspace_status_idx on public.subscriptions(workspace_id,status);
create table if not exists public.audit_logs (
  id bigint generated always as identity primary key,
  actor_user_id uuid references auth.users(id) on delete set null,
  workspace_id uuid references public.workspaces(id) on delete set null,
  action text not null, resource_type text not null, resource_id text,
  metadata jsonb not null default '{}'::jsonb, created_at timestamptz not null default now()
);
create index if not exists audit_logs_workspace_created_idx on public.audit_logs(workspace_id,created_at desc);

insert into public.roles(role_key,label,scope,description) values
 ('buyer','Покупатель','personal','Покупки и личные данные'),
 ('store_owner','Владелец магазина','workspace','Полный доступ в пределах своего магазина'),
 ('store_manager','Менеджер магазина','workspace','Операционное управление магазином'),
 ('catalog_manager','Менеджер каталога','workspace','Товары, цены и остатки'),
 ('fulfillment_manager','Менеджер заказов','workspace','Обработка заказов и возвратов'),
 ('supplier_owner','Владелец поставщика','workspace','Управление интеграциями поставщика'),
 ('supplier_operator','Оператор поставщика','workspace','Мониторинг синхронизации'),
 ('support_agent','Специалист поддержки','platform','Доступ только к назначенным обращениям'),
 ('platform_admin','Администратор платформы','platform','Административные полномочия ROVER CONTROL')
on conflict(role_key) do nothing;

insert into public.permissions(permission_key,description) values
 ('profile.read','Просмотр собственного профиля'),('profile.update','Изменение собственного профиля'),
 ('workspace.read','Просмотр рабочего пространства'),('workspace.manage_members','Управление участниками пространства'),
 ('store.read','Просмотр магазина'),('store.update','Изменение настроек магазина'),('store.submit_verification','Подача магазина на проверку'),
 ('catalog.manage','Управление товарами, ценами и остатками'),('orders.manage','Обработка заказов'),
 ('customers.read','Просмотр клиентов в рамках магазина'),('analytics.read','Просмотр аналитики'),
 ('payouts.read','Просмотр выплат'),('subscription.manage','Управление подпиской пространства'),
 ('supplier_connections.manage','Управление подключениями поставщика'),('supplier_sync.run','Запуск синхронизации'),
 ('support.case.read_assigned','Просмотр назначенных обращений'),('support.case.reply_assigned','Ответ по назначенным обращениям'),
 ('platform.users.manage','Управление пользователями'),('platform.stores.moderate','Модерация магазинов'),
 ('platform.billing.manage','Управление тарифами и платежными статусами'),('platform.support.manage','Распределение обращений и контроль SLA'),
 ('platform.security.audit','Просмотр журнала безопасности')
on conflict(permission_key) do nothing;

insert into public.role_permissions(role_key,permission_key)
select 'buyer', unnest(array['profile.read','profile.update']) on conflict do nothing;
insert into public.role_permissions(role_key,permission_key)
select 'store_owner', unnest(array['profile.read','profile.update','workspace.read','workspace.manage_members','store.read','store.update','store.submit_verification','catalog.manage','orders.manage','customers.read','analytics.read','payouts.read','subscription.manage']) on conflict do nothing;
insert into public.role_permissions(role_key,permission_key)
select 'store_manager', unnest(array['workspace.read','catalog.manage','orders.manage','customers.read','analytics.read']) on conflict do nothing;
insert into public.role_permissions(role_key,permission_key)
select 'catalog_manager', unnest(array['workspace.read','catalog.manage']) on conflict do nothing;
insert into public.role_permissions(role_key,permission_key)
select 'fulfillment_manager', unnest(array['workspace.read','orders.manage','customers.read']) on conflict do nothing;
insert into public.role_permissions(role_key,permission_key)
select 'supplier_owner', unnest(array['profile.read','profile.update','workspace.read','workspace.manage_members','supplier_connections.manage','supplier_sync.run','subscription.manage']) on conflict do nothing;
insert into public.role_permissions(role_key,permission_key)
select 'supplier_operator', unnest(array['workspace.read','supplier_sync.run']) on conflict do nothing;
insert into public.role_permissions(role_key,permission_key)
select 'support_agent', unnest(array['support.case.read_assigned','support.case.reply_assigned']) on conflict do nothing;
insert into public.role_permissions(role_key,permission_key)
select 'platform_admin', unnest(array['platform.users.manage','platform.stores.moderate','platform.billing.manage','platform.support.manage','platform.security.audit']) on conflict do nothing;

create or replace function private.is_workspace_member(p_workspace_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
 select exists(select 1 from public.workspace_members wm
 where wm.workspace_id=p_workspace_id and wm.user_id=(select auth.uid()) and wm.status='active');
$$;
create or replace function private.has_workspace_permission(p_workspace_id uuid,p_permission text)
returns boolean language sql stable security definer set search_path = '' as $$
 select exists(select 1 from public.workspace_members wm
 join public.role_permissions rp on rp.role_key=wm.role_key
 where wm.workspace_id=p_workspace_id and wm.user_id=(select auth.uid())
 and wm.status='active' and rp.permission_key=p_permission);
$$;
create or replace function private.is_platform_admin()
returns boolean language sql stable security definer set search_path = '' as $$
 select exists(select 1 from public.workspace_members wm join public.workspaces w on w.id=wm.workspace_id
 where wm.user_id=(select auth.uid()) and wm.status='active'
 and wm.role_key='platform_admin' and w.workspace_type='platform' and w.status='active');
$$;
revoke all on function private.is_workspace_member(uuid) from public,anon;
revoke all on function private.has_workspace_permission(uuid,text) from public,anon;
revoke all on function private.is_platform_admin() from public,anon;
grant usage on schema private to authenticated;
grant execute on function private.is_workspace_member(uuid) to authenticated;
grant execute on function private.has_workspace_permission(uuid,text) to authenticated;
grant execute on function private.is_platform_admin() to authenticated;

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.roles enable row level security;
alter table public.permissions enable row level security;
alter table public.role_permissions enable row level security;
alter table public.workspace_members enable row level security;
alter table public.stores enable row level security;
alter table public.supplier_connections enable row level security;
alter table public.plans enable row level security;
alter table public.plan_features enable row level security;
alter table public.subscriptions enable row level security;
alter table public.audit_logs enable row level security;

revoke all on public.profiles,public.workspaces,public.roles,public.permissions,public.role_permissions,
 public.workspace_members,public.stores,public.supplier_connections,public.plans,public.plan_features,
 public.subscriptions,public.audit_logs from anon,authenticated;
grant select,insert,update on public.profiles to authenticated;
grant select on public.workspaces,public.roles,public.permissions,public.role_permissions,public.workspace_members,
 public.stores,public.supplier_connections,public.plans,public.plan_features,public.subscriptions to authenticated;
grant select on public.audit_logs to authenticated;

create policy profile_select_own on public.profiles for select to authenticated using((select auth.uid())=user_id);
create policy profile_insert_own on public.profiles for insert to authenticated with check((select auth.uid())=user_id);
create policy profile_update_own on public.profiles for update to authenticated using((select auth.uid())=user_id) with check((select auth.uid())=user_id);
create policy workspace_select_member on public.workspaces for select to authenticated using(private.is_workspace_member(id));
create policy roles_read_authenticated on public.roles for select to authenticated using(true);
create policy permissions_read_authenticated on public.permissions for select to authenticated using(true);
create policy role_permissions_read_authenticated on public.role_permissions for select to authenticated using(true);
create policy members_read_same_workspace on public.workspace_members for select to authenticated using(private.is_workspace_member(workspace_id));
create policy stores_read_member on public.stores for select to authenticated using(private.is_workspace_member(workspace_id));
create policy stores_update_owner on public.stores for update to authenticated
 using(private.has_workspace_permission(workspace_id,'store.update'))
 with check(private.has_workspace_permission(workspace_id,'store.update'));
create policy supplier_connections_read_member on public.supplier_connections for select to authenticated using(private.is_workspace_member(workspace_id));
create policy plans_read_active on public.plans for select to authenticated using(is_active=true);
create policy plan_features_read_active on public.plan_features for select to authenticated
 using(exists(select 1 from public.plans p where p.id=plan_id and p.is_active=true));
create policy subscriptions_read_member on public.subscriptions for select to authenticated using(private.is_workspace_member(workspace_id));
create policy audit_logs_read_admin on public.audit_logs for select to authenticated using(private.is_platform_admin());

-- Narrow server-side RPC creates a store/supplier workspace and owner membership atomically.
create or replace function public.create_workspace(p_workspace_type text,p_name text,p_public_name text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_user_id uuid := auth.uid(); v_workspace_id uuid;
 v_role_key text;
begin
 if v_user_id is null then raise exception 'Authentication required' using errcode='28000'; end if;
 if p_workspace_type not in ('store','supplier') then raise exception 'Unsupported workspace type' using errcode='22023'; end if;
 if p_name is null or char_length(trim(p_name))<2 or char_length(trim(p_name))>160 then
   raise exception 'Invalid workspace name' using errcode='22023'; end if;
 v_role_key := case when p_workspace_type='store' then 'store_owner' else 'supplier_owner' end;
 insert into public.workspaces(workspace_type,name,created_by) values(p_workspace_type,trim(p_name),v_user_id)
 returning id into v_workspace_id;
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

-- Auth signup creates profile and personal buyer workspace. User metadata is display-only.
create or replace function private.bootstrap_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_workspace_id uuid;
begin
 insert into public.profiles(user_id,display_name)
 values(new.id,coalesce(new.raw_user_meta_data->>'full_name','')) on conflict(user_id) do nothing;
 insert into public.workspaces(workspace_type,name,created_by)
 values('personal','Personal workspace',new.id) returning id into v_workspace_id;
 insert into public.workspace_members(workspace_id,user_id,role_key,status)
 values(v_workspace_id,new.id,'buyer','active') on conflict(workspace_id,user_id) do nothing;
 return new;
end; $$;
revoke all on function private.bootstrap_new_user() from public,anon,authenticated;
drop trigger if exists on_auth_user_created_rover on auth.users;
create trigger on_auth_user_created_rover after insert on auth.users
for each row execute function private.bootstrap_new_user();

-- Hardening: clients cannot directly assign roles, alter verification/commission,
-- create or change subscription lifecycle, supplier connection state, or write audit records.
revoke insert,update,delete on public.workspace_members from authenticated;
revoke insert,update,delete on public.workspaces from authenticated;
grant update(name,slug) on public.workspaces to authenticated;
revoke insert,update,delete on public.stores from authenticated;
grant update(legal_name,public_name,description,country_code) on public.stores to authenticated;
revoke insert,update,delete on public.subscriptions from authenticated;
revoke insert,update,delete on public.supplier_connections from authenticated;
revoke insert,update,delete on public.audit_logs from authenticated;
