-- Use restaurant settings in the trusted guest-order transaction.
begin;
alter table public.orders add column if not exists delivery_fee numeric(10,2) not null default 0 check (delivery_fee >= 0);
drop policy if exists "Public can read restaurant settings" on public.restaurant_settings;
create policy "Public can read restaurant settings" on public.restaurant_settings
for select to anon, authenticated using (true);
create or replace function public.submit_order(
  p_name text, p_phone text, p_address text, p_notes text, p_items jsonb
) returns bigint
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_customer_id bigint;
  v_order_id bigint;
  v_subtotal numeric(10,2) := 0;
  v_delivery_fee numeric(10,2) := 0;
  v_minimum_order numeric(10,2) := 0;
  v_item jsonb;
  v_product public.products%rowtype;
  v_quantity integer;
  v_count integer := 0;
begin
  if coalesce(length(trim(p_name)), 0) < 2 or length(trim(p_name)) > 100 then raise exception 'Вкажіть коректне ім’я'; end if;
  if coalesce(length(regexp_replace(p_phone, '[^0-9+]', '', 'g')), 0) < 10 then raise exception 'Перевірте номер телефону'; end if;
  if coalesce(length(trim(p_address)), 0) < 5 or length(trim(p_address)) > 300 then raise exception 'Вкажіть коректну адресу доставки'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 30 then raise exception 'Перевірте кількість позицій у кошику'; end if;
  select coalesce(delivery_fee, 0), coalesce(minimum_order, 0) into v_delivery_fee, v_minimum_order
  from public.restaurant_settings where id = 1;
  insert into public.customers(name, phone) values (trim(p_name), trim(p_phone))
  on conflict (phone) do update set name = excluded.name, updated_at = now()
  returning id into v_customer_id;
  insert into public.orders(customer_id, delivery_address, notes, delivery_fee)
  values (v_customer_id, trim(p_address), coalesce(trim(p_notes), ''), v_delivery_fee)
  returning id into v_order_id;
  for v_item in select value from jsonb_array_elements(p_items) loop
    if coalesce(v_item->>'quantity','') !~ '^[0-9]+$' or coalesce(v_item->>'product_id','') !~ '^[0-9]+$' then raise exception 'Некоректні дані товару'; end if;
    v_quantity := (v_item->>'quantity')::integer;
    if v_quantity < 1 or v_quantity > 50 then raise exception 'Некоректна кількість товару'; end if;
    select * into v_product from public.products where id = (v_item->>'product_id')::bigint and is_active = true;
    if not found then raise exception 'Один із товарів більше недоступний'; end if;
    insert into public.order_items(order_id, product_id, product_title, unit_price, quantity, line_total)
    values (v_order_id, v_product.id, v_product.title, v_product.price, v_quantity, v_product.price * v_quantity);
    v_subtotal := v_subtotal + v_product.price * v_quantity;
    v_count := v_count + 1;
  end loop;
  if v_count = 0 then raise exception 'Кошик порожній'; end if;
  if v_subtotal < v_minimum_order then raise exception 'Мінімальна сума замовлення: % грн', v_minimum_order; end if;
  update public.orders set total = v_subtotal + v_delivery_fee where id = v_order_id;
  return v_order_id;
end;
$function$;
grant execute on function public.submit_order(text,text,text,text,jsonb) to anon, authenticated;
commit;
