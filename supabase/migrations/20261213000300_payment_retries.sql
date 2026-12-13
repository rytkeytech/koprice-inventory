-- One incoming MoMo transfer may fund only one sale OR repayment.
-- Keep original references for receipts. Ignore whitespace and case on lookup.
create function public.momo_key(text) returns text
language sql immutable strict set search_path = '' as $$
  select upper(regexp_replace($1, '[[:space:]]+', '', 'g'))
$$;

create index sales_momo_lookup on public.sales(public.momo_key(momo_txn_id))
  where paid_momo > 0 and status <> 'void';
create index payments_momo_lookup on public.credit_payments(public.momo_key(momo_txn_id))
  where method = 'momo' and status = 'completed';

create function public.guard_momo_reference() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  k text := public.momo_key(new.momo_txn_id);
begin
  if nullif(k, '') is null then
    raise exception 'Enter the MoMo transaction ID';
  end if;
  -- The same lock covers both tables, even for different customers/tills.
  perform pg_advisory_xact_lock(871211, hashtext(k));
  if exists (select 1 from public.sales where paid_momo > 0 and status <> 'void'
             and public.momo_key(momo_txn_id) = k)
    or exists (select 1 from public.credit_payments where method = 'momo' and status = 'completed'
               and public.momo_key(momo_txn_id) = k) then
    raise exception 'This MoMo transaction ID has already been used. Check the original payment.';
  end if;
  return new;
end;
$$;
revoke execute on function public.guard_momo_reference() from public, anon, authenticated;
create trigger sale_momo_reference before insert on public.sales for each row
  when (new.paid_momo > 0) execute function public.guard_momo_reference();
create trigger repayment_momo_reference before insert on public.credit_payments for each row
  when (new.method = 'momo') execute function public.guard_momo_reference();

-- A separate receipt key handles retries of the same payment, including cash.
create table public.repayment_requests (
  client_ref uuid primary key,
  payment_id uuid not null unique references public.credit_payments(id)
);
alter table public.repayment_requests enable row level security;
revoke all on public.repayment_requests from public, anon, authenticated;

create function public.record_credit_payment_once(
  p_client_ref uuid, p_customer_id uuid, p_amount numeric, p_method text,
  p_momo_txn_id text default null, p_note text default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  saved public.credit_payments;
  result jsonb;
begin
  if not public.is_staff() or p_client_ref is null then
    raise exception 'A staff session and a payment reference are required';
  end if;
  perform pg_advisory_xact_lock(871212, hashtext(p_client_ref::text));
  select cp.* into saved from public.repayment_requests r
    join public.credit_payments cp on cp.id = r.payment_id where r.client_ref = p_client_ref;
  if found then
    if saved.received_by is distinct from auth.uid()
       or saved.customer_id is distinct from p_customer_id
       or saved.amount is distinct from round(p_amount,2)
       or saved.method is distinct from p_method
       or public.momo_key(saved.momo_txn_id) is distinct from public.momo_key(nullif(btrim(p_momo_txn_id),''))
       or saved.note is distinct from nullif(btrim(p_note),'') then
      raise exception 'Payment already recorded with different details. Check the customer balance.';
    end if;
    select jsonb_build_object('payment_id', saved.id, 'customer_name', name,
      'amount', saved.amount, 'balance', balance) into result from public.customers where id = p_customer_id;
    return result;
  end if;
  result := public.record_credit_payment(p_customer_id, p_amount, p_method, p_momo_txn_id, p_note);
  insert into public.repayment_requests values (p_client_ref, (result->>'payment_id')::uuid);
  return result;
end;
$$;
revoke all on function public.record_credit_payment_once(uuid,uuid,numeric,text,text,text) from public, anon;
grant execute on function public.record_credit_payment_once(uuid,uuid,numeric,text,text,text) to authenticated;
