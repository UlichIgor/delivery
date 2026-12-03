-- Feast Sushi: full admin workspace permissions.
begin;
grant select, insert, update on public.products to authenticated;
drop policy if exists "Admins can manage products" on public.products;
create policy "Admins can manage products" on public.products
for all to authenticated
using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
grant update, delete on public.reviews to authenticated;
drop policy if exists "Admins can manage reviews" on public.reviews;
create policy "Admins can manage reviews" on public.reviews
for all to authenticated
using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
drop policy if exists "Admins can read customers" on public.customers;
create policy "Admins can read customers" on public.customers
for select to authenticated
using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
grant select on public.customers to authenticated;
commit;
