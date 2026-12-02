-- Estrutura inicial da integração Bling v3.

create table if not exists public.bling_tokens (
  id text primary key default 'default',
  access_token text not null,
  refresh_token text not null,
  expires_at timestamptz not null,
  updated_at timestamptz not null default now()
);

alter table public.bling_tokens enable row level security;

revoke all on table public.bling_tokens from public, anon, authenticated;
grant all on table public.bling_tokens to service_role;

comment on table public.bling_tokens is
  'Credenciais OAuth do Bling. Acesso exclusivo via service_role.';

alter table public.orders
  add column if not exists bling_order_id text,
  add column if not exists bling_nfe_id text,
  add column if not exists bling_nfe_number text,
  add column if not exists bling_sync_error text;

comment on column public.orders.bling_order_id is
  'ID do pedido de venda criado no Bling.';
comment on column public.orders.bling_nfe_id is
  'ID interno da NF-e no Bling.';
comment on column public.orders.bling_nfe_number is
  'Número da NF-e emitida no Bling.';
comment on column public.orders.bling_sync_error is
  'Último erro de sincronização/fiscal com o Bling.';
