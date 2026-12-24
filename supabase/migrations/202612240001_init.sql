create schema if not exists private;
create function private.staff() returns text language sql stable security invoker
set search_path = '' as $$
 select auth.jwt()->'app_metadata'->>'staff_role'
$$;
grant usage on schema private to authenticated;
grant execute on function private.staff() to authenticated;

create table public.menus(
 id uuid primary key default gen_random_uuid(),
 name text not null check (length(trim(name)) between 1 and 70),
 description text not null default '',
 category text not null,
 image_url text not null default '',
 price int not null check(price between 0 and 10000000),
 variants jsonb check(variants is null or jsonb_typeof(variants)='array'),
 is_available boolean not null default true,
 created_at timestamptz not null default now()
);
create table public.orders(
 id uuid primary key default gen_random_uuid(),
 customer_id uuid references auth.users on delete set null default auth.uid(),
 table_number text not null check(table_number ~ '^(0[1-9]|[1-9][0-9])$'),
 status text not null default 'new' check(status in ('new','cooking','done')),
 note text check(length(note)<=300),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table public.order_items(
 id uuid primary key default gen_random_uuid(),
 order_id uuid not null references public.orders on delete cascade,
 menu_id uuid references public.menus on delete set null,
 menu_name text not null,
 selected_variant jsonb not null,
 qty int not null check(qty between 1 and 99),
 unit_price int not null check(unit_price>=0)
);
create index on public.order_items(order_id);
create index on public.order_items(menu_id);
create index on public.orders(customer_id);
create index on public.orders(created_at);

alter table public.menus enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
revoke all on public.menus,public.orders,public.order_items from public,anon,authenticated;
grant select on public.menus to anon,authenticated;
grant insert,update,delete on public.menus to authenticated;
grant select on public.orders,public.order_items to authenticated;
grant update(status) on public.orders to authenticated;
create policy browse on public.menus for select to anon,authenticated using(true);
create policy add_menu on public.menus for insert to authenticated with check((select private.staff())='admin');
create policy delete_menu on public.menus for delete to authenticated using((select private.staff())='admin');
create policy change_menu on public.menus for update to authenticated
 using((select private.staff()) in ('admin','kitchen'))
 with check((select private.staff()) in ('admin','kitchen'));
create function private.stock_only() returns trigger language plpgsql set search_path='' as $$
begin
 if private.staff()='kitchen' and (to_jsonb(new)-'is_available') is distinct from (to_jsonb(old)-'is_available') then
  raise exception 'Dapur hanya bisa mengubah stok';
 end if;
 return new;
end $$;
create trigger guard_stock before update on public.menus for each row execute function private.stock_only();

create policy read_tickets on public.orders for select to authenticated
 using(customer_id=(select auth.uid()) or (select private.staff()) in ('admin','kitchen'));
create policy read_lines on public.order_items for select to authenticated
 using((select private.staff()) in ('admin','kitchen'));
create policy process_order on public.orders for update to authenticated
 using((select private.staff()) in ('admin','kitchen')) with check((select private.staff()) in ('admin','kitchen'));
create function private.advance() returns trigger language plpgsql set search_path='' as $$
begin
 if (old.status,new.status) not in (('new','cooking'),('cooking','done')) then
  raise exception 'Status tidak valid';
 end if;
 new.updated_at=now();
 return new;
end $$;
create trigger guard_status before update of status on public.orders for each row execute function private.advance();

create function public.place_order(seat text,memo text,lines jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare
 ticket uuid;
 line jsonb;
 product public.menus;
 variant_group jsonb;
 adjustment int;
 idx int;
 amount int;
 choices jsonb;
begin
 if auth.uid() is null or jsonb_typeof(lines) is distinct from 'array' or jsonb_array_length(lines) not between 1 and 50 then
  raise exception 'Pesanan tidak valid';
 end if;
 insert into public.orders(table_number,note,customer_id) values(seat,memo,auth.uid()) returning id into ticket;
 for line in select value from jsonb_array_elements(lines) loop
  select * into product from public.menus where id=(line->>'menu_id')::uuid and is_available for share;
  if not found then raise exception 'Menu sudah habis atau dihapus.'; end if;
  amount:=product.price;
  choices:=line->'selected_variant';
  if jsonb_typeof(choices) is distinct from 'array' or jsonb_array_length(choices)<>coalesce(jsonb_array_length(product.variants),0) then
   raise exception 'Pilih ulang varian.';
  end if;
  idx:=0;
  for variant_group in select value from jsonb_array_elements(product.variants) loop
   select (value->>'extra_price')::int into strict adjustment from jsonb_array_elements(variant_group->'options')
    where value->>'label'=choices->>idx;
   amount:=amount+adjustment;
   idx:=idx+1;
  end loop;
  if amount is distinct from (line->>'unit_price')::int then raise exception 'Harga berubah. Pilih ulang menu.'; end if;
  insert into public.order_items(order_id,menu_id,menu_name,selected_variant,qty,unit_price)
   values(ticket,product.id,product.name,choices,(line->>'qty')::int,amount);
 end loop;
 return ticket;
end $$;
revoke execute on function public.place_order(text,text,jsonb) from public,anon;
grant execute on function public.place_order(text,text,jsonb) to authenticated;

alter publication supabase_realtime add table public.orders,public.menus;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('menu-images','menu-images',true,3000000,array['image/webp']);
create policy upload_menu on storage.objects for insert to authenticated
 with check(bucket_id='menu-images' and (select private.staff())='admin');
