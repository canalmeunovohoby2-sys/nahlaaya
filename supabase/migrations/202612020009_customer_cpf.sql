-- CPF/CNPJ obrigatório em novos pedidos e persistido no cliente.

alter function public.create_order(jsonb)
  rename to create_order_legacy;

create or replace function public.create_order(p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_cpf text := regexp_replace(
    coalesce(p_payload->'buyer'->>'cpf', ''),
    '\D',
    '',
    'g'
  );
  v_email text := lower(btrim(coalesce(p_payload->'buyer'->>'email', '')));
  v_result jsonb;
begin
  if v_cpf is null or char_length(v_cpf) not in (11, 14) then
    raise exception 'Informe um CPF/CNPJ válido para o comprador.'
      using errcode = '22023';
  end if;

  v_result := public.create_order_legacy(p_payload);

  update public.customers
  set cpf = v_cpf
  where email = v_email;

  return v_result;
end;
$$;

revoke all on function public.create_order(jsonb) from public, anon, authenticated;
grant execute on function public.create_order(jsonb) to service_role;

revoke all on function public.create_order_legacy(jsonb) from public, anon, authenticated;
grant execute on function public.create_order_legacy(jsonb) to service_role;
