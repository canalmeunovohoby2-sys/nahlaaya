alter table public.products
  add column if not exists sku text;

-- Preserva exatamente os códigos atuais usados como identificador dos produtos.
update public.products
set sku = id
where sku is null or btrim(sku) = '';

alter table public.products
  alter column sku set not null;

create unique index if not exists products_sku_key
  on public.products (sku);

comment on column public.products.sku is
  'Código SKU do produto. Deve ser idêntico ao código cadastrado no Bling.';
