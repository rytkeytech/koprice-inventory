-- Serialise money coming in and the handover for one staff member and Accra date.
-- These triggers run inside the existing security-definer sale/payment/cash-up RPCs.
create function public.guard_cash_up_day() returns trigger
language plpgsql
set search_path = ''
as $$
declare
  staff_id uuid;
  day_date date;
  totals jsonb;
begin
  if tg_table_name = 'cash_ups' then
    staff_id := new.attendant_id;
    day_date := new.business_date;
  else
    if tg_table_name = 'sales' then
      staff_id := new.attendant_id;
    else
      staff_id := new.received_by;
    end if;
    day_date := (new.created_at at time zone 'Africa/Accra')::date;
  end if;

  perform pg_advisory_xact_lock(hashtext(staff_id::text), day_date - date '2000-01-01');
  if tg_table_name = 'cash_ups' then
    -- A sale may have committed after submit_cash_up calculated the handover.
    -- Re-read after acquiring the lock instead of storing stale totals.
    totals := public.day_totals(staff_id, day_date);
    if new.expected_cash is distinct from (totals->>'expected_cash')::numeric
       or new.expected_momo is distinct from (totals->>'expected_momo')::numeric
       or new.credit_given is distinct from (totals->>'credit_given')::numeric then
      raise exception 'Day totals changed. Reload My day and check the amounts before closing.' using errcode = '22023';
    end if;
  elsif exists (
    select 1 from public.cash_ups
    where attendant_id = staff_id and business_date = day_date
  ) then
    if tg_op = 'UPDATE' and new.status = 'void' then
      raise exception 'This sale is from a closed day and cannot be cancelled. Use a refund if money was returned.' using errcode = '22023';
    elsif tg_op = 'UPDATE' then
      raise exception 'This sale is from a closed day. Reject it and record a new sale on an open day.' using errcode = '22023';
    end if;
    raise exception 'Your day is closed. You cannot record another sale or repayment today.' using errcode = '22023';
  end if;
  return new;
end;
$$;

revoke execute on function public.guard_cash_up_day() from public, anon, authenticated;

create trigger guard_cash_up_totals before insert on public.cash_ups
for each row execute function public.guard_cash_up_day();
create trigger guard_sale_day before insert on public.sales
for each row execute function public.guard_cash_up_day();
-- Refunds remain in day_totals. Voids remove the original sale from the day.
create trigger guard_sale_status_day before update of status on public.sales
for each row when ((old.status = 'held_for_approval' and new.status = 'completed')
  or (old.status = 'completed' and new.status = 'void'))
execute function public.guard_cash_up_day();
create trigger guard_repayment_day before insert on public.credit_payments
for each row execute function public.guard_cash_up_day();

-- A fast, user-scoped check for forms. The triggers still enforce stale tabs.
create function public.my_day_closed() returns boolean
language sql stable security invoker set search_path = ''
as $$
  select exists (
    select 1 from public.cash_ups
    where attendant_id = auth.uid() and business_date = public.accra_today()
  )
$$;
revoke all on function public.my_day_closed() from public, anon;
grant execute on function public.my_day_closed() to authenticated;
