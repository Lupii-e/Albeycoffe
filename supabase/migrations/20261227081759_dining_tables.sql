create table public.dining_tables (
  id smallint primary key check (id between 1 and 99),
  name text not null check (name = btrim(name) and length(name) between 1 and 32)
);
create unique index dining_tables_name on public.dining_tables (lower(name));

insert into public.dining_tables (id, name)
select n, 'Meja ' || lpad(n::text, 2, '0') from generate_series(1, 5) n;

alter table public.dining_tables enable row level security;
revoke all on public.dining_tables from public, anon, authenticated;
grant select on public.dining_tables to anon, authenticated;
grant insert (id, name), update (name) on public.dining_tables to authenticated;
create policy table_names on public.dining_tables for select to anon, authenticated using (true);
create policy add_table on public.dining_tables for insert to authenticated
  with check ((select private.staff()) = 'admin');
create policy rename_table on public.dining_tables for update to authenticated
  using ((select private.staff()) = 'admin')
  with check ((select private.staff()) = 'admin');
