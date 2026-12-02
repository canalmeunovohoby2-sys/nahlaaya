-- Estoque deixa de ser reservado/baixado na criação do pedido.
-- A baixa acontece somente na confirmação do pagamento e é idempotente
-- por meio de stock_deducted_at. Cancelamento/estorno devolve via stock_released_at.

alter table public.orders
  drop constraint if exists orders_stock_release_check;

-- Pedidos antigos já tinham o estoque descontado na criação. Marca-os como
-- deduzidos para que a confirmação de pagamento não desconte duas vezes.
update public.orders
set
  stock_deducted_at = coalesce(stock_deducted_at, stock_reserved_at, paid_at, created_at),
  stock_reserved_at = null
where stock_reserved_at is not null;

update public.orders
set stock_deducted_at = coalesce(stock_deducted_at, paid_at, created_at)
where stock_released_at is not null
  and stock_deducted_at is null;

alter table public.orders
  add constraint orders_stock_release_check
  check (stock_released_at is null or stock_deducted_at is not null) not valid;

alter table public.orders validate constraint orders_stock_release_check;

drop index if exists public.orders_stock_reservation_idx;

create index if not exists orders_pending_expiration_idx
  on public.orders (payment_status, reservation_expires_at)
  where payment_status = 'pending' and reservation_expires_at is not null;

create or replace function public.release_order_stock_on_cancel()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_item public.order_items%rowtype;
begin
  if new.payment_status in ('cancelled', 'failed')
     and new.payment_status is distinct from old.payment_status
     and new.stock_deducted_at is not null
     and new.stock_released_at is null then
    for v_item in
      select * from public.order_items where order_id = new.id
    loop
      update public.products
      set stock = stock + v_item.quantity
      where id = v_item.product_id;
    end loop;

    new.stock_released_at := now();
  end if;

  return new;
end;
$$;

revoke all on function public.release_order_stock_on_cancel() from public, anon, authenticated;
grant execute on function public.release_order_stock_on_cancel() to service_role;

drop trigger if exists orders_release_stock_on_cancel on public.orders;
create trigger orders_release_stock_on_cancel
before update of payment_status on public.orders
for each row execute function public.release_order_stock_on_cancel();

create or replace function public.restore_order_stock(p_order_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order public.orders%rowtype;
  v_item public.order_items%rowtype;
  v_restored boolean := false;
begin
  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'Pedido não encontrado.' using errcode = 'P0002';
  end if;

  if v_order.stock_deducted_at is not null and v_order.stock_released_at is null then
    for v_item in
      select * from public.order_items where order_id = v_order.id
    loop
      update public.products
      set stock = stock + v_item.quantity
      where id = v_item.product_id;
    end loop;

    update public.orders
    set stock_released_at = now()
    where id = v_order.id
    returning * into v_order;

    v_restored := true;
  end if;

  return to_jsonb(v_order) || jsonb_build_object('stockRestored', v_restored);
end;
$$;

revoke all on function public.restore_order_stock(bigint) from public, anon, authenticated;
grant execute on function public.restore_order_stock(bigint) to service_role;

create or replace function public.cancel_order(p_order_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order public.orders%rowtype;
begin
  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'Pedido não encontrado.' using errcode = 'P0002';
  end if;

  if v_order.payment_status = 'cancelled' then
    return to_jsonb(v_order) || jsonb_build_object(
      'stockRestored',
      v_order.stock_released_at is not null
    );
  end if;

  update public.orders
  set
    payment_status = 'cancelled',
    payment_failure_terminal = false,
    cancelled_at = coalesce(cancelled_at, now())
  where id = p_order_id
  returning * into v_order;

  return to_jsonb(v_order) || jsonb_build_object(
    'stockRestored',
    v_order.stock_released_at is not null
  );
end;
$$;

revoke all on function public.cancel_order(bigint) from public, anon, authenticated;
grant execute on function public.cancel_order(bigint) to service_role;

create or replace function public.release_expired_order_reservations()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order public.orders%rowtype;
  v_count integer := 0;
begin
  for v_order in
    select *
    from public.orders
    where payment_status = 'pending'
      and reservation_expires_at is not null
      and reservation_expires_at <= now()
    for update skip locked
  loop
    update public.orders
    set
      payment_status = 'cancelled',
      cancelled_at = coalesce(cancelled_at, now())
    where id = v_order.id;

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

revoke all on function public.release_expired_order_reservations() from public, anon, authenticated;
grant execute on function public.release_expired_order_reservations() to service_role;

create or replace function public.get_expired_order_reservations()
returns jsonb
language sql
security definer
stable
set search_path = public, pg_temp
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', o.id,
        'orderNumber', o.order_number,
        'createdAt', o.created_at,
        'reservationExpiresAt', o.reservation_expires_at,
        'totalCents', o.total_cents,
        'itemCount', (
          select count(*)
          from public.order_items oi
          where oi.order_id = o.id
        )
      )
      order by o.reservation_expires_at
    ),
    '[]'::jsonb
  )
  from public.orders o
  where o.payment_status = 'pending'
    and o.reservation_expires_at is not null
    and o.reservation_expires_at <= now();
$$;

revoke all on function public.get_expired_order_reservations() from public, anon, authenticated;
grant execute on function public.get_expired_order_reservations() to service_role;

create or replace function public.create_order(p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_payment_method text := p_payload->>'paymentMethod';
  v_cpf text := nullif(btrim(p_payload->'buyer'->>'cpf'), '');
  v_item jsonb;
  v_product public.products%rowtype;
  v_customer_id bigint;
  v_address_id bigint;
  v_order_id bigint;
  v_order_number text;
  v_quantity integer;
  v_unit_pix bigint;
  v_unit_debit bigint;
  v_unit_installment bigint;
  v_subtotal_pix bigint := 0;
  v_subtotal_debit bigint := 0;
  v_installment_total bigint := 0;
  v_selected_total bigint;
  v_total_cents bigint;
  v_items jsonb := '[]'::jsonb;
  v_shipping jsonb := p_payload->'shipping';
  v_has_shipping boolean := false;
  v_shipping_provider text;
  v_shipping_service_id text;
  v_shipping_service_name text;
  v_shipping_origin_cep text;
  v_shipping_destination_cep text;
  v_shipping_estimated_days integer;
  v_shipping_total bigint := 0;
  v_shipping_snapshot jsonb;
  v_shipping_volumes jsonb;
begin
  if p_payload is null or jsonb_typeof(p_payload) is distinct from 'object' then
    raise exception 'Payload do pedido inválido.' using errcode = '22023';
  end if;

  if jsonb_typeof(p_payload->'buyer') is distinct from 'object' then
    raise exception 'Dados do comprador inválidos.' using errcode = '22023';
  end if;

  if jsonb_typeof(p_payload->'address') is distinct from 'object' then
    raise exception 'Endereço de entrega inválido.' using errcode = '22023';
  end if;

  if not (p_payload ? 'items') then
    raise exception 'A sacola está vazia.' using errcode = '22023';
  end if;

  if jsonb_typeof(p_payload->'items') is distinct from 'array' then
    raise exception 'Itens do pedido inválidos.' using errcode = '22023';
  end if;

  if jsonb_array_length(p_payload->'items') = 0 then
    raise exception 'A sacola está vazia.' using errcode = '22023';
  end if;

  if v_payment_method is null
     or v_payment_method not in ('pix', 'debit', 'credit') then
    raise exception 'Forma de pagamento inválida.' using errcode = '22023';
  end if;

  if nullif(btrim(p_payload->'buyer'->>'fullName'), '') is null
     or nullif(btrim(p_payload->'buyer'->>'email'), '') is null
     or nullif(btrim(p_payload->'buyer'->>'phone'), '') is null then
    raise exception 'Dados do comprador inválidos.' using errcode = '22023';
  end if;

  if nullif(btrim(p_payload->'address'->>'cep'), '') is null
     or nullif(btrim(p_payload->'address'->>'street'), '') is null
     or nullif(btrim(p_payload->'address'->>'number'), '') is null
     or nullif(btrim(p_payload->'address'->>'neighborhood'), '') is null
     or nullif(btrim(p_payload->'address'->>'city'), '') is null
     or nullif(btrim(p_payload->'address'->>'state'), '') is null then
    raise exception 'Endereço de entrega inválido.' using errcode = '22023';
  end if;

  if v_shipping is not null then
    if jsonb_typeof(v_shipping) is distinct from 'object' then
      raise exception 'Cotação de frete inválida.' using errcode = '22023';
    end if;

    v_has_shipping := true;
    v_shipping_provider := nullif(btrim(v_shipping->>'provider'), '');
    v_shipping_service_id := nullif(btrim(v_shipping->>'serviceId'), '');
    v_shipping_service_name := nullif(btrim(v_shipping->>'serviceName'), '');
    v_shipping_origin_cep := nullif(btrim(v_shipping->>'originCep'), '');
    v_shipping_destination_cep := nullif(btrim(v_shipping->>'destinationCep'), '');
    v_shipping_snapshot := v_shipping->'snapshot';
    v_shipping_volumes := v_shipping->'volumes';

    if v_shipping_provider is null
       or v_shipping_provider <> 'melhor_envio'
       or v_shipping_service_id is null
       or v_shipping_service_name is null
       or v_shipping_origin_cep is null
       or v_shipping_origin_cep !~ '^[0-9]{8}$'
       or v_shipping_destination_cep is null
       or v_shipping_destination_cep !~ '^[0-9]{8}$' then
      raise exception 'Cotação de frete inválida.' using errcode = '22023';
    end if;

    if (v_shipping->>'priceCents') is null
       or (v_shipping->>'priceCents') !~ '^[0-9]+$' then
      raise exception 'Valor de frete inválido.' using errcode = '22023';
    end if;

    v_shipping_total := (v_shipping->>'priceCents')::bigint;

    if (v_shipping->>'estimatedDays') is null
       or (v_shipping->>'estimatedDays') !~ '^[0-9]+$' then
      raise exception 'Prazo de frete inválido.' using errcode = '22023';
    end if;

    v_shipping_estimated_days := (v_shipping->>'estimatedDays')::integer;

    if jsonb_typeof(v_shipping_volumes) is distinct from 'array'
       or jsonb_array_length(v_shipping_volumes) = 0 then
      raise exception 'Volumes de frete inválidos.' using errcode = '22023';
    end if;

    if jsonb_typeof(v_shipping_snapshot) is distinct from 'object' then
      raise exception 'Snapshot de frete inválido.' using errcode = '22023';
    end if;
  end if;

  select id into v_customer_id
  from public.customers
  where email = lower(btrim(p_payload->'buyer'->>'email'));

  if v_customer_id is null and v_cpf is not null then
    select id into v_customer_id
    from public.customers
    where cpf = v_cpf;
  end if;

  if v_customer_id is null then
    insert into public.customers (full_name, cpf, email, phone)
    values (
      btrim(p_payload->'buyer'->>'fullName'),
      v_cpf,
      lower(btrim(p_payload->'buyer'->>'email')),
      btrim(p_payload->'buyer'->>'phone')
    )
    returning id into v_customer_id;
  else
    update public.customers
    set
      full_name = btrim(p_payload->'buyer'->>'fullName'),
      email = lower(btrim(p_payload->'buyer'->>'email')),
      phone = btrim(p_payload->'buyer'->>'phone')
    where id = v_customer_id;
  end if;

  insert into public.addresses (
    customer_id, cep, street, number, complement, neighborhood, city, state
  ) values (
    v_customer_id,
    btrim(p_payload->'address'->>'cep'),
    btrim(p_payload->'address'->>'street'),
    btrim(p_payload->'address'->>'number'),
    coalesce(btrim(p_payload->'address'->>'complement'), ''),
    btrim(p_payload->'address'->>'neighborhood'),
    btrim(p_payload->'address'->>'city'),
    btrim(p_payload->'address'->>'state')
  )
  returning id into v_address_id;

  for v_item in select * from jsonb_array_elements(p_payload->'items')
  loop
    if jsonb_typeof(v_item) is distinct from 'object' then
      raise exception 'Item do pedido inválido.' using errcode = '22023';
    end if;

    if nullif(btrim(v_item->>'productId'), '') is null then
      raise exception 'Produto do item não informado.' using errcode = '22023';
    end if;

    if (v_item->>'quantity') is null
       or (v_item->>'quantity') !~ '^[0-9]+$' then
      raise exception 'Quantidade inválida.' using errcode = '22023';
    end if;

    v_quantity := (v_item->>'quantity')::integer;

    if v_quantity <= 0 then
      raise exception 'Quantidade inválida.' using errcode = '22023';
    end if;

    select * into v_product
    from public.products
    where id = btrim(v_item->>'productId') and active = true;

    if not found then
      raise exception 'Produto indisponível.' using errcode = 'P0002';
    end if;

    if v_product.stock < v_quantity then
      raise exception 'Estoque insuficiente para %.', v_product.name using errcode = 'P0001';
    end if;

    v_unit_pix := round(v_product.installment_total_cents * 0.9)::bigint;
    v_unit_debit := v_product.debit_price_cents;
    v_unit_installment := v_product.installment_total_cents;

    v_subtotal_pix := v_subtotal_pix + (v_unit_pix * v_quantity);
    v_subtotal_debit := v_subtotal_debit + (v_unit_debit * v_quantity);
    v_installment_total := v_installment_total + (v_unit_installment * v_quantity);

    v_items := v_items || jsonb_build_object(
      'productId', v_product.id,
      'name', v_product.name,
      'brand', v_product.brand,
      'quantity', v_quantity,
      'unitPix', v_unit_pix,
      'unitDebit', v_unit_debit,
      'unitInstallment', v_unit_installment,
      'linePix', v_unit_pix * v_quantity,
      'lineDebit', v_unit_debit * v_quantity,
      'lineInstallment', v_unit_installment * v_quantity
    );
  end loop;

  v_selected_total := case v_payment_method
    when 'debit' then v_subtotal_debit
    when 'credit' then v_installment_total
    else v_subtotal_pix
  end;

  v_total_cents := v_selected_total + v_shipping_total;

  insert into public.orders (
    order_number, customer_id, address_id, payment_method,
    subtotal_pix_cents, subtotal_debit_cents, installment_total_cents,
    selected_total_cents, shipping_total_cents, total_cents,
    shipping_provider, shipping_service_id, shipping_service_name,
    shipping_origin_cep, shipping_destination_cep, shipping_estimated_days,
    shipping_quote_snapshot, shipping_volumes
  ) values (
    'PENDING-' || gen_random_uuid()::text,
    v_customer_id,
    v_address_id,
    v_payment_method,
    v_subtotal_pix,
    v_subtotal_debit,
    v_installment_total,
    v_selected_total,
    case when v_has_shipping then v_shipping_total else null end,
    v_total_cents,
    v_shipping_provider,
    v_shipping_service_id,
    v_shipping_service_name,
    v_shipping_origin_cep,
    v_shipping_destination_cep,
    v_shipping_estimated_days,
    v_shipping_snapshot,
    v_shipping_volumes
  )
  returning id into v_order_id;

  v_order_number := 'NA-' || to_char(now(), 'YYYYMMDD') || '-' || lpad(v_order_id::text, 6, '0');

  update public.orders
  set order_number = v_order_number
  where id = v_order_id;

  for v_item in select * from jsonb_array_elements(v_items)
  loop
    insert into public.order_items (
      order_id, product_id, product_name, brand, quantity,
      unit_pix_cents, unit_debit_cents, unit_installment_cents,
      line_pix_cents, line_debit_cents, line_installment_cents
    ) values (
      v_order_id,
      v_item->>'productId',
      v_item->>'name',
      v_item->>'brand',
      (v_item->>'quantity')::integer,
      (v_item->>'unitPix')::bigint,
      (v_item->>'unitDebit')::bigint,
      (v_item->>'unitInstallment')::bigint,
      (v_item->>'linePix')::bigint,
      (v_item->>'lineDebit')::bigint,
      (v_item->>'lineInstallment')::bigint
    );
  end loop;

  -- Não há baixa nem reserva de estoque aqui. O estoque é validado acima
  -- e só é descontado na confirmação do pagamento.
  update public.orders
  set reservation_expires_at = now() + interval '30 minutes'
  where id = v_order_id;

  return jsonb_build_object(
    'id', v_order_id,
    'orderNumber', v_order_number,
    'paymentMethod', v_payment_method,
    'paymentStatus', 'pending',
    'deliveryStatus', 'pending',
    'subtotalPixCents', v_subtotal_pix,
    'subtotalDebitCents', v_subtotal_debit,
    'installmentTotalCents', v_installment_total,
    'selectedTotalCents', v_selected_total,
    'shippingTotalCents', case when v_has_shipping then v_shipping_total else null end,
    'totalCents', v_total_cents,
    'shipping', case
      when v_has_shipping then jsonb_build_object(
        'provider', v_shipping_provider,
        'serviceId', v_shipping_service_id,
        'serviceName', v_shipping_service_name,
        'originCep', v_shipping_origin_cep,
        'destinationCep', v_shipping_destination_cep,
        'priceCents', v_shipping_total,
        'estimatedDays', v_shipping_estimated_days
      )
      else null
    end,
    'createdAt', now()
  );
end;
$$;

revoke all on function public.create_order(jsonb) from public;
revoke all on function public.create_order(jsonb) from anon, authenticated;
grant execute on function public.create_order(jsonb) to service_role;

create or replace function public.confirm_order_payment(
  p_order_id bigint,
  p_provider text default null,
  p_reference text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order public.orders%rowtype;
  v_event public.order_payment_events%rowtype;
  v_provider text;
  v_reference text;
  v_item public.order_items%rowtype;
  v_updated integer;
begin
  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'Pedido não encontrado.' using errcode = 'P0002';
  end if;

  if v_order.payment_status = 'paid' then
    return to_jsonb(v_order);
  end if;

  if v_order.payment_status in ('cancelled', 'failed') then
    raise exception 'Pedido cancelado ou com pagamento falho não pode ser pago.'
      using errcode = 'P0001';
  end if;

  if v_order.stock_released_at is not null then
    raise exception 'O estoque deste pedido já foi devolvido.' using errcode = 'P0001';
  end if;

  if v_order.reservation_expires_at is not null
     and v_order.reservation_expires_at <= now() then
    update public.orders
    set
      payment_status = 'cancelled',
      cancelled_at = coalesce(cancelled_at, now())
    where id = p_order_id
    returning * into v_order;

    return to_jsonb(v_order) || jsonb_build_object('reservationExpired', true);
  end if;

  v_provider := coalesce(nullif(btrim(p_provider), ''), 'manual');
  v_reference := nullif(btrim(p_reference), '');

  if v_reference is null then
    raise exception 'Referência de pagamento obrigatória.' using errcode = '22023';
  end if;

  select * into v_event
  from public.order_payment_events
  where provider_event_id = v_reference
  for update;

  if found then
    if v_event.order_id <> p_order_id then
      raise exception 'Referência de pagamento já vinculada a outro pedido.'
        using errcode = 'P0001';
    end if;
  else
    begin
      insert into public.order_payment_events (
        order_id, provider, provider_event_id, status, amount_cents
      ) values (
        p_order_id,
        v_provider,
        v_reference,
        'paid',
        v_order.total_cents
      );
    exception when unique_violation then
      raise exception 'Referência de pagamento já utilizada.'
        using errcode = 'P0001';
    end;
  end if;

  -- Idempotência: pedidos antigos já marcados com stock_deducted_at não
  -- podem sofrer uma segunda baixa.
  if v_order.stock_deducted_at is null then
    for v_item in
      select * from public.order_items where order_id = p_order_id order by id
    loop
      update public.products
      set stock = stock - v_item.quantity
      where id = v_item.product_id
        and active = true
        and stock >= v_item.quantity;

      get diagnostics v_updated = row_count;

      if v_updated = 0 then
        raise exception 'Estoque insuficiente para %.', v_item.product_name
          using errcode = 'P0001';
      end if;
    end loop;
  end if;

  update public.orders
  set
    payment_status = 'paid',
    paid_at = coalesce(paid_at, now()),
    payment_provider = coalesce(payment_provider, v_provider),
    payment_reference = coalesce(payment_reference, v_reference),
    stock_deducted_at = coalesce(stock_deducted_at, now()),
    stock_reserved_at = null
  where id = p_order_id
  returning * into v_order;

  return to_jsonb(v_order);
end;
$$;

revoke all on function public.confirm_order_payment(bigint, text, text) from public;
revoke all on function public.confirm_order_payment(bigint, text, text) from anon, authenticated;
grant execute on function public.confirm_order_payment(bigint, text, text) to service_role;
