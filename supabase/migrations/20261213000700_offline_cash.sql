-- Reuse checkout and roll the whole transaction back if the offline quote differs.
create function public.sync_cash_sale(p_staff uuid, p_ref uuid, p_day date,
  p_lines jsonb, p_mode text, p_cash numeric)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  receipt jsonb;
  existing uuid;
begin
  if auth.uid() is distinct from p_staff or not public.is_staff() or p_ref is null then
    raise exception 'Sign in as the original cashier';
  end if;
  perform pg_advisory_xact_lock(871215, hashtext(p_ref::text));
  select id into existing from public.sales where client_ref=p_ref and attendant_id=p_staff;
  if existing is not null then
    receipt := public.sale_receipt(existing);
  else
    if p_day is distinct from (now() at time zone 'Africa/Accra')::date then
      raise exception 'Offline sale is from another day';
    end if;
    if public.my_day_closed() then raise exception 'Your day is closed'; end if;
    receipt := public.complete_sale(p_lines,p_mode,null,
      jsonb_build_object('cash',p_cash,'momo',0,'credit',0),0,p_ref,'Offline cash sale');
  end if;
  if (receipt->>'paid_cash')::numeric is distinct from p_cash
    or receipt->>'price_mode' is distinct from p_mode
    or jsonb_array_length(p_lines) <> jsonb_array_length(receipt->'items')
    or exists (
      select product_id,pack_id,qty,units,unit_price from jsonb_to_recordset(p_lines)
        as x(product_id uuid,pack_id uuid,qty int,units int,unit_price numeric)
      except all
      select product_id,pack_id,qty,units,unit_price from public.sale_items
        where sale_id=(receipt->>'sale_id')::uuid
    ) then
    raise exception 'Offline price, payment or pack changed';
  end if;
  return receipt;
end $$;
revoke all on function public.sync_cash_sale(uuid,uuid,date,jsonb,text,numeric) from public,anon;
grant execute on function public.sync_cash_sale(uuid,uuid,date,jsonb,text,numeric) to authenticated;
