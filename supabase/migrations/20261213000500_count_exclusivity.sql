create index count_product_lookup on public.stock_count_items(product_id, count_id);

create or replace function public.start_stock_count(p_type text, p_product_ids uuid[] default null, p_note text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not public.is_owner() then
    raise exception 'Only the owner can start a stock count' using errcode = '42501';
  end if;
  if p_type is null or p_type not in ('spot', 'full') then
    raise exception 'Choose a spot count or a full count' using errcode = '22023';
  end if;
  if p_type = 'spot' and coalesce(cardinality(p_product_ids), 0) = 0 then
    raise exception 'Choose the products to count' using errcode = '22023';
  end if;

  -- Serialise count creation only. Normal sales and disjoint counts can continue.
  perform pg_advisory_xact_lock(871213, 1);

  insert into public.stock_counts (type, note) values (p_type, nullif(btrim(p_note), ''))
  returning id into v_id;

  insert into public.stock_count_items (count_id, product_id, expected_units, unit_cost)
  select v_id, p.id, p.stock_units, c.cost_per_unit
    from public.products p
    left join public.product_costs c on c.product_id = p.id
   where p.is_active
     and (p_type = 'full' or p.id = any (p_product_ids));

  if not exists (select 1 from public.stock_count_items where count_id = v_id) then
    raise exception 'No products to count' using errcode = '22023';
  end if;

  if exists (
    select 1 from public.stock_count_items mine
    join public.stock_count_items other on other.product_id = mine.product_id and other.count_id <> mine.count_id
    join public.stock_counts open_sheet on open_sheet.id = other.count_id and open_sheet.status = 'open'
    where mine.count_id = v_id
  ) then
    raise exception 'This product is already in another open count. Finish the other count first.' using errcode = '22023';
  end if;

  insert into public.audit_logs (action, entity, entity_id, details)
  values ('stock_count_started', 'stock_counts', v_id,
          jsonb_build_object('type', p_type, 'items', (select count(*) from public.stock_count_items where count_id = v_id)));
  return v_id;
end;
$$;

create or replace function public.submit_count_item(p_count_id uuid, p_product_id uuid, p_counted_units integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count public.stock_counts;
begin
  if not public.is_staff() then
    raise exception 'Only approved staff can count' using errcode = '42501';
  end if;
  if p_counted_units is null or p_counted_units < 0 then
    raise exception 'Enter how many you counted (0 or more)' using errcode = '22023';
  end if;
  select * into v_count from public.stock_counts where id = p_count_id for share;
  if not found or v_count.status <> 'open' then
    raise exception 'This stock count is closed' using errcode = '22023';
  end if;

  update public.stock_count_items i
     set counted_units  = p_counted_units,
         counted_by     = auth.uid(),
         counted_at     = now(),
         expected_units = p.stock_units,
         unit_cost      = (select c.cost_per_unit from public.product_costs c where c.product_id = p.id)
    from public.products p
   where i.count_id = p_count_id
     and i.product_id = p_product_id
     and p.id = i.product_id;
  if not found then
    raise exception 'This product is not part of the count' using errcode = '22023';
  end if;
end;
$$;

create or replace function public.complete_stock_count(p_count_id uuid, p_apply boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count   public.stock_counts;
  v_item    public.stock_count_items;
  v_changes integer := 0;
begin
  if not public.is_owner() then
    raise exception 'Only the owner can finish a stock count' using errcode = '42501';
  end if;
  select * into v_count from public.stock_counts where id = p_count_id for update;
  if not found then
    raise exception 'Stock count not found' using errcode = 'P0002';
  end if;
  if v_count.status <> 'open' then
    raise exception 'This stock count is already finished' using errcode = '22023';
  end if;

  if p_apply then
    -- Pre-existing overlapping sheets must be reviewed, not both applied.
    if exists (
      select 1 from public.stock_count_items mine
      join public.stock_count_items other on other.product_id = mine.product_id and other.count_id <> mine.count_id
      join public.stock_counts open_sheet on open_sheet.id = other.count_id and open_sheet.status = 'open'
      where mine.count_id = p_count_id
    ) then
      raise exception 'This product is already in another open count. Finish the other count first.' using errcode = '22023';
    end if;
    for v_item in
      select * from public.stock_count_items
       where count_id = p_count_id and counted_units is not null and difference_units <> 0
    loop
      perform public.apply_stock_adjustment(
        v_item.product_id, v_item.difference_units, 'count_correction',
        'Stock count ' || to_char(v_count.created_at at time zone 'Africa/Accra', 'DD Mon YYYY'));
      v_changes := v_changes + 1;
    end loop;
  end if;

  update public.stock_counts
     set status = 'completed', completed_at = now(), corrections_applied = coalesce(p_apply, false)
   where id = p_count_id;

  insert into public.audit_logs (action, entity, entity_id, details)
  values ('stock_count_completed', 'stock_counts', p_count_id,
          jsonb_build_object('applied', coalesce(p_apply, false), 'corrections', v_changes,
                             'missing_value', (select coalesce(sum(difference_cost), 0) from public.stock_count_items
                                                where count_id = p_count_id and difference_units < 0)));

  return jsonb_build_object('corrections', v_changes);
end;
$$;
