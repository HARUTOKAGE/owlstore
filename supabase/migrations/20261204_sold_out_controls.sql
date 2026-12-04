-- Run after the catalog EGP migration on an existing OWL STORE database.
-- Adds a customer-visible sold-out state and prevents ordering sold products.
alter table public.products add column if not exists sold_out boolean not null default false;
alter table public.order_items alter column product_id drop not null;
alter table public.order_items drop constraint if exists order_items_product_id_fkey;
alter table public.order_items add constraint order_items_product_id_fkey
  foreign key (product_id) references public.products(id) on delete set null;
grant delete on table public.products to authenticated;
drop policy if exists products_admin_delete on public.products;
create policy products_admin_delete on public.products for delete to authenticated using ((select public.is_store_admin()));

create or replace function public.place_order(
  p_customer_name text, p_email text, p_address text, p_city text, p_postal_code text, p_items jsonb
)
returns table (order_id uuid, order_number text, total numeric)
language plpgsql security definer set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_order_id uuid := gen_random_uuid();
  v_order_number text := 'OWL-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  v_subtotal numeric(10,2);
  v_shipping numeric(10,2);
begin
  if v_user_id is null then raise exception 'Please sign in before placing an order.'; end if;
  if length(trim(coalesce(p_customer_name, ''))) < 2 or position('@' in coalesce(p_email, '')) < 2
     or length(trim(coalesce(p_address, ''))) < 3 or length(trim(coalesce(p_city, ''))) < 2
     or length(trim(coalesce(p_postal_code, ''))) < 2 then raise exception 'Please provide complete delivery details.'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 50 then
    raise exception 'Your bag must contain between 1 and 50 different products.'; end if;
  if exists (select 1 from jsonb_to_recordset(p_items) as input(product_id text, quantity integer)
    where input.quantity is null or input.quantity < 1 or input.quantity > 99
      or not exists (select 1 from public.products p where p.id = input.product_id and p.active and not p.sold_out)) then
    raise exception 'One or more products are unavailable, sold out, or have an invalid quantity.'; end if;
  if (select count(*) from jsonb_to_recordset(p_items) as input(product_id text, quantity integer))
     <> (select count(distinct product_id) from jsonb_to_recordset(p_items) as input(product_id text, quantity integer)) then
    raise exception 'Each product can appear only once in the order.'; end if;
  select sum(p.price * input.quantity)::numeric(10,2) into v_subtotal
  from jsonb_to_recordset(p_items) as input(product_id text, quantity integer)
  join public.products p on p.id = input.product_id and p.active and not p.sold_out;
  v_shipping := case when v_subtotal >= 8100 then 0 else 650 end;
  insert into public.orders (id, order_number, user_id, customer_name, email, address, city, postal_code, subtotal, shipping, total)
  values (v_order_id, v_order_number, v_user_id, trim(p_customer_name), lower(trim(p_email)), trim(p_address), trim(p_city), trim(p_postal_code), v_subtotal, v_shipping, v_subtotal + v_shipping);
  insert into public.order_items (order_id, product_id, name, quantity, unit_price)
  select v_order_id, p.id, p.name, input.quantity, p.price
  from jsonb_to_recordset(p_items) as input(product_id text, quantity integer)
  join public.products p on p.id = input.product_id and p.active and not p.sold_out;
  return query select v_order_id, v_order_number, v_subtotal + v_shipping;
end;
$$;
revoke all on function public.place_order(text, text, text, text, text, jsonb) from public;
grant execute on function public.place_order(text, text, text, text, text, jsonb) to authenticated;
