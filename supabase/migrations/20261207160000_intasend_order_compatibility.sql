alter table public.orders
  add column if not exists reference text,
  add column if not exists phone text,
  add column if not exists fulfilment text not null default 'Delivery',
  add column if not exists delivery_location text not null default '',
  add column if not exists order_date date,
  add column if not exists pickup_time time,
  add column if not exists instructions text not null default '',
  add column if not exists items jsonb not null default '[]'::jsonb,
  add column if not exists subtotal numeric(12,2) not null default 0,
  add column if not exists payment_method text not null default 'mpesa',
  add column if not exists payment_status text not null default 'pending';

create unique index if not exists orders_reference_key
  on public.orders (reference) where reference is not null;

drop policy if exists "Allow all orders" on public.orders;
drop policy if exists "Customers create own orders" on public.orders;
drop policy if exists "Customers can create unpaid orders" on public.orders;
drop policy if exists "Customers and admins can read orders" on public.orders;
drop policy if exists "Admins can update orders" on public.orders;

create policy "Customers can create unpaid orders" on public.orders
  for insert to anon, authenticated
  with check (
    payment_status = 'pending'
    and status = 'pending'
    and payment_invoice_id is null
    and subtotal > 0
  );
create policy "Customers and admins can read orders" on public.orders
  for select to authenticated
  using (
    user_email = (auth.jwt() ->> 'email')
    or exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );
create policy "Admins can update orders" on public.orders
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
