-- Exclusão administrativa de pedidos com devolução automática de estoque.

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.admin_profiles
    where user_id = auth.uid()
      and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated, service_role;

create or replace function public.restore_order_stock_on_delete()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_item public.order_items%rowtype;
begin
  if old.stock_deducted_at is not null and old.stock_released_at is null then
    for v_item in
      select * from public.order_items where order_id = old.id
    loop
      update public.products
      set stock = stock + v_item.quantity
      where id = v_item.product_id;
    end loop;
  end if;

  return old;
end;
$$;

revoke all on function public.restore_order_stock_on_delete() from public, anon, authenticated;
grant execute on function public.restore_order_stock_on_delete() to service_role;

drop trigger if exists orders_restore_stock_on_delete on public.orders;
create trigger orders_restore_stock_on_delete
before delete on public.orders
for each row execute function public.restore_order_stock_on_delete();

grant delete on public.orders to authenticated;
grant delete on public.order_items to authenticated;

drop policy if exists orders_admin_delete on public.orders;
create policy orders_admin_delete
on public.orders
for delete
to authenticated
using (public.is_admin());

drop policy if exists order_items_admin_delete on public.order_items;
create policy order_items_admin_delete
on public.order_items
for delete
to authenticated
using (public.is_admin());
