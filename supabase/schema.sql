-- ROVER MARKET initial catalog schema
-- Review and run in the dedicated ROVER MARKET Supabase project only.

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 180),
  description text not null default '' check (char_length(description) <= 3000),
  category text not null check (category in ('audio', 'smart', 'power', 'mobile', 'other')),
  price_amount numeric(12,2) check (price_amount is null or price_amount >= 0),
  currency text not null default 'UAH' check (currency ~ '^[A-Z]{3}$'),
  image_url text check (image_url is null or image_url ~ '^https://'),
  partner_url text check (partner_url is null or partner_url ~ '^https://'),
  partner_name text check (partner_name is null or char_length(partner_name) <= 180),
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists products_active_created_at_idx
  on public.products (created_at desc)
  where is_active = true;

alter table public.products enable row level security;

drop policy if exists "Public can read active products" on public.products;
create policy "Public can read active products"
  on public.products
  for select
  to anon, authenticated
  using (is_active = true);

-- The storefront is read-only. Product management happens through a trusted
-- administrative channel; never expose a service-role/secret key in the browser.
revoke all on table public.products from anon, authenticated;
grant select on table public.products to anon, authenticated;
grant all on table public.products to service_role;

create or replace function public.set_products_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at
  before update on public.products
  for each row execute function public.set_products_updated_at();

