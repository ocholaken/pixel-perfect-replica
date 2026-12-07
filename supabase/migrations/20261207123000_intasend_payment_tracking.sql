alter table public.orders
  add column if not exists user_id uuid references auth.users(id),
  add column if not exists user_name text,
  add column if not exists user_email text,
  add column if not exists cake_name text,
  add column if not exists total_price numeric(12,2),
  add column if not exists payment_invoice_id text,
  add column if not exists payment_api_ref text;

create unique index if not exists orders_payment_invoice_id_key
  on public.orders (payment_invoice_id) where payment_invoice_id is not null;
create unique index if not exists orders_payment_api_ref_key
  on public.orders (payment_api_ref) where payment_api_ref is not null;

drop policy if exists "Allow all orders" on public.orders;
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
