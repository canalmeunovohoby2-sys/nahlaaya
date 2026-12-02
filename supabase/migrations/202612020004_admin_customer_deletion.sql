-- Exclusão administrativa de clientes.
-- Endereços acompanham o cliente; pedidos continuam protegidos contra exclusão acidental.

alter table public.addresses
  drop constraint if exists addresses_customer_id_fkey;

alter table public.addresses
  add constraint addresses_customer_id_fkey
  foreign key (customer_id) references public.customers(id) on delete cascade;

create or replace function public.delete_customer(p_customer_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_customer public.customers%rowtype;
  v_order_count integer;
begin
  select * into v_customer
  from public.customers
  where id = p_customer_id
  for update;

  if not found then
    raise exception 'Cliente não encontrado.' using errcode = 'P0002';
  end if;

  select count(*) into v_order_count
  from public.orders
  where customer_id = p_customer_id;

  if v_order_count > 0 then
    raise exception 'Este cliente possui % pedido(s). Exclua os pedidos primeiro.',
      v_order_count
      using errcode = 'P0001';
  end if;

  delete from public.addresses where customer_id = p_customer_id;
  delete from public.customers where id = p_customer_id;

  return jsonb_build_object(
    'deleted', true,
    'id', p_customer_id
  );
end;
$$;

revoke all on function public.delete_customer(bigint) from public, anon, authenticated;
grant execute on function public.delete_customer(bigint) to service_role;

grant delete on public.customers to authenticated;
grant delete on public.addresses to authenticated;

drop policy if exists customers_admin_delete on public.customers;
create policy customers_admin_delete
on public.customers
for delete
to authenticated
using (public.is_admin());

drop policy if exists addresses_admin_delete on public.addresses;
create policy addresses_admin_delete
on public.addresses
for delete
to authenticated
using (public.is_admin());
