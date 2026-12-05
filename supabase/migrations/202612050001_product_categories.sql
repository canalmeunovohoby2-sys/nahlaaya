alter table public.products
  add column if not exists categories text[] not null default '{}';

update public.products
set categories = array[
  case
    when category = 'unissex' then 'compartilhavel'
    else category
  end
]
where category is not null
  and btrim(category) <> ''
  and cardinality(categories) = 0;

update public.products
set category = case
  when cardinality(categories) > 0 then categories[1]
  else null
end;

create index if not exists products_categories_gin
  on public.products using gin (categories);

create or replace function public.sync_product_category()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  new.category := case
    when new.categories is not null and cardinality(new.categories) > 0
      then new.categories[1]
    else null
  end;

  return new;
end;
$$;

revoke all on function public.sync_product_category() from public, anon, authenticated;

drop trigger if exists products_sync_category on public.products;
create trigger products_sync_category
before insert or update of categories on public.products
for each row execute function public.sync_product_category();
