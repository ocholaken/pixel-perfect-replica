alter table public.orders
  add column if not exists customer_name text,
  add column if not exists email text,
  add column if not exists total_kes numeric(12, 2),
  add column if not exists paystack_reference text,
  add column if not exists channel text,
  add column if not exists amount bigint,
  add column if not exists paid_at timestamptz;

update public.orders
set customer_name = coalesce(customer_name, user_name, 'Sweet Serenity Customer'),
    email = coalesce(email, user_email),
    total_kes = coalesce(total_kes, total_price, subtotal)
where customer_name is null or total_kes is null;

create unique index if not exists orders_paystack_reference_key
  on public.orders (paystack_reference)
  where paystack_reference is not null;

alter table public.orders enable row level security;

do $$
declare
  existing_policy record;
begin
  for existing_policy in
    select policyname
    from pg_policies
    where schemaname = 'public' and tablename = 'orders'
  loop
    execute format('drop policy %I on public.orders', existing_policy.policyname);
  end loop;
end
$$;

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
    and amount is null
    and paid_at is null
  );

create policy "Customers and admins can read orders"
  on public.orders
  for select to authenticated
  using (
    email = (auth.jwt() ->> 'email')
    or exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

create policy "Admins can update orders"
  on public.orders
  for update to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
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
    )
  then
    raise exception 'Only the payment service can update payment fields';
  end if;

  return new;
end;
$$;

drop trigger if exists prevent_client_order_payment_update on public.orders;
create trigger prevent_client_order_payment_update
  before update on public.orders
  for each row execute function public.prevent_client_order_payment_update();
