alter table public.menus
  add column gallery_urls text[] not null default '{}',
  add constraint menus_gallery_limit check (
    cardinality(gallery_urls) <= 2
    and (cardinality(gallery_urls) = 0 or length(trim(image_url)) > 0)
  );

alter table public.banners alter column title set default 'Banner';
