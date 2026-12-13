-- Existing refunds have no reliable payout source. Leave historical handovers unchanged.
alter table public.sales
  add column refund_source text check (refund_source in ('original','external')),
  add column refund_cash numeric(12,2) not null default 0,
  add column refund_momo numeric(12,2) not null default 0;

-- Serialise refunds with the sale's original handover. Never change a closed day.
create function public.allocate_refund() returns trigger
language plpgsql set search_path = '' as $$
declare
  d date := (new.created_at at time zone 'Africa/Accra')::date;
begin
  perform pg_advisory_xact_lock(hashtext(new.attendant_id::text), d - date '2000-01-01');
  if d <> public.accra_today() or exists (
    select 1 from public.cash_ups where attendant_id = new.attendant_id and business_date = d
  ) then
    if new.refund_source = 'original' and new.money_returned > 0 then
      raise exception 'Choose owner funds for a previous or closed day.';
    end if;
    new.refund_source := 'external';
  end if;
  -- Older clients use the original tender on open days. Any already repaid
  -- credit is returned separately by the owner, never from an unrelated till.
  new.refund_source := coalesce(new.refund_source, 'original');
  if new.refund_source = 'original' then
    new.refund_cash := new.paid_cash - new.change_given;
    new.refund_momo := new.paid_momo;
  end if;
  if new.refund_cash + new.refund_momo > new.money_returned then
    raise exception 'Refund exceeds the money due';
  end if;
  return new;
end;
$$;
revoke execute on function public.allocate_refund() from public, anon, authenticated;
create trigger allocate_refund before update of status on public.sales
for each row when (old.status = 'completed' and new.status = 'refunded')
execute function public.allocate_refund();

-- Route both owner refunds and staff requests through the same allocation.
-- The source and existing reversal/approval are saved in one transaction.
create function public.settle_refund(p_id uuid, p_request boolean, p_source text, p_reason text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  sale_id uuid := p_id;
  result jsonb;
  refunded public.sales;
begin
  if not public.is_owner() then raise exception 'Only the owner can refund sales'; end if;
  if p_source is null or p_source not in ('original','external') then
    raise exception 'Choose where the refund will come from.';
  end if;
  if p_request then
    select (payload->>'sale_id')::uuid into sale_id from public.approval_requests
      where id = p_id and type = 'refund' and status = 'pending' for update;
    if not found then raise exception 'This request was already decided or is not a refund.'; end if;
  end if;
  update public.sales set refund_source = p_source where id = sale_id and status = 'completed';
  if not found then raise exception 'Only completed sales can be refunded.'; end if;
  if p_request then
    result := public.decide_approval(p_id,true,p_reason);
  else
    result := public.refund_sale(p_id,p_reason);
  end if;
  select * into refunded from public.sales where id = sale_id;
  return result || jsonb_build_object('refund_cash',refunded.refund_cash,
    'refund_momo',refunded.refund_momo,
    'refund_external',refunded.money_returned-refunded.refund_cash-refunded.refund_momo);
end;
$$;
revoke all on function public.settle_refund(uuid,boolean,text,text) from public, anon;
grant execute on function public.settle_refund(uuid,boolean,text,text) to authenticated;

create or replace function public.day_totals(p_attendant uuid, p_date date)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with s as (
    select * from public.sales
     where attendant_id = p_attendant
       and (created_at at time zone 'Africa/Accra')::date = p_date
  ),
  r as (
    select * from public.credit_payments
     where received_by = p_attendant
       and status = 'completed'
       and (created_at at time zone 'Africa/Accra')::date = p_date
  ),
  t as (
    select
      count(*) filter (where s.status in ('completed', 'refunded'))                          as sales_count,
      coalesce(sum(s.total) filter (where s.status in ('completed', 'refunded')), 0)          as sales_total,
      coalesce(sum(s.paid_cash - s.change_given) filter (where s.status in ('completed', 'refunded')), 0) as cash_sales,
      coalesce(sum(s.paid_momo) filter (where s.status in ('completed', 'refunded')), 0)      as momo_sales,
      coalesce(sum(s.credit_amount) filter (where s.status in ('completed', 'refunded')), 0)  as credit_given,
      coalesce(sum(s.discount) filter (where s.status in ('completed', 'refunded')), 0)       as discounts,
      count(*) filter (where s.status = 'held_for_approval')                                 as held_count,
      count(*) filter (where s.status = 'void')                                              as void_count,
      coalesce(sum(refund_cash),0) as refund_cash,
      coalesce(sum(refund_momo),0) as refund_momo
    from s
  ),
  rp as (
    select coalesce(sum(amount) filter (where method = 'cash'), 0) as repaid_cash,
           coalesce(sum(amount) filter (where method = 'momo'), 0) as repaid_momo,
           count(*) as repayments_count
      from r
  )
  select jsonb_build_object(
    'business_date',    p_date,
    'sales_count',      t.sales_count,
    'sales_total',      t.sales_total,
    'cash_sales',       t.cash_sales,
    'momo_sales',       t.momo_sales,
    'credit_given',     t.credit_given,
    'discounts',        t.discounts,
    'held_count',       t.held_count,
    'void_count',       t.void_count,
    'repaid_cash',      rp.repaid_cash,
    'repaid_momo',      rp.repaid_momo,
    'repayments_count', rp.repayments_count,
    'refund_cash',      t.refund_cash,
    'refund_momo',      t.refund_momo,
    'expected_cash',    t.cash_sales + rp.repaid_cash - t.refund_cash,
    'expected_momo',    t.momo_sales + rp.repaid_momo - t.refund_momo)
  from t, rp
$$;
