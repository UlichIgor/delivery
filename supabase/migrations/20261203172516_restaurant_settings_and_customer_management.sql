-- Editable restaurant configuration and admin customer maintenance.
begin;
create table if not exists public.restaurant_settings (
  id smallint primary key default 1 check (id = 1),
  restaurant_name text not null default 'Feast Sushi',
  city text not null default 'Чернігів',
  phone text not null default '+380688744734',
  opening_hours jsonb not null default '{"monday":"10:00-22:00","tuesday":"10:00-22:00","wednesday":"10:00-22:00","thursday":"10:00-22:00","friday":"10:00-23:00","saturday":"10:00-23:00","sunday":"10:00-22:00"}'::jsonb,
  delivery_fee numeric(10,2) not null default 0 check (delivery_fee >= 0),
  minimum_order numeric(10,2) not null default 0 check (minimum_order >= 0),
  delivery_radius_km numeric(6,2) not null default 10 check (delivery_radius_km >= 0),
  delivery_note text not null default '',
  updated_at timestamptz not null default now()
);
alter table public.restaurant_settings enable row level security;
grant select, insert, update on public.restaurant_settings to authenticated;
drop policy if exists "Admins can manage restaurant settings" on public.restaurant_settings;
create policy "Admins can manage restaurant settings" on public.restaurant_settings
for all to authenticated
using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
drop policy if exists "Admins can update customers" on public.customers;
create policy "Admins can update customers" on public.customers
for update to authenticated
using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
insert into public.restaurant_settings (id) values (1) on conflict (id) do nothing;
commit;
