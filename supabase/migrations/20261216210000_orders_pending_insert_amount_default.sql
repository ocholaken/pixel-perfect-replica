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
  );
