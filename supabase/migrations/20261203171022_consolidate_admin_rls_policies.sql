-- Consolidate public/admin RLS policies to avoid overlapping permissive policies.
begin;
drop policy if exists "Admins can manage products" on public.products;
drop policy if exists "Anyone can read active products" on public.products;
create policy "Public and admins can read products" on public.products
for select to anon, authenticated
using (is_active = true or (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));
create policy "Admins can insert products" on public.products
for insert to authenticated
with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Admins can update products" on public.products
for update to authenticated
using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
drop policy if exists "Admins can manage reviews" on public.reviews;
drop policy if exists "Anyone can read approved reviews" on public.reviews;
drop policy if exists "Visitors can submit reviews" on public.reviews;
create policy "Public and admins can read reviews" on public.reviews
for select to anon, authenticated
using (is_approved = true or (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));
create policy "Visitors can submit reviews" on public.reviews
for insert to anon, authenticated
with check (is_approved = false and rating between 1 and 5 and char_length(message) between 5 and 1200);
create policy "Admins can update reviews" on public.reviews
for update to authenticated
using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "Admins can delete reviews" on public.reviews
for delete to authenticated
using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
commit;
