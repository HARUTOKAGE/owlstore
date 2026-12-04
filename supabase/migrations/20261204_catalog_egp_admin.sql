-- Run once on an existing OWL STORE database. Do not run setup.sql again.
-- Converts the original USD catalog and saved orders to EGP at 54.0063 EGP/USD.
-- The currency marker makes this conversion safe to re-run.

create table if not exists public.categories (
  name text primary key check (length(trim(name)) between 2 and 40),
  created_at timestamptz not null default now()
);
insert into public.categories (name) values ('Accessories'), ('Electronics'), ('Home'), ('Essentials')
on conflict (name) do nothing;
insert into public.categories (name)
select distinct category from public.products where length(trim(category)) between 2 and 40
on conflict (name) do nothing;
create unique index if not exists categories_name_ci_unique on public.categories (lower(name));

alter table public.products drop constraint if exists products_category_check;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'products_category_fkey' and conrelid = 'public.products'::regclass) then
    alter table public.products add constraint products_category_fkey foreign key (category) references public.categories(name) on update cascade on delete restrict;
  end if;
end $$;

create table if not exists public.store_settings (key text primary key, value text not null);
alter table public.store_settings enable row level security;
revoke all on table public.store_settings from anon, authenticated;
insert into public.store_settings (key, value) values ('currency', 'USD') on conflict (key) do nothing;
do $$
begin
  if (select value from public.store_settings where key = 'currency') = 'USD' then
    update public.products set price = round(price * 54.0063, 2), old_price = case when old_price is null then null else round(old_price * 54.0063, 2) end;
    update public.orders set subtotal = round(subtotal * 54.0063, 2),
      shipping = case when subtotal * 54.0063 >= 8100 then 0 else 650 end,
      total = round(subtotal * 54.0063, 2) + case when subtotal * 54.0063 >= 8100 then 0 else 650 end;
    update public.order_items set unit_price = round(unit_price * 54.0063, 2);
    update public.store_settings set value = 'EGP' where key = 'currency';
  end if;
end $$;

-- Keep the requested owner account privileged while preserving customer roles for everyone else.
insert into public.profiles (id, full_name, role)
select u.id, coalesce(u.raw_user_meta_data ->> 'full_name', ''),
  case when lower(u.email) = 'salehziad04@gmail.com' then 'admin' else 'customer' end
from auth.users u
on conflict (id) do nothing;
update public.profiles p set role = 'admin'
from auth.users u where p.id = u.id and lower(u.email) = 'salehziad04@gmail.com';

alter table public.categories enable row level security;
revoke all on table public.categories from anon, authenticated;
grant select on table public.categories to anon, authenticated;
grant insert, delete on table public.categories to authenticated;
drop policy if exists categories_read_all on public.categories;
create policy categories_read_all on public.categories for select to anon, authenticated using (true);
drop policy if exists categories_admin_insert on public.categories;
create policy categories_admin_insert on public.categories for insert to authenticated with check ((select public.is_store_admin()));
drop policy if exists categories_admin_delete on public.categories;
create policy categories_admin_delete on public.categories for delete to authenticated using ((select public.is_store_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];
drop policy if exists product_images_public_read on storage.objects;
create policy product_images_public_read on storage.objects for select to public using (bucket_id = 'product-images');
drop policy if exists product_images_admin_insert on storage.objects;
create policy product_images_admin_insert on storage.objects for insert to authenticated with check (bucket_id = 'product-images' and (select public.is_store_admin()));
drop policy if exists product_images_admin_delete on storage.objects;
create policy product_images_admin_delete on storage.objects for delete to authenticated using (bucket_id = 'product-images' and (select public.is_store_admin()));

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
      or not exists (select 1 from public.products p where p.id = input.product_id and p.active)) then
    raise exception 'One or more products are unavailable or have an invalid quantity.'; end if;
  if (select count(*) from jsonb_to_recordset(p_items) as input(product_id text, quantity integer))
     <> (select count(distinct product_id) from jsonb_to_recordset(p_items) as input(product_id text, quantity integer)) then
    raise exception 'Each product can appear only once in the order.'; end if;
  select sum(p.price * input.quantity)::numeric(10,2) into v_subtotal
  from jsonb_to_recordset(p_items) as input(product_id text, quantity integer)
  join public.products p on p.id = input.product_id and p.active;
  v_shipping := case when v_subtotal >= 8100 then 0 else 650 end;
  insert into public.orders (id, order_number, user_id, customer_name, email, address, city, postal_code, subtotal, shipping, total)
  values (v_order_id, v_order_number, v_user_id, trim(p_customer_name), lower(trim(p_email)), trim(p_address), trim(p_city), trim(p_postal_code), v_subtotal, v_shipping, v_subtotal + v_shipping);
  insert into public.order_items (order_id, product_id, name, quantity, unit_price)
  select v_order_id, p.id, p.name, input.quantity, p.price
  from jsonb_to_recordset(p_items) as input(product_id text, quantity integer)
  join public.products p on p.id = input.product_id and p.active;
  return query select v_order_id, v_order_number, v_subtotal + v_shipping;
end;
$$;
revoke all on function public.place_order(text, text, text, text, text, jsonb) from public;
grant execute on function public.place_order(text, text, text, text, text, jsonb) to authenticated;
