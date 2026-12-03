alter table public.shipping_settings
  add column if not exists test_free_shipping boolean not null default false;

comment on column public.shipping_settings.test_free_shipping is
  'Flag temporária de teste: exibe Frete Grátis (Teste) no checkout.';
