-- Null means an opening/manual cost or a legacy row with no reliable source.
-- Use its actual update time as the cutoff. Never rewrite old sale snapshots.
alter table public.product_costs add column delivery_received_at timestamptz;

create or replace function public.touch_product_cost() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- Manual edits do not supply a new delivery timestamp.
  if new.delivery_received_at is not distinct from old.delivery_received_at
     and new.cost_per_unit is distinct from old.cost_per_unit then
    new.delivery_received_at := null;
  end if;
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end;
$$;

create or replace function public.set_delivery_item_cost(p_item_id uuid, p_cost_per_unit numeric)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item public.delivery_items;
  received timestamptz;
begin
  if p_cost_per_unit is null then
    return;
  end if;
  if p_cost_per_unit < 0 then
    raise exception 'Cost cannot be negative' using errcode = '22023';
  end if;
  select * into v_item from public.delivery_items where id = p_item_id;

  insert into public.delivery_item_costs (delivery_item_id, delivery_id, unit_cost)
  values (v_item.id, v_item.delivery_id, round(p_cost_per_unit, 4))
  on conflict (delivery_item_id) do update set unit_cost = excluded.unit_cost, set_by = auth.uid();

  -- Save the invoice line above even if a later cost has already taken effect.
  select created_at into strict received from public.deliveries where id = v_item.delivery_id;
  insert into public.product_costs (product_id, cost_per_unit, delivery_received_at)
  values (v_item.product_id, round(p_cost_per_unit, 4), received)
  on conflict (product_id) do update
    set cost_per_unit = excluded.cost_per_unit,
        delivery_received_at = excluded.delivery_received_at
    where excluded.delivery_received_at >= coalesce(public.product_costs.delivery_received_at, public.product_costs.updated_at);
end;
$$;
