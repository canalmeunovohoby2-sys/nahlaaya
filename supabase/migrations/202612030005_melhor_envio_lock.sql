alter table public.integration_connections
  add column if not exists refresh_lock_token text,
  add column if not exists refresh_lock_at timestamptz;

create or replace function public.claim_melhor_envio_refresh(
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
  update public.integration_connections
  set
    refresh_lock_token = p_token,
    refresh_lock_at = now()
  where provider = 'melhor_envio'
    and (
      refresh_lock_token is null
      or refresh_lock_at < now() - make_interval(secs => p_lease_seconds)
    )
  returning true into v_claimed;

  return coalesce(v_claimed, false);
end;
$$;

create or replace function public.release_melhor_envio_refresh(p_token text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_released boolean := false;
begin
  update public.integration_connections
  set
    refresh_lock_token = null,
    refresh_lock_at = null
  where provider = 'melhor_envio'
    and refresh_lock_token = p_token
  returning true into v_released;

  return coalesce(v_released, false);
end;
$$;

revoke all on function public.claim_melhor_envio_refresh(text, integer) from public, anon, authenticated;
revoke all on function public.release_melhor_envio_refresh(text) from public, anon, authenticated;

grant execute on function public.claim_melhor_envio_refresh(text, integer) to service_role;
grant execute on function public.release_melhor_envio_refresh(text) to service_role;
