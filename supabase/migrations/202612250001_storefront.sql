create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (name=trim(name) and length(name) between 1 and 40 and lower(name)<>'semua'),
  image_url text not null,
  created_at timestamptz not null default now()
);
create unique index categories_lower on public.categories(lower(name));
insert into public.categories(name,image_url,created_at) values
('Coffee','/category-1.webp',now()),
('Non-Coffee','/category-2.webp',now()+interval '1 second'),
('Makanan','/category-3.webp',now()+interval '2 seconds'),
('Snack','/category-4.webp',now()+interval '3 seconds');
insert into public.categories(name,image_url,created_at)
select distinct category,'/category-0.webp',now()+interval '4 seconds' from public.menus on conflict do nothing;
alter table public.menus add constraint menu_category foreign key(category)
 references public.categories(name) on update cascade on delete restrict;
create index menus_category on public.menus(category);

create table public.banners (
 id uuid primary key default gen_random_uuid(),
 title text not null check(length(trim(title)) between 1 and 60),
 caption text not null default '' check(length(caption)<=110),
 image_url text not null,
 menu_id uuid not null references public.menus(id) on delete cascade,
 enabled boolean not null default true,
 position int not null check(position between 1 and 999),
 created_at timestamptz not null default now()
);
create index banners_menu on public.banners(menu_id);
insert into public.banners(title,caption,image_url,menu_id,position)
select m.name,b.caption,b.image_url,m.id,b.position from public.menus m join (values
 ('Kopi Susu Aren','Espresso, susu, dan manisnya gula aren.','/aren.webp',1),
 ('Matcha Latte','Matcha Jepang berpadu dengan lembutnya susu.','/matcha.webp',2),
 ('Butter Croissant','Lapisan pastry renyah untuk teman ngopi.','/croissant.webp',3)
) b(name,caption,image_url,position) on lower(m.name)=lower(b.name);

alter table public.categories enable row level security;
alter table public.banners enable row level security;
revoke all on public.categories,public.banners from public,anon,authenticated;
grant select on public.categories,public.banners to anon,authenticated;
grant insert,update,delete on public.categories,public.banners to authenticated;
create policy browse_categories on public.categories for select to anon,authenticated using(true);
create policy manage_categories on public.categories for all to authenticated
 using((select private.staff())='admin') with check((select private.staff())='admin');
create policy active_banners on public.banners for select to anon,authenticated using(enabled);
create policy manage_banners on public.banners for all to authenticated
 using((select private.staff())='admin') with check((select private.staff())='admin');
create index orders_finished_at on public.orders(updated_at,id) where status='done';
alter publication supabase_realtime add table public.categories,public.banners;
