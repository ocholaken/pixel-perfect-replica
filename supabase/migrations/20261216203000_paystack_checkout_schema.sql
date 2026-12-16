alter table public.orders
  add column if not exists customer_name text,
  add column if not exists phone text,
  add column if not exists items jsonb not null default '[]'::jsonb,
  add column if not exists total_kes numeric(12, 2),
  add column if not exists status text not null default 'pending',
  add column if not exists payment_status text not null default 'pending',
  add column if not exists paystack_reference text,
  add column if not exists created_at timestamptz not null default now();

update public.orders
set customer_name = coalesce(customer_name, user_name, 'Sweet Serenity Customer'),
    total_kes = coalesce(total_kes, total_price, subtotal)
where customer_name is null or total_kes is null;

create unique index if not exists orders_paystack_reference_key
  on public.orders (paystack_reference)
  where paystack_reference is not null;

notify pgrst, 'reload schema';
