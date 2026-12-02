-- Gift Hub: customer accounts, catalog, orders, and download entitlements.
-- Apply this migration in the Supabase SQL Editor before enabling checkout.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  role text not null default 'customer' check (role in ('customer', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.products (
  id text primary key,
  slug text not null unique,
  title text not null,
  description text not null default '',
  category text not null,
  price_cents integer not null check (price_cents >= 0),
  currency text not null default 'usd' check (currency = 'usd'),
  cover_image_url text,
  private_file_path text,
  stripe_price_id text unique,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete restrict,
  stripe_checkout_session_id text not null unique,
  stripe_payment_intent_id text,
  status text not null default 'pending' check (status in ('pending', 'paid', 'refunded', 'failed')),
  currency text not null default 'usd' check (currency = 'usd'),
  subtotal_cents integer not null default 0 check (subtotal_cents >= 0),
  total_cents integer not null default 0 check (total_cents >= 0),
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id text not null references public.products(id) on delete restrict,
  product_title text not null,
  unit_price_cents integer not null check (unit_price_cents >= 0),
  quantity integer not null default 1 check (quantity > 0),
  created_at timestamptz not null default now(),
  unique (order_id, product_id)
);

create table if not exists public.download_entitlements (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  product_id text not null references public.products(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (order_id, product_id)
);

create index if not exists orders_user_id_created_at_idx on public.orders(user_id, created_at desc);
create index if not exists order_items_order_id_idx on public.order_items(order_id);
create index if not exists entitlements_user_id_idx on public.download_entitlements(user_id);

alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.download_entitlements enable row level security;

drop policy if exists "Customers can read their own profile" on public.profiles;
create policy "Customers can read their own profile"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));

drop policy if exists "Customers can update their own profile" on public.profiles;
create policy "Customers can update their own profile"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()) and role = 'customer');

drop policy if exists "Anyone can read published products" on public.products;
create policy "Anyone can read published products"
  on public.products for select to anon, authenticated
  using (is_published = true);

drop policy if exists "Customers can read products they own" on public.products;
create policy "Customers can read products they own"
  on public.products for select to authenticated
  using (
    is_published = true
    or exists (
      select 1 from public.download_entitlements e
      where e.product_id = products.id
        and e.user_id = (select auth.uid())
    )
  );

drop policy if exists "Customers can read their own orders" on public.orders;
create policy "Customers can read their own orders"
  on public.orders for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Customers can read their own order items" on public.order_items;
create policy "Customers can read their own order items"
  on public.order_items for select to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = order_items.order_id
        and o.user_id = (select auth.uid())
    )
  );

drop policy if exists "Customers can read their own download entitlements" on public.download_entitlements;
create policy "Customers can read their own download entitlements"
  on public.download_entitlements for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name')
  )
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Keep the product files bucket private. Downloads must be issued by a verified
-- server-side function after checking the buyer's download_entitlements row.
insert into storage.buckets (id, name, public)
values ('product-files', 'product-files', false)
on conflict (id) do update set public = false;

-- No public SELECT policy is intentionally created for product-files.
-- Service-role Edge Functions can create short-lived signed download URLs.


-- Preview catalog records. All remain unpublished until real product files,
-- licenses, descriptions, and final prices are added by the store owner.
insert into public.products (id, slug, title, description, category, price_cents, currency, is_published)
values
  ('dragon-pack', 'mythic-creatures-3d-pack', 'Mythic Creatures — 3D Pack', 'Preview listing. Replace with the real product description and licensed files.', '3d', 1499, 'usd', false),
  ('neon-wallpapers', 'neon-dreams-wallpaper-pack', 'Neon Dreams — Wallpaper Pack', 'Preview listing. Replace with the real product description and licensed files.', 'ai', 499, 'usd', false),
  ('roblox-obby', 'roblox-obby-starter-kit', 'Roblox Obby Starter Kit', 'Preview listing. Replace with the real product description and licensed files.', 'roblox', 1999, 'usd', false),
  ('icon-studio', 'creator-icon-pack', 'Creator Icon Pack', 'Preview listing. Replace with the real product description and licensed files.', 'ai', 699, 'usd', false),
  ('fantasy-bundle', 'fantasy-creator-bundle', 'Fantasy Creator Bundle', 'Preview listing. Replace with the real product description and licensed files.', 'bundles', 2999, 'usd', false),
  ('lowpoly-world', 'low-poly-world-kit', 'Low Poly World Kit', 'Preview listing. Replace with the real product description and licensed files.', '3d', 1299, 'usd', false)
on conflict (id) do nothing;
