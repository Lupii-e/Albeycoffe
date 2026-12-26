create table public.store_settings (
  id boolean primary key default true check (id),
  kitchen_sound boolean not null default true
);

insert into public.store_settings default values;
alter table public.store_settings enable row level security;
revoke all on public.store_settings from public, anon, authenticated;
grant select on public.store_settings to authenticated;
grant update (kitchen_sound) on public.store_settings to authenticated;

create policy read_settings on public.store_settings for select to authenticated
  using ((select private.staff()) in ('admin', 'kitchen'));
create policy update_settings on public.store_settings for update to authenticated
  using ((select private.staff()) = 'admin')
  with check ((select private.staff()) = 'admin');

alter publication supabase_realtime add table public.store_settings;
