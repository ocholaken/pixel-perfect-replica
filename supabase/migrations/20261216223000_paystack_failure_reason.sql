alter table public.orders
  add column if not exists payment_failure_reason text;

drop policy if exists "Public can create pending orders" on public.orders;

create policy "Public can create pending orders"
  on public.orders
  for insert to anon, authenticated
  with check (
    status = 'pending'
    and payment_status = 'pending'
    and customer_name is not null
    and length(trim(customer_name)) > 0
    and email is not null
    and length(trim(email)) > 0
    and phone is not null
    and total_kes > 0
    and paystack_reference is null
    and channel is null
    and (amount is null or amount = 0)
    and paid_at is null
    and payment_failure_reason is null
  );

create or replace function public.prevent_client_order_payment_update()
returns trigger
language plpgsql
security invoker
set search_path = public, auth
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role'
    and (
      new.status = 'paid'
      or (old.status = 'paid' and new.status is distinct from old.status)
      or new.payment_status is distinct from old.payment_status
      or new.paystack_reference is distinct from old.paystack_reference
      or new.channel is distinct from old.channel
      or new.amount is distinct from old.amount
      or new.paid_at is distinct from old.paid_at
      or new.payment_failure_reason is distinct from old.payment_failure_reason
    )
  then
    raise exception 'Only the payment service can update payment fields';
  end if;

  return new;
end;
$$;
