create extension if not exists pgcrypto;

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  category text not null,
  price numeric(12,2) not null check (price >= 0),
  image text not null default '',
  description text not null default '',
  flavours jsonb not null default '[]'::jsonb,
  sizes jsonb not null default '[]'::jsonb,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.products add column if not exists image_url text;

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null,
  email text,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  user_id uuid references auth.users(id),
  customer_id uuid references public.customers(id),
  customer_name text,
  email text,
  user_name text,
  user_email text,
  phone text,
  cake_name text,
  fulfilment text not null,
  delivery_location text not null default '',
  order_date date not null,
  pickup_time time,
  instructions text not null default '',
  items jsonb not null default '[]'::jsonb,
  subtotal numeric(12,2) not null default 0,
  total_price numeric(12,2),
  total_kes numeric(12,2),
  payment_method text not null default 'mpesa',
  payment_status text not null default 'pending',
  payment_invoice_id text,
  payment_api_ref text,
  paystack_reference text,
  channel text,
  amount bigint,
  paid_at timestamptz,
  payment_failure_reason text,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

create unique index if not exists orders_payment_invoice_id_key
  on public.orders (payment_invoice_id) where payment_invoice_id is not null;
create unique index if not exists orders_payment_api_ref_key
  on public.orders (payment_api_ref) where payment_api_ref is not null;

create table if not exists public.cake_orders (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  customer_id uuid references public.customers(id),
  cake_type text not null,
  size text not null,
  tiers integer not null default 1,
  number_of_tiers integer not null default 1,
  flavour text not null,
  frosting text,
  colour_theme text,
  design_notes text,
  personalised_message text,
  order_date date not null,
  pickup_time time,
  fulfilment text not null,
  delivery_location text,
  additional_instructions text,
  estimated_total numeric(12,2) not null,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

alter table public.orders
  add column if not exists user_id uuid references auth.users(id),
  add column if not exists customer_name text,
  add column if not exists email text,
  add column if not exists user_name text,
  add column if not exists user_email text,
  add column if not exists reference text,
  add column if not exists phone text,
  add column if not exists cake_name text,
  add column if not exists fulfilment text not null default 'Delivery',
  add column if not exists delivery_location text not null default '',
  add column if not exists order_date date,
  add column if not exists pickup_time time,
  add column if not exists instructions text not null default '',
  add column if not exists items jsonb not null default '[]'::jsonb,
  add column if not exists subtotal numeric(12,2) not null default 0,
  add column if not exists total_price numeric(12,2),
  add column if not exists total_kes numeric(12,2),
  add column if not exists payment_method text not null default 'mpesa',
  add column if not exists payment_status text not null default 'pending',
  add column if not exists payment_invoice_id text,
  add column if not exists payment_api_ref text,
  add column if not exists paystack_reference text,
  add column if not exists channel text,
  add column if not exists amount bigint,
  add column if not exists paid_at timestamptz,
  add column if not exists payment_failure_reason text;

create unique index if not exists orders_reference_key
  on public.orders (reference) where reference is not null;
create unique index if not exists orders_payment_invoice_id_key
  on public.orders (payment_invoice_id) where payment_invoice_id is not null;
create unique index if not exists orders_payment_api_ref_key
  on public.orders (payment_api_ref) where payment_api_ref is not null;
create unique index if not exists orders_paystack_reference_key
  on public.orders (paystack_reference) where paystack_reference is not null;

alter table public.cake_orders add column if not exists tiers integer not null default 1;
alter table public.cake_orders add column if not exists number_of_tiers integer not null default 1;

alter table public.products enable row level security;
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.cake_orders enable row level security;

drop policy if exists "Allow all products" on public.products;
create policy "Allow all products" on public.products for all using (true) with check (true);
drop policy if exists "Allow all customers" on public.customers;
create policy "Allow all customers" on public.customers for all using (true) with check (true);
drop policy if exists "Allow all orders" on public.orders;
drop policy if exists "Customers create own orders" on public.orders;
drop policy if exists "Customers can create unpaid orders" on public.orders;
drop policy if exists "Public can create pending orders" on public.orders;
drop policy if exists "Customers and admins can read orders" on public.orders;
drop policy if exists "Admins can update orders" on public.orders;
create policy "Public can create pending orders" on public.orders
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
create policy "Customers and admins can read orders" on public.orders
  for select to authenticated
  using (
    email = (auth.jwt() ->> 'email')
    or exists (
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
      or new.payment_failure_reason is distinct from old.payment_failure_reason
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
drop policy if exists "Allow all cake_orders" on public.cake_orders;
create policy "Allow all cake_orders" on public.cake_orders for all using (true) with check (true);

insert into public.products (slug, name, category, price, image, description, flavours, sizes, sort_order) values
('birthday-bliss','Birthday Bliss Cake','Birthday Cakes',3800,'/images/cakes/birthday.jpg','A joyful celebration cake with silky vanilla cream and delicate decorations.','["Vanilla","Chocolate"]','["6 inch","8 inch","10 inch"]',1),
('chocolate-fudge','Chocolate Fudge Indulgence','Chocolate Cakes',4200,'/images/cakes/chocolate-fudge.jpg','Deep cocoa sponge, glossy fudge and elegant chocolate finishing.','["Dark chocolate","Milk chocolate"]','["6 inch","8 inch","10 inch"]',2),
('red-velvet','Classic Red Velvet','Red Velvet Cakes',4000,'/images/cakes/red-velvet.jpg','Velvety cocoa sponge paired with smooth cream cheese frosting.','["Red velvet"]','["6 inch","8 inch","10 inch"]',3),
('vanilla-berry','Vanilla Berry Garden','Vanilla Cakes',3900,'/images/cakes/vanilla-berry.jpg','Light vanilla sponge layered with berry preserve and vanilla cream.','["Vanilla","Strawberry vanilla"]','["6 inch","8 inch","10 inch"]',4),
('graduation-celebration','Graduation Celebration','Graduation Cakes',4500,'/images/cakes/graduation.jpg','A polished celebration cake designed to honour an unforgettable achievement.','["Vanilla","Chocolate","Red velvet"]','["8 inch","10 inch","12 inch"]',5),
('blush-wedding','Blush Wedding Cake','Wedding Cakes',12000,'/images/cakes/wedding-blush.jpg','Soft romantic tiers finished with refined florals and delicate detail.','["Vanilla","Red velvet","Lemon"]','["3 tiers","4 tiers","5 tiers"]',6),
('ivory-wedding','Ivory Elegance','Wedding Cakes',13500,'/images/cakes/wedding-ivory.jpg','A timeless ivory wedding cake for elegant, memorable celebrations.','["Vanilla","Chocolate","Almond"]','["3 tiers","4 tiers","5 tiers"]',7),
('custom-floral','Custom Floral Cake','Custom Celebration Cakes',4800,'/images/cakes/custom-floral.jpg','A bespoke cake finished with handcrafted floral details in your colour palette.','["Vanilla","Chocolate","Red velvet"]','["6 inch","8 inch","10 inch"]',8),
('silver-tier', 'Silver Tier - Fondant Wedding Cake', 'Wedding Cakes', 14000, '/images/cakes/Tra.jpg', 'Elegant 3-tier fondant wedding cake with soft blush roses and delicate gold detail. Includes 3-tier main cake (3kg), 2 side cakes, non-alcoholic wine, cake stand and cutlery.', 'Vanilla, Chocolate, Red Velvet'),
('celebration-cupcakes','Celebration Cupcake Box','Cupcakes',2600,'/images/cakes/cupcakes.jpg','A box of twelve beautifully finished celebration cupcakes.','["Vanilla","Chocolate","Red velvet"]','["12 cupcakes","24 cupcakes"]',9),
('baby-shower','Baby Shower Celebration','Baby Shower Cakes',4600,'/images/cakes/baby-shower.jpg','A soft, joyful cake finished for a memorable baby shower celebration.','["Vanilla","Lemon","Red velvet"]','["6 inch","8 inch","10 inch"]',10)
on conflict (slug) do nothing;
