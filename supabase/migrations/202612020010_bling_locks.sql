-- Travas de sincronização de pedido e renovação do token Bling.

alter table public.orders
  add column if not exists bling_sync_lock_token text,
  add column if not exists bling_sync_locked_at timestamptz;

alter table public.bling_tokens
  add column if not exists refresh_lock_token text,
  add column if not exists refresh_lock_at timestamptz;

create or replace function public.claim_bling_sync(
  p_order_id bigint,
  p_token text,
  p_lease_seconds integer default 120
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_claimed boolean := false;
begin
  update public.orders
  set
    bling_sync_lock_token = p_token,
    bling_sync_locked_at = now()
  where id = p_order_id
    and (
      bling_sync_lock_token is null
      or bling_sync_locked_at < now() - make_interval(secs => p_lease_seconds)
    )
  returning true into v_claimed;

  return coalesce(v_claimed, false);
end;
$$;

create or replace function public.release_bling_sync(
  p_order_id bigint,
  p_token text
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_released boolean := false;
begin
  update public.orders
  set
    bling_sync_lock_token = null,
    bling_sync_locked_at = null
  where id = p_order_id
    and bling_sync_lock_token = p_token
  returning true into v_released;

  return coalesce(v_released, false);
end;
$$;

create or replace function public.claim_bling_refresh(
  p_token text,
  p_lease_seconds integer default 60
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_claimed boolean := false;
begin
  update public.bling_tokens
  set
    refresh_lock_token = p_token,
    refresh_lock_at = now()
  where id = 'default'
    and (
      refresh_lock_token is null
      or refresh_lock_at < now() - make_interval(secs => p_lease_seconds)
    )
  returning true into v_claimed;

  return coalesce(v_claimed, false);
end;
$$;

create or replace function public.release_bling_refresh(p_token text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_released boolean := false;
begin
  update public.bling_tokens
  set
    refresh_lock_token = null,
    refresh_lock_at = null
  where id = 'default'
    and refresh_lock_token = p_token
  returning true into v_released;

  return coalesce(v_released, false);
end;
$$;

revoke all on function public.claim_bling_sync(bigint, text, integer) from public, anon, authenticated;
revoke all on function public.release_bling_sync(bigint, text) from public, anon, authenticated;
revoke all on function public.claim_bling_refresh(text, integer) from public, anon, authenticated;
revoke all on function public.release_bling_refresh(text) from public, anon, authenticated;

grant execute on function public.claim_bling_sync(bigint, text, integer) to service_role;
grant execute on function public.release_bling_sync(bigint, text) to service_role;
grant execute on function public.claim_bling_refresh(text, integer) to service_role;
grant execute on function public.release_bling_refresh(text) to service_role;
