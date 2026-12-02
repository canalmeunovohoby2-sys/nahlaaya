alter table public.orders
  add column if not exists tracking_code text;

comment on column public.orders.tracking_code is
  'Código de rastreio informado manualmente após a geração da etiqueta.';
