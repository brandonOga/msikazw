-- ============================================================
-- Msika Marketplace - Supabase Database Schema
-- Run this in: Supabase Dashboard → SQL Editor → New Query
-- ============================================================

-- Enable UUID generation
create extension if not exists "pgcrypto";

-- ── Profiles ─────────────────────────────────────────────────────────────────
-- Extends Supabase auth.users with app-level profile data
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  name        text not null,
  phone       text,
  role        text not null default 'buyer' check (role in ('buyer', 'seller', 'admin')),
  location    text,
  avatar_url  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users can view their own profile"
  on public.profiles for select using (auth.uid() = id);
drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update using (auth.uid() = id);
drop policy if exists "Profile created on signup" on public.profiles;
create policy "Profile created on signup"
  on public.profiles for insert with check (auth.uid() = id);

-- Auto-create profile when a new user signs up
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into public.profiles (id, name, phone, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'phone',
    'buyer' -- never from sign-up details, which anyone can fill in
  );
  return new;
end;
$$;

create or replace trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ── Sellers ──────────────────────────────────────────────────────────────────
create table if not exists public.sellers (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles(id) on delete cascade,
  business_name   text not null,
  business_type   text,
  category        text,
  description     text,
  logo_url        text,
  banner_url      text,
  whatsapp        text,
  location        text,
  city            text,
  address         text,
  rating          numeric(3,2) default 0,
  review_count    int default 0,
  followers       int default 0,
  verified        boolean default false,
  status          text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'suspended')),
  reference_no    text unique,
  response_time   text default '< 1 hour',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

alter table public.sellers enable row level security;

drop policy if exists "Anyone can view approved sellers" on public.sellers;
create policy "Anyone can view approved sellers"
  on public.sellers for select using (status = 'approved');
drop policy if exists "Seller owner can view their own record" on public.sellers;
create policy "Seller owner can view their own record"
  on public.sellers for select using (auth.uid() = user_id);
drop policy if exists "Admin can view all seller applications" on public.sellers;
create policy "Admin can view all seller applications"
  on public.sellers for select using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
  );
drop policy if exists "Seller owner can update their own record" on public.sellers;
create policy "Seller owner can update their own record"
  on public.sellers for update using (auth.uid() = user_id);
drop policy if exists "Admin can update seller records" on public.sellers;
create policy "Admin can update seller records"
  on public.sellers for update using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
  ) with check (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
  );
drop policy if exists "Authenticated users can create a seller application" on public.sellers;
create policy "Authenticated users can create a seller application"
  on public.sellers for insert with check (auth.uid() = user_id);

-- ── Seller Documents ─────────────────────────────────────────────────────────
create table if not exists public.seller_documents (
  id          uuid primary key default gen_random_uuid(),
  seller_id   uuid not null references public.sellers(id) on delete cascade,
  name        text not null,
  url         text not null,
  type        text,
  uploaded_at timestamptz not null default now()
);

alter table public.seller_documents enable row level security;

drop policy if exists "Seller can view own documents" on public.seller_documents;
create policy "Seller can view own documents"
  on public.seller_documents for select using (
    exists (select 1 from public.sellers s where s.id = seller_id and s.user_id = auth.uid())
  );
drop policy if exists "Seller can upload own documents" on public.seller_documents;
create policy "Seller can upload own documents"
  on public.seller_documents for insert with check (
    exists (select 1 from public.sellers s where s.id = seller_id and s.user_id = auth.uid())
  );

-- ── Products ─────────────────────────────────────────────────────────────────
create table if not exists public.products (
  id              uuid primary key default gen_random_uuid(),
  seller_id       uuid not null references public.sellers(id) on delete cascade,
  name            text not null,
  description     text,
  price           numeric(12,2) not null,
  original_price  numeric(12,2),
  category        text not null,
  image           text,
  images          text[] default '{}',
  rating          numeric(3,2) default 0,
  review_count    int default 0,
  tags            text[] default '{}',
  is_new          boolean default false,
  is_deal         boolean default false,
  in_stock        boolean default true,
  delivery_badge  text default 'Standard Delivery',
  payment_methods text[] default '{}',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

alter table public.products enable row level security;

drop policy if exists "Anyone can view in-stock products from approved sellers" on public.products;
create policy "Anyone can view in-stock products from approved sellers"
  on public.products for select using (
    exists (select 1 from public.sellers s where s.id = seller_id and s.status = 'approved')
  );
drop policy if exists "Seller can manage own products" on public.products;
create policy "Seller can manage own products"
  on public.products for all using (
    exists (select 1 from public.sellers s where s.id = seller_id and s.user_id = auth.uid())
  );

-- ── Product Reviews ───────────────────────────────────────────────────────────
create table if not exists public.reviews (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.products(id) on delete cascade,
  user_id     uuid not null references public.profiles(id),
  user_name   text not null,
  rating      int not null check (rating between 1 and 5),
  comment     text,
  created_at  timestamptz not null default now(),
  unique (product_id, user_id)
);

alter table public.reviews enable row level security;

drop policy if exists "Anyone can view reviews" on public.reviews;
create policy "Anyone can view reviews" on public.reviews for select using (true);
drop policy if exists "Authenticated users can write reviews" on public.reviews;
create policy "Authenticated users can write reviews"
  on public.reviews for insert with check (auth.uid() = user_id);
drop policy if exists "User can delete own review" on public.reviews;
create policy "User can delete own review"
  on public.reviews for delete using (auth.uid() = user_id);

-- ── Cart ─────────────────────────────────────────────────────────────────────
create table if not exists public.cart_items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  product_id  uuid not null references public.products(id) on delete cascade,
  quantity    int not null default 1 check (quantity > 0),
  created_at  timestamptz not null default now(),
  unique (user_id, product_id)
);

alter table public.cart_items enable row level security;

drop policy if exists "User can manage own cart" on public.cart_items;
create policy "User can manage own cart"
  on public.cart_items for all using (auth.uid() = user_id);

-- ── Wishlist ─────────────────────────────────────────────────────────────────
create table if not exists public.wishlist (
  user_id     uuid not null references public.profiles(id) on delete cascade,
  product_id  uuid not null references public.products(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, product_id)
);

alter table public.wishlist enable row level security;

drop policy if exists "User can manage own wishlist" on public.wishlist;
create policy "User can manage own wishlist"
  on public.wishlist for all using (auth.uid() = user_id);

-- ── Migration: seller review/notification tracking ────────────────────────────
alter table public.sellers
  add column if not exists notify_attempts integer DEFAULT 0,
  add column if not exists notified_at timestamptz NULL,
  add column if not exists approved_at timestamptz NULL,
  add column if not exists review_notes text;

-- ── Orders ───────────────────────────────────────────────────────────────────
create table if not exists public.orders (
  id              uuid primary key default gen_random_uuid(),
  buyer_id        uuid not null references public.profiles(id),
  status          text not null default 'pending'
                    check (status in ('pending','confirmed','in_transit','delivered','cancelled')),
  escrow_status   text not null default 'awaiting_payment'
                    check (escrow_status in (
                      'awaiting_payment','payment_confirmed','funds_held',
                      'in_transit','delivery_confirmed','released','disputed'
                    )),
  total           numeric(12,2) not null,
  payment_method  text,
  delivery_method text,
  delivery_partner text,
  name            text,
  phone           text,
  address         text,
  tracking_number text,
  confirmation_pin text,
  date            timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

alter table public.orders enable row level security;

drop policy if exists "Buyer can view own orders" on public.orders;
create policy "Buyer can view own orders"
  on public.orders for select using (auth.uid() = buyer_id);
drop policy if exists "Buyer can create orders" on public.orders;
create policy "Buyer can create orders"
  on public.orders for insert with check (auth.uid() = buyer_id);
drop policy if exists "Buyer can update own orders" on public.orders;
create policy "Buyer can update own orders"
  on public.orders for update using (auth.uid() = buyer_id);

-- ── Order Items ───────────────────────────────────────────────────────────────
create table if not exists public.order_items (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null references public.orders(id) on delete cascade,
  product_id  uuid references public.products(id),
  product_name text not null,
  product_image text,
  seller_name  text,
  price       numeric(12,2) not null,
  quantity    int not null default 1
);

alter table public.order_items enable row level security;

drop policy if exists "Buyer can view own order items" on public.order_items;
create policy "Buyer can view own order items"
  on public.order_items for select using (
    exists (select 1 from public.orders o where o.id = order_id and o.buyer_id = auth.uid())
  );
drop policy if exists "System can insert order items" on public.order_items;
create policy "System can insert order items"
  on public.order_items for insert with check (
    exists (select 1 from public.orders o where o.id = order_id and o.buyer_id = auth.uid())
  );

-- ── Disputes ─────────────────────────────────────────────────────────────────
create table if not exists public.disputes (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null references public.orders(id),
  buyer_id    uuid not null references public.profiles(id),
  reason      text not null,
  description text,
  status      text not null default 'open'
                check (status in ('open','under_review','resolved','resolved_buyer','resolved_seller','closed')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.disputes enable row level security;

drop policy if exists "Buyer can view own disputes" on public.disputes;
create policy "Buyer can view own disputes"
  on public.disputes for select using (auth.uid() = buyer_id);
drop policy if exists "Buyer can create disputes" on public.disputes;
create policy "Buyer can create disputes"
  on public.disputes for insert with check (auth.uid() = buyer_id);

-- ── Notifications ─────────────────────────────────────────────────────────────
create table if not exists public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  type        text not null check (type in ('order','promo','system')),
  title       text not null,
  body        text not null,
  read        boolean default false,
  created_at  timestamptz not null default now()
);

alter table public.notifications enable row level security;

drop policy if exists "User can view own notifications" on public.notifications;
create policy "User can view own notifications"
  on public.notifications for select using (auth.uid() = user_id);
drop policy if exists "User can mark own notifications read" on public.notifications;
create policy "User can mark own notifications read"
  on public.notifications for update using (auth.uid() = user_id);
drop policy if exists "System can insert notifications" on public.notifications;
create policy "System can insert notifications"
  on public.notifications for insert with check (auth.uid() = user_id);

-- ── Quotations ───────────────────────────────────────────────────────────────
create table if not exists public.quotations (
  id            uuid primary key default gen_random_uuid(),
  product_id    uuid references public.products(id),
  product_name  text not null,
  product_image text,
  seller_name   text,
  buyer_id      uuid not null references public.profiles(id),
  buyer_name    text not null,
  buyer_phone   text,
  message       text,
  quantity      int default 1,
  offered_price numeric(12,2),
  status        text not null default 'pending'
                  check (status in ('pending','replied','accepted','declined')),
  created_at    timestamptz not null default now()
);

alter table public.quotations enable row level security;

drop policy if exists "Buyer can manage own quotations" on public.quotations;
create policy "Buyer can manage own quotations"
  on public.quotations for all using (auth.uid() = buyer_id);

-- ── Pre-Orders ────────────────────────────────────────────────────────────────
create table if not exists public.pre_orders (
  id              uuid primary key default gen_random_uuid(),
  product_id      uuid references public.products(id),
  product_name    text not null,
  product_image   text,
  seller_name     text,
  buyer_id        uuid not null references public.profiles(id),
  deposit_amount  numeric(12,2) not null,
  total_amount    numeric(12,2) not null,
  remaining_amount numeric(12,2) not null,
  status          text not null default 'deposit_paid'
                    check (status in ('deposit_paid','ready','paid_full','cancelled')),
  created_at      timestamptz not null default now()
);

alter table public.pre_orders enable row level security;

drop policy if exists "Buyer can manage own pre-orders" on public.pre_orders;
create policy "Buyer can manage own pre-orders"
  on public.pre_orders for all using (auth.uid() = buyer_id);

-- ── Back-in-Stock Subscriptions ───────────────────────────────────────────────
create table if not exists public.back_in_stock (
  user_id     uuid not null references public.profiles(id) on delete cascade,
  product_id  uuid not null references public.products(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, product_id)
);

alter table public.back_in_stock enable row level security;

drop policy if exists "User can manage own back-in-stock subscriptions" on public.back_in_stock;
create policy "User can manage own back-in-stock subscriptions"
  on public.back_in_stock for all using (auth.uid() = user_id);

-- ── Updated-at triggers ───────────────────────────────────────────────────────
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;

create or replace trigger set_profiles_updated_at   before update on public.profiles   for each row execute procedure public.set_updated_at();
create or replace trigger set_sellers_updated_at    before update on public.sellers    for each row execute procedure public.set_updated_at();
create or replace trigger set_products_updated_at   before update on public.products   for each row execute procedure public.set_updated_at();
create or replace trigger set_orders_updated_at     before update on public.orders     for each row execute procedure public.set_updated_at();
create or replace trigger set_disputes_updated_at   before update on public.disputes   for each row execute procedure public.set_updated_at();

-- ── Migration: shipment tracking columns ──────────────────────────────────────
-- Run after initial schema setup if upgrading an existing database
alter table public.orders
  add column if not exists shipment_id     text,
  add column if not exists shipment_status text;

-- ── Migration: dispute resolution column ─────────────────────────────────────
alter table public.disputes
  add column if not exists resolution text;

-- ── Migration: seller EcoCash payout number ───────────────────────────────────
alter table public.sellers
  add column if not exists ecocash_phone text;

-- ── Seller order access policies ─────────────────────────────────────────────
-- Allow sellers to view order_items for their own products
drop policy if exists "Seller can view order items for their products" on public.order_items;
create policy "Seller can view order items for their products"
  on public.order_items for select using (
    exists (
      select 1 from public.products p
      join public.sellers s on s.id = p.seller_id
      where p.id = product_id and s.user_id = auth.uid()
    )
  );

-- Allow sellers to view orders that contain their products
drop policy if exists "Seller can view orders containing their products" on public.orders;
create policy "Seller can view orders containing their products"
  on public.orders for select using (
    buyer_id = auth.uid()
    or exists (
      select 1 from public.order_items oi
      join public.products p on p.id = oi.product_id
      join public.sellers s on s.id = p.seller_id
      where oi.order_id = orders.id and s.user_id = auth.uid()
    )
  );

-- ── Admin bootstrap ───────────────────────────────────────────────────────────
-- To grant admin role to a user, run:
--   update public.profiles set role = 'admin' where id = '<user-uuid>';
-- Replace <user-uuid> with the UUID from Supabase Auth → Users dashboard.
-- Only do this for trusted users - admin role grants full dashboard access.

-- ── Migration: notify seller on quotation request ────────────────────────────
-- Buyers requesting a quote never notified the seller - nothing wrote to
-- public.notifications for the seller's user_id. Add a trigger that does it
-- server-side (security definer), since RLS forbids a buyer's client from
-- inserting a notification row owned by another user (the seller).

alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('order','promo','system','quotation'));

create or replace function public.handle_new_quotation()
returns trigger language plpgsql security definer as $$
declare
  seller_user_id uuid;
begin
  if new.product_id is null then
    return new;
  end if;

  select s.user_id into seller_user_id
  from public.products p
  join public.sellers s on s.id = p.seller_id
  where p.id = new.product_id;

  if seller_user_id is not null then
    insert into public.notifications (user_id, type, title, body)
    values (
      seller_user_id,
      'quotation',
      'New Quotation Request',
      new.buyer_name || ' requested a quote for "' || new.product_name || '" (qty: ' || coalesce(new.quantity, 1) || ')'
    );
  end if;

  return new;
end;
$$;

create or replace trigger on_quotation_created
  after insert on public.quotations
  for each row execute procedure public.handle_new_quotation();

-- Sellers could not view quotation requests for their own products at all
-- (the only quotations policy was "buyer can manage own quotations").
drop policy if exists "Seller can view quotations for their products" on public.quotations;
create policy "Seller can view quotations for their products"
  on public.quotations for select using (
    exists (
      select 1 from public.products p
      join public.sellers s on s.id = p.seller_id
      where p.id = product_id and s.user_id = auth.uid()
    )
  );

-- Sellers can update status (e.g. mark 'replied') on quotations for their products
drop policy if exists "Seller can update quotations for their products" on public.quotations;
create policy "Seller can update quotations for their products"
  on public.quotations for update using (
    exists (
      select 1 from public.products p
      join public.sellers s on s.id = p.seller_id
      where p.id = product_id and s.user_id = auth.uid()
    )
  );

-- ── Migration: notify buyer on quotation status change ───────────────────────
-- When a seller declines/replies/accepts a quote, nothing told the buyer.
-- Same rationale as the on_quotation_created trigger: the seller's client
-- can't insert a notification row owned by the buyer's user_id under RLS,
-- so this has to run server-side.

create or replace function public.handle_quotation_status_change()
returns trigger language plpgsql security definer as $$
begin
  if new.status = old.status then
    return new;
  end if;

  if new.status = 'declined' then
    insert into public.notifications (user_id, type, title, body)
    values (
      new.buyer_id, 'quotation', 'Quotation Declined',
      'Your quote request for "' || new.product_name || '" was declined by the seller.'
    );
  elsif new.status = 'accepted' then
    insert into public.notifications (user_id, type, title, body)
    values (
      new.buyer_id, 'quotation', 'Quotation Accepted',
      'Your quote request for "' || new.product_name || '" was accepted!'
    );
  elsif new.status = 'replied' then
    insert into public.notifications (user_id, type, title, body)
    values (
      new.buyer_id, 'quotation', 'Quotation Update',
      'The seller responded to your quote request for "' || new.product_name || '".'
    );
  end if;

  return new;
end;
$$;

create or replace trigger on_quotation_status_changed
  after update on public.quotations
  for each row execute procedure public.handle_quotation_status_change();

-- ── Migration: notify admins on new seller application ───────────────────────
-- Sellers submitting an onboarding application never notified anyone - nothing
-- wrote to public.notifications for admin user_ids. Add a trigger that does it
-- server-side (security definer), since RLS forbids a seller's client from
-- inserting a notification row owned by another user (the admin), and there
-- can be more than one admin account.

create or replace function public.handle_new_seller_application()
returns trigger language plpgsql security definer as $$
begin
  -- Skip the seed/demo user's sellers (inserted by seed.sql) so re-seeding
  -- doesn't spam admins with fake application notifications.
  if new.user_id = '00000000-0000-0000-0000-000000000000' then
    return new;
  end if;

  insert into public.notifications (user_id, type, title, body)
  select id, 'system', 'New Seller Application',
    new.business_name || ' just applied to become a seller. Review it in the Stores tab.'
  from public.profiles
  where role = 'admin';

  return new;
end;
$$;

create or replace trigger on_seller_application_created
  after insert on public.sellers
  for each row execute procedure public.handle_new_seller_application();

-- ── Migration: buyer preferred payment number ─────────────────────────────────
alter table public.profiles
  add column if not exists preferred_payment text;

-- ── Migration: seller bank payout details (optional) ──────────────────────────
alter table public.sellers
  add column if not exists bank_name text,
  add column if not exists bank_account text;

-- ── Migration: notify seller when their application is approved/rejected ─────
-- Admins reviewing an application never notified the seller in-app - nothing
-- wrote to public.notifications for the seller's user_id. Add a trigger that
-- does it server-side (security definer), since RLS forbids the admin's
-- client from inserting a notification row owned by another user (the
-- seller). Fires on any UPDATE that changes status, regardless of whether
-- the admin dashboard or a serverless endpoint performed it.

create or replace function public.handle_seller_status_change()
returns trigger language plpgsql security definer as $$
begin
  if new.status = old.status then
    return new;
  end if;

  if new.status = 'approved' then
    insert into public.notifications (user_id, type, title, body)
    values (
      new.user_id, 'system', 'Store Approved',
      'Congratulations! "' || new.business_name || '" has been approved and is now live on Msika.'
    );
  elsif new.status = 'rejected' then
    insert into public.notifications (user_id, type, title, body)
    values (
      new.user_id, 'system', 'Application Not Approved',
      'Your application for "' || new.business_name || '" was not approved.'
        || case when new.review_notes is not null and new.review_notes <> ''
             then ' Reason: ' || new.review_notes
             else '' end
    );
  end if;

  return new;
end;
$$;

create or replace trigger on_seller_status_changed
  after update on public.sellers
  for each row execute procedure public.handle_seller_status_change();

-- ── Migration: admins can update any profile ──────────────────────────────────
-- Approving a seller needs to set profiles.role = 'seller' for the SELLER's
-- profile, but the only update policy was "own profile only" - an admin's
-- client had no RLS path to do this, so the role bump silently no-opped.
drop policy if exists "Admin can update any profile" on public.profiles;
create policy "Admin can update any profile"
  on public.profiles for update using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
  ) with check (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
  );

-- ── Migration: keep product ratings up to date ───────────────────────────────
-- Nothing updated products.rating or review_count when a review was written,
-- so the Trending, Best seller and Top rated badges could never appear.

create or replace function public.refresh_product_rating()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  pid uuid := coalesce(new.product_id, old.product_id);
begin
  update public.products set
    rating       = coalesce((select round(avg(r.rating), 1) from public.reviews r where r.product_id = pid), 0),
    review_count = (select count(*) from public.reviews r where r.product_id = pid)
  where id = pid;
  return null;
end;
$$;

create or replace trigger on_review_changed
  after insert or update or delete on public.reviews
  for each row execute procedure public.refresh_product_rating();

-- Catch up products that already have reviews
update public.products p set rating = s.rating, review_count = s.total
from (select product_id, round(avg(rating), 1) as rating, count(*) as total from public.reviews group by product_id) s
where s.product_id = p.id;

-- ── Migration: admin dashboard (categories, enquiries, products) ─────────────
-- Run this block once in the Supabase SQL editor. Safe to run again.

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- Categories admins add, edit, hide and remove. While this table is empty the
-- site uses its built-in list; the first save from the dashboard fills it.
create table if not exists public.categories (
  id          text primary key,
  name        text not null unique,
  short_name  text,
  image       text,
  group_id    text not null default 'discover',
  icon        text not null default 'Tag',
  hidden      boolean not null default false,
  sort        int not null default 0,
  created_at  timestamptz not null default now()
);

alter table public.categories enable row level security;

drop policy if exists "Anyone can view categories" on public.categories;
create policy "Anyone can view categories" on public.categories for select using (true);
drop policy if exists "Admin can manage categories" on public.categories;
create policy "Admin can manage categories"
  on public.categories for all using (public.is_admin()) with check (public.is_admin());

-- Messages from the Contact page. Anyone can send one; only admins read them.
create table if not exists public.enquiries (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 120),
  email       text not null check (char_length(email) between 3 and 200),
  phone       text check (phone is null or char_length(phone) <= 40),
  topic       text not null check (char_length(topic) <= 60),
  message     text not null check (char_length(message) between 10 and 5000),
  status      text not null default 'new' check (status in ('new', 'open', 'closed')),
  note        text,
  created_at  timestamptz not null default now()
);

alter table public.enquiries enable row level security;

drop policy if exists "Anyone can send an enquiry" on public.enquiries;
create policy "Anyone can send an enquiry"
  on public.enquiries for insert with check (status = 'new' and note is null);
drop policy if exists "Admin can read enquiries" on public.enquiries;
create policy "Admin can read enquiries" on public.enquiries for select using (public.is_admin());
drop policy if exists "Admin can update enquiries" on public.enquiries;
create policy "Admin can update enquiries" on public.enquiries for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admin can delete enquiries" on public.enquiries;
create policy "Admin can delete enquiries" on public.enquiries for delete using (public.is_admin());

-- Tell every admin when a message arrives
create or replace function public.handle_new_enquiry()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (user_id, type, title, body)
  select id, 'system', 'New Enquiry', new.name || ' sent a message about ' || lower(new.topic) || '.'
  from public.profiles where role = 'admin';
  return new;
end;
$$;

create or replace trigger on_enquiry_created
  after insert on public.enquiries
  for each row execute procedure public.handle_new_enquiry();

-- Admins can see, mark sold out, recategorise and take down any product
drop policy if exists "Admin can view all products" on public.products;
create policy "Admin can view all products" on public.products for select using (public.is_admin());
drop policy if exists "Admin can update any product" on public.products;
create policy "Admin can update any product" on public.products for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admin can delete any product" on public.products;
create policy "Admin can delete any product" on public.products for delete using (public.is_admin());

-- ── Migration: dashboard settings ────────────────────────────────────────────
-- Run this block once in the Supabase SQL editor (after the admin dashboard
-- block above). Safe to run again.

create table if not exists public.site_settings (
  id                    int primary key default 1 check (id = 1),
  maintenance           boolean not null default false,
  auto_approve_sellers  boolean not null default false,
  auto_release_days     int not null default 3 check (auto_release_days between 1 and 60),
  platform_fee_pct      numeric(5,2) not null default 2 check (platform_fee_pct between 0 and 20),
  updated_at            timestamptz not null default now()
);
insert into public.site_settings (id) values (1) on conflict (id) do nothing;

alter table public.site_settings enable row level security;

drop policy if exists "Anyone can read settings" on public.site_settings;
create policy "Anyone can read settings" on public.site_settings for select using (true);
drop policy if exists "Admin can change settings" on public.site_settings;
create policy "Admin can change settings"
  on public.site_settings for all using (public.is_admin()) with check (public.is_admin());

create or replace trigger set_site_settings_updated_at before update on public.site_settings
  for each row execute procedure public.set_updated_at();

-- Auto-approve: when switched on, a new application is approved as it arrives
create or replace function public.auto_approve_seller()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'pending' and (select auto_approve_sellers from public.site_settings where id = 1) then
    new.status := 'approved';
  end if;
  return new;
end;
$$;

drop trigger if exists before_seller_application_created on public.sellers;
create trigger before_seller_application_created
  before insert on public.sellers
  for each row execute procedure public.auto_approve_seller();

-- Admins are told about every application; an auto-approved seller is told
-- their shop is live and becomes a seller straight away
create or replace function public.handle_new_seller_application()
returns trigger language plpgsql security definer as $$
begin
  if new.user_id = '00000000-0000-0000-0000-000000000000' then
    return new;
  end if;

  if new.status = 'approved' then
    update public.profiles set role = 'seller' where id = new.user_id and role = 'buyer';
    insert into public.notifications (user_id, type, title, body)
    values (new.user_id, 'system', 'Store Approved',
      'Congratulations! "' || new.business_name || '" has been approved and is now live on Msika.');
    insert into public.notifications (user_id, type, title, body)
    select id, 'system', 'New Seller Approved',
      new.business_name || ' joined Msika and was approved automatically.'
    from public.profiles where role = 'admin';
  else
    insert into public.notifications (user_id, type, title, body)
    select id, 'system', 'New Seller Application',
      new.business_name || ' just applied to become a seller. Review it in the Stores tab.'
    from public.profiles where role = 'admin';
  end if;

  return new;
end;
$$;

-- Auto-release: payment for a dispatched order goes to the seller once the
-- buyer has neither confirmed delivery nor opened a dispute for that many days.
create or replace function public.auto_release_orders()
returns int language plpgsql security definer set search_path = public as $$
declare
  days int := (select auto_release_days from public.site_settings where id = 1);
  released int;
begin
  update public.orders o
     set status = 'delivered', escrow_status = 'released'
   where o.escrow_status = 'in_transit'
     and o.updated_at < now() - make_interval(days => coalesce(days, 3))
     and not exists (
       select 1 from public.disputes d
        where d.order_id::text = o.id::text and d.status in ('open', 'under_review'));
  get diagnostics released = row_count;
  return released;
end;
$$;

-- Checks every hour. pg_cron ships with Supabase; this switches it on.
create extension if not exists pg_cron with schema extensions;
select cron.unschedule('msika-auto-release') where exists (select 1 from cron.job where jobname = 'msika-auto-release');
select cron.schedule('msika-auto-release', '15 * * * *', $$select public.auto_release_orders()$$);

-- ═════════════════════════════════════════════════════════════════════════════
-- Migration: sign-up codes (Better Auth)
-- Better Auth sends and checks the emailed code; accounts stay in auth.users.
-- These tables sit in their own schema, which the public API does not serve,
-- and the public roles get no access to it. Only api/otp.ts uses them.
-- Safe to run more than once.
-- ═════════════════════════════════════════════════════════════════════════════
create schema if not exists better_auth;
revoke all on schema better_auth from public, anon, authenticated;

create table if not exists better_auth."user" (
  "id"            text primary key,
  "name"          text not null,
  "email"         text not null unique,
  "emailVerified" boolean not null,
  "image"         text,
  "createdAt"     timestamptz not null default now(),
  "updatedAt"     timestamptz not null default now()
);
create table if not exists better_auth."session" (
  "id"        text primary key,
  "expiresAt" timestamptz not null,
  "token"     text not null unique,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null,
  "ipAddress" text,
  "userAgent" text,
  "userId"    text not null references better_auth."user"("id") on delete cascade
);
create index if not exists "session_userId_idx" on better_auth."session" ("userId");
create table if not exists better_auth."account" (
  "id"                    text primary key,
  "accountId"             text not null,
  "providerId"            text not null,
  "userId"                text not null references better_auth."user"("id") on delete cascade,
  "accessToken"           text,
  "refreshToken"          text,
  "idToken"               text,
  "accessTokenExpiresAt"  timestamptz,
  "refreshTokenExpiresAt" timestamptz,
  "scope"                 text,
  "password"              text,
  "createdAt"             timestamptz not null default now(),
  "updatedAt"             timestamptz not null
);
create index if not exists "account_userId_idx" on better_auth."account" ("userId");
create table if not exists better_auth."verification" (
  "id"         text primary key,
  "identifier" text not null,
  "value"      text not null,
  "expiresAt"  timestamptz not null,
  "createdAt"  timestamptz not null default now(),
  "updatedAt"  timestamptz not null default now()
);
create index if not exists "verification_identifier_idx" on better_auth."verification" ("identifier");
create table if not exists better_auth."rateLimit" (
  "id"          text primary key,
  "key"         text not null unique,
  "count"       integer not null,
  "lastRequest" bigint not null
);

-- ═════════════════════════════════════════════════════════════════════════════
-- Migration: lock roles and shop approval
-- Run this block once in the Supabase SQL editor. Safe to run again.
-- People could make themselves admins (at sign-up or by editing their own
-- profile), and sellers could approve their own shop. Row rules can't protect
-- single columns, so these triggers do: for anyone who isn't an admin, changes
-- to the columns below are quietly ignored. The server and this SQL editor
-- aren't affected.
-- ═════════════════════════════════════════════════════════════════════════════

-- The dashboard already uses these
alter table public.profiles
  add column if not exists email text,
  add column if not exists status text default 'active',
  add column if not exists admin_role text;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- Without this, "Remove admin" and the Users list in the dashboard only reach
-- the admin's own profile, because changing a row needs permission to see it
drop policy if exists "Admin can view all profiles" on public.profiles;
create policy "Admin can view all profiles"
  on public.profiles for select using (public.is_admin());

-- Everyone starts as a buyer, whatever the sign-up details say
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name, phone, email, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'phone',
    new.email,
    'buyer'
  );
  return new;
end;
$$;

-- Not "security definer": current_user has to be whoever is really asking
create or replace function public.protect_profile_fields()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user not in ('anon', 'authenticated') or public.is_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.role := 'buyer';
    new.status := 'active';
    new.admin_role := null;
    new.email := auth.jwt() ->> 'email';
    return new;
  end if;
  -- The site marks someone a seller once their shop is approved
  if new.role is distinct from old.role and not (
    old.role = 'buyer' and new.role = 'seller' and exists (
      select 1 from public.sellers s where s.user_id = old.id and s.status in ('approved', 'suspended'))
  ) then
    new.role := old.role;
  end if;
  new.status := old.status;
  new.admin_role := old.admin_role;
  new.email := old.email;
  return new;
end;
$$;

drop trigger if exists a_protect_profile_fields on public.profiles;
create trigger a_protect_profile_fields
  before insert or update on public.profiles
  for each row execute procedure public.protect_profile_fields();

create or replace function public.protect_seller_fields()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user not in ('anon', 'authenticated') or public.is_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := 'pending';
    new.verified := false;
    new.rating := 0;
    new.review_count := 0;
    new.followers := 0;
    new.approved_at := null;
    new.review_notes := null;
    new.notify_attempts := 0;
    new.notified_at := null;
    return new;
  end if;
  new.user_id := old.user_id;
  new.status := old.status;
  new.verified := old.verified;
  new.rating := old.rating;
  new.review_count := old.review_count;
  new.followers := old.followers;
  new.reference_no := old.reference_no;
  new.approved_at := old.approved_at;
  new.review_notes := old.review_notes;
  new.notify_attempts := old.notify_attempts;
  new.notified_at := old.notified_at;
  return new;
end;
$$;

-- Triggers run in name order: this one goes before the auto-approve setting's
drop trigger if exists a_protect_seller_fields on public.sellers;
create trigger a_protect_seller_fields
  before insert or update on public.sellers
  for each row execute procedure public.protect_seller_fields();

-- ── Migration: private seller details ────────────────────────────────────────
-- Anyone can read an approved shop's whole row in "sellers", so payout details
-- and addresses live here instead, where only the owner and admins can see them.
-- Safe to run again: it moves across anything still sitting in the public row.
create table if not exists public.seller_private (
  seller_id     uuid primary key references public.sellers(id) on delete cascade,
  address       text,
  ecocash_phone text,
  bank_name     text,
  bank_account  text,
  updated_at    timestamptz not null default now()
);
alter table public.seller_private enable row level security;
revoke all on public.seller_private from anon;
grant select, insert, update on public.seller_private to authenticated;
grant all on public.seller_private to service_role;

drop policy if exists "Owner manages their private seller details" on public.seller_private;
create policy "Owner manages their private seller details"
  on public.seller_private for all
  using (exists (select 1 from public.sellers s where s.id = seller_id and s.user_id = auth.uid()))
  with check (exists (select 1 from public.sellers s where s.id = seller_id and s.user_id = auth.uid()));
drop policy if exists "Admin can view private seller details" on public.seller_private;
create policy "Admin can view private seller details"
  on public.seller_private for select using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
  );

insert into public.seller_private (seller_id, address, ecocash_phone, bank_name, bank_account)
  select id, address, ecocash_phone, bank_name, bank_account from public.sellers
  where coalesce(address, ecocash_phone, bank_name, bank_account) is not null
on conflict (seller_id) do update set
  address       = coalesce(seller_private.address, excluded.address),
  ecocash_phone = coalesce(seller_private.ecocash_phone, excluded.ecocash_phone),
  bank_name     = coalesce(seller_private.bank_name, excluded.bank_name),
  bank_account  = coalesce(seller_private.bank_account, excluded.bank_account);
update public.sellers set address = null, ecocash_phone = null, bank_name = null, bank_account = null
  where coalesce(address, ecocash_phone, bank_name, bank_account) is not null;

-- ── Migration: buyer delivery address ────────────────────────────────────────
-- Only the buyer and admins can read "profiles". Safe to run again.
alter table public.profiles
  add column if not exists address text;

-- A policy made by hand in Supabase let every signed-in user read every
-- profile, including phone numbers and addresses. Users read their own row
-- and admins read all through the policies above; nothing else needs it.
drop policy if exists "Authenticated users can read all profiles" on public.profiles;

-- ── Migration: admins see every order ───────────────────────────────────────
-- The admin dashboard lists every order, what was bought and any dispute, and
-- settles disputes. Without these, admins only reach their own orders. Safe to run again.
drop policy if exists "Admin can view all orders" on public.orders;
create policy "Admin can view all orders"
  on public.orders for select using (public.is_admin());
drop policy if exists "Admin can update orders" on public.orders;
create policy "Admin can update orders"
  on public.orders for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admin can view all order items" on public.order_items;
create policy "Admin can view all order items"
  on public.order_items for select using (public.is_admin());
-- Same names as the dispute policies already on the live database, so this replaces them
drop policy if exists "Admins can view all disputes" on public.disputes;
create policy "Admins can view all disputes"
  on public.disputes for select using (public.is_admin());
drop policy if exists "Admins can update any dispute" on public.disputes;
create policy "Admins can update any dispute"
  on public.disputes for update using (public.is_admin()) with check (public.is_admin());

-- ── Migration: settling disputes ─────────────────────────────────────────────
-- The dashboard settles a dispute for the buyer (refund) or for the seller
-- (payment released). The old check only allowed "resolved", so settling failed.
-- "resolved" stays allowed for any old rows. Safe to run again.
alter table public.disputes drop constraint if exists disputes_status_check;
alter table public.disputes add constraint disputes_status_check
  check (status in ('open', 'under_review', 'resolved', 'resolved_buyer', 'resolved_seller', 'closed'));
alter table public.disputes
  add column if not exists resolved_at timestamptz;

-- ── Migration: ZiG rate ──────────────────────────────────────────────────────
-- ZiG for one US dollar, set by an admin under Payouts. Empty means shoppers
-- see the market rate. Safe to run again.
alter table public.site_settings
  add column if not exists zig_rate numeric(12,4) check (zig_rate is null or zig_rate > 0);

-- ── Migration: an email for every notification ───────────────────────────────
-- Every in-app notification is now also emailed to the person it is for, and
-- the events that had no notification get one: new orders for sellers, order
-- updates for buyers, payments released, and disputes for all three sides.
-- Each notification carries the dashboard page it is about (link), and an
-- event never notifies the same person twice (ref). Safe to run again.
--
-- Sending works like this: a new notifications row asks the site's
-- /api/notification-email to email it (pg_net). The site reads the row itself,
-- so the request only says which row.
--
-- After running this block, tell the database where the site is. Run once,
-- with your site address and the value of NOTIFY_HOOK_SECRET from Vercel.
-- Use the address the site opens on, with www if it has it (a redirect loses
-- the request) and https:// only once:
--   insert into private.email_hook (url, secret)
--   values ('https://www.msika.shop/api/notification-email', 'YOUR NOTIFY_HOOK_SECRET')
--   on conflict (id) do update set url = excluded.url, secret = excluded.secret;
--
-- If emails don't arrive, this shows what happened to the last requests:
--   select status_code, error_msg, content, created from net._http_response order by id desc limit 10;

create extension if not exists pg_net;

alter table public.notifications
  add column if not exists link text,
  add column if not exists ref text,
  add column if not exists emailed_at timestamptz;
create unique index if not exists notifications_user_ref on public.notifications (user_id, ref);

-- Where to send the emails. Not reachable from the site's API.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.email_hook (
  id      int primary key default 1 check (id = 1),
  url     text not null,
  secret  text not null
);
revoke all on private.email_hook from public, anon, authenticated;

create or replace function public.email_notification()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  hook_url text;
  hook_secret text;
begin
  select url, secret into hook_url, hook_secret from private.email_hook where id = 1;
  if hook_url is null then
    return new;
  end if;
  perform net.http_post(
    url := hook_url,
    body := jsonb_build_object('id', new.id),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-hook-secret', hook_secret)
  );
  return new;
exception when others then
  -- An email that can't be queued must never stop the notification itself
  raise warning 'email_notification: %', sqlerrm;
  return new;
end;
$$;

create or replace trigger on_notification_created_email
  after insert on public.notifications
  for each row execute procedure public.email_notification();

-- One notification, once. Only the database's own triggers can call these.
create or replace function public.add_notification(
  to_user uuid, kind text, heading text, message text, go_to text default null, dedupe text default null
) returns void language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, type, title, body, link, ref)
  values (to_user, kind, heading, message, go_to, dedupe)
  on conflict (user_id, ref) do nothing;
$$;

create or replace function public.notify_admins(
  kind text, heading text, message text, go_to text default null, dedupe text default null
) returns void language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, type, title, body, link, ref)
  select id, kind, heading, message, go_to, dedupe from public.profiles where role = 'admin'
  on conflict (user_id, ref) do nothing;
$$;

revoke execute on function public.add_notification(uuid, text, text, text, text, text) from public, anon, authenticated;
revoke execute on function public.notify_admins(text, text, text, text, text) from public, anon, authenticated;

-- The short order number people see (#1A2B3C4D)
create or replace function public.order_no(order_id uuid)
returns text language sql immutable as $$ select '#' || upper(left(order_id::text, 8)) $$;

-- Who sells something in an order
create or replace function public.order_seller_ids(the_order uuid)
returns setof uuid language sql stable security definer set search_path = public as $$
  select distinct s.user_id
  from public.order_items oi
  join public.products p on p.id = oi.product_id
  join public.sellers s on s.id = p.seller_id
  where oi.order_id = the_order;
$$;
revoke execute on function public.order_seller_ids(uuid) from public, anon, authenticated;

-- Quotes: the seller hears about a request, the buyer about the answer
create or replace function public.handle_new_quotation()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  seller_user_id uuid;
begin
  if new.product_id is null then
    return new;
  end if;
  select s.user_id into seller_user_id
  from public.products p join public.sellers s on s.id = p.seller_id
  where p.id = new.product_id;
  if seller_user_id is not null then
    perform public.add_notification(seller_user_id, 'quotation', 'New quote request',
      new.buyer_name || ' asked for a price on "' || new.product_name || '" (quantity ' || coalesce(new.quantity, 1) || '). Reply from your dashboard.',
      '/seller-dashboard?tab=quotations', 'quote:' || new.id);
  end if;
  return new;
end;
$$;

create or replace function public.handle_quotation_status_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is not distinct from old.status then
    return new;
  end if;
  if new.status = 'declined' then
    perform public.add_notification(new.buyer_id, 'quotation', 'Quote declined',
      'The seller can''t take on your request for "' || new.product_name || '" this time.',
      '/dashboard?tab=quotes', 'quote:' || new.id || ':declined');
  elsif new.status = 'accepted' then
    perform public.add_notification(new.buyer_id, 'quotation', 'Quote accepted',
      'The seller accepted your request for "' || new.product_name || '".',
      '/dashboard?tab=quotes', 'quote:' || new.id || ':accepted');
  elsif new.status = 'replied' then
    perform public.add_notification(new.buyer_id, 'quotation', 'The seller replied',
      'The seller answered your request for a price on "' || new.product_name || '".',
      '/dashboard?tab=quotes', 'quote:' || new.id || ':replied');
  end if;
  return new;
end;
$$;

-- Shop applications: the admins hear about every one, the applicant hears it arrived
create or replace function public.handle_new_seller_application()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  ref_no text := coalesce(new.reference_no, new.id::text);
begin
  if new.user_id = '00000000-0000-0000-0000-000000000000' then
    return new;
  end if;

  if new.status = 'approved' then
    update public.profiles set role = 'seller' where id = new.user_id and role = 'buyer';
    perform public.add_notification(new.user_id, 'system', 'Your shop is live',
      '"' || new.business_name || '" is approved and live on Msika. Add your products to start selling.',
      '/seller-dashboard?tab=products', 'seller:' || new.id || ':approved');
    perform public.notify_admins('system', 'New shop approved automatically',
      new.business_name || ' joined Msika and was approved automatically (' || ref_no || ').',
      '/admin-dashboard?tab=stores', 'seller:' || new.id || ':new');
  else
    perform public.add_notification(new.user_id, 'system', 'We''ve got your shop application',
      'Thanks for applying to sell on Msika. We''re checking "' || new.business_name || '" (' || ref_no || ') and will let you know within 1 to 2 business days.',
      '/seller-dashboard', 'seller:' || new.id || ':received');
    perform public.notify_admins('system', 'New shop waiting for review',
      new.business_name || ' applied to sell on Msika (' || ref_no || '). Check their details and approve or reject the shop.',
      '/admin-dashboard?tab=stores', 'seller:' || new.id || ':new');
  end if;
  return new;
end;
$$;

create or replace function public.handle_seller_status_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is not distinct from old.status then
    return new;
  end if;
  if new.status = 'approved' then
    perform public.add_notification(new.user_id, 'system', 'Your shop is approved',
      '"' || new.business_name || '" is approved and live on Msika. Add your products to start selling.',
      '/seller-dashboard?tab=products', 'seller:' || new.id || ':approved');
  elsif new.status = 'rejected' then
    perform public.add_notification(new.user_id, 'system', 'About your shop application',
      'We couldn''t approve "' || new.business_name || '" this time.'
        || case when coalesce(new.review_notes, '') <> '' then ' Reason: ' || new.review_notes else '' end,
      '/seller-dashboard', 'seller:' || new.id || ':rejected:' || extract(epoch from now())::bigint);
  elsif new.status = 'suspended' then
    perform public.add_notification(new.user_id, 'system', 'Your shop is paused',
      '"' || new.business_name || '" is hidden from buyers for now. Contact Msika to find out more.',
      '/seller-dashboard', 'seller:' || new.id || ':suspended:' || extract(epoch from now())::bigint);
  end if;
  return new;
end;
$$;

-- Contact page messages
create or replace function public.handle_new_enquiry()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.notify_admins('system', 'New enquiry',
    new.name || ' sent a message about ' || lower(new.topic) || '.',
    '/admin-dashboard?tab=enquiries', 'enquiry:' || new.id);
  return new;
end;
$$;

-- Orders: the buyer hears it was placed, each seller hears they have an order
create or replace function public.handle_new_order()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.add_notification(new.buyer_id, 'order', 'We''ve got your order',
    'Your order ' || public.order_no(new.id) || ' for $' || to_char(new.total, 'FM999999990.00') || ' is placed. Msika holds your payment until you get your order.',
    '/dashboard?tab=orders', 'order:' || new.id || ':placed');
  return new;
end;
$$;

create or replace trigger on_order_created
  after insert on public.orders
  for each row execute procedure public.handle_new_order();

create or replace function public.handle_new_order_item()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  seller_user_id uuid;
  buyer text;
begin
  select s.user_id into seller_user_id
  from public.products p join public.sellers s on s.id = p.seller_id
  where p.id = new.product_id;
  if seller_user_id is null then
    return new;
  end if;
  select coalesce(nullif(o.name, ''), 'A buyer') into buyer from public.orders o where o.id = new.order_id;
  perform public.add_notification(seller_user_id, 'order', 'New order',
    buyer || ' ordered ' || new.quantity || ' × ' || new.product_name || ' (order ' || public.order_no(new.order_id) || '). Accept it once the payment shows.',
    '/seller-dashboard?tab=orders', 'order:' || new.order_id || ':new');
  return new;
end;
$$;

create or replace trigger on_order_item_created
  after insert on public.order_items
  for each row execute procedure public.handle_new_order_item();

-- Orders moving along
create or replace function public.handle_order_status_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  order_ref text := public.order_no(new.id);
  seller uuid;
begin
  if new.escrow_status is distinct from old.escrow_status then
    if new.escrow_status = 'payment_confirmed' then
      perform public.add_notification(new.buyer_id, 'order', 'Payment received',
        'We''ve got your payment for order ' || order_ref || '. Msika holds it until you get your order.',
        '/dashboard?tab=orders', 'order:' || new.id || ':paid');
      for seller in select public.order_seller_ids(new.id) loop
        perform public.add_notification(seller, 'order', 'Order paid: accept it',
          'The buyer paid for order ' || order_ref || '. Accept it and get it ready to send.',
          '/seller-dashboard?tab=orders', 'order:' || new.id || ':paid');
      end loop;
    elsif new.escrow_status = 'funds_held' then
      perform public.add_notification(new.buyer_id, 'order', 'Your order is being packed',
        'The seller accepted order ' || order_ref || ' and is getting it ready.',
        '/dashboard?tab=orders', 'order:' || new.id || ':accepted');
    elsif new.escrow_status = 'in_transit' then
      perform public.add_notification(new.buyer_id, 'order', 'Your order is on its way',
        'Order ' || order_ref || ' has been sent'
          || case when coalesce(new.tracking_number, '') <> '' then ' (tracking number ' || new.tracking_number || ')' else '' end
          || '. Confirm it in your dashboard when it arrives.',
        '/dashboard?tab=orders', 'order:' || new.id || ':sent');
    elsif new.escrow_status = 'delivery_confirmed' then
      for seller in select public.order_seller_ids(new.id) loop
        perform public.add_notification(seller, 'order', 'Order delivered',
          'Order ' || order_ref || ' was delivered. Your payment is on its way.',
          '/seller-dashboard?tab=orders', 'order:' || new.id || ':delivered');
      end loop;
    elsif new.escrow_status = 'released' then
      perform public.add_notification(new.buyer_id, 'order', 'Order complete',
        'Order ' || order_ref || ' is complete and the seller has been paid. Thank you for shopping on Msika.',
        '/dashboard?tab=orders', 'order:' || new.id || ':released');
      for seller in select public.order_seller_ids(new.id) loop
        perform public.add_notification(seller, 'order', 'You''ve been paid',
          'The payment for order ' || order_ref || ' has been released to you.',
          '/seller-dashboard?tab=payments', 'order:' || new.id || ':released');
      end loop;
    end if;
  end if;

  if new.status is distinct from old.status and new.status = 'cancelled' then
    for seller in select public.order_seller_ids(new.id) loop
      perform public.add_notification(seller, 'order', 'Order cancelled',
        'The buyer cancelled order ' || order_ref || '. Don''t send it.',
        '/seller-dashboard?tab=orders', 'order:' || new.id || ':cancelled');
    end loop;
  end if;
  return new;
end;
$$;

create or replace trigger on_order_status_changed
  after update on public.orders
  for each row execute procedure public.handle_order_status_change();

-- Disputes: the admins and the seller hear about a problem, both sides hear the decision
create or replace function public.handle_new_dispute()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  order_ref text := public.order_no(new.order_id);
  seller uuid;
begin
  perform public.add_notification(new.buyer_id, 'order', 'We''ve got your report',
    'Thanks for telling us about the problem with order ' || order_ref || '. Msika is holding the payment while we look into it.',
    '/dashboard?tab=orders', 'dispute:' || new.id || ':opened');
  for seller in select public.order_seller_ids(new.order_id) loop
    perform public.add_notification(seller, 'order', 'A buyer reported a problem',
      'The buyer reported a problem with order ' || order_ref || ': ' || new.reason || '. The payment is on hold until Msika decides.',
      '/seller-dashboard?tab=orders', 'dispute:' || new.id || ':opened');
  end loop;
  perform public.notify_admins('order', 'New dispute',
    'A buyer reported a problem with order ' || order_ref || ': ' || new.reason || '. The payment is held until you decide.',
    '/admin-dashboard?tab=disputes', 'dispute:' || new.id || ':opened');
  return new;
end;
$$;

create or replace trigger on_dispute_created
  after insert on public.disputes
  for each row execute procedure public.handle_new_dispute();

create or replace function public.handle_dispute_status_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  order_ref text := public.order_no(new.order_id);
  seller uuid;
begin
  if new.status is not distinct from old.status then
    return new;
  end if;
  if new.status = 'resolved_buyer' then
    perform public.add_notification(new.buyer_id, 'order', 'Your refund is approved',
      'Msika settled the problem with order ' || order_ref || ' in your favour. Your money is being returned.',
      '/dashboard?tab=orders', 'dispute:' || new.id || ':settled');
    for seller in select public.order_seller_ids(new.order_id) loop
      perform public.add_notification(seller, 'order', 'Dispute settled for the buyer',
        'Msika settled the problem with order ' || order_ref || ' in the buyer''s favour, so the buyer is refunded.',
        '/seller-dashboard?tab=orders', 'dispute:' || new.id || ':settled');
    end loop;
  elsif new.status in ('resolved_seller', 'resolved', 'closed') then
    perform public.add_notification(new.buyer_id, 'order', 'Your report is closed',
      'Msika looked into the problem with order ' || order_ref || ' and closed it. Contact us if you need more help.',
      '/dashboard?tab=orders', 'dispute:' || new.id || ':settled');
    for seller in select public.order_seller_ids(new.order_id) loop
      perform public.add_notification(seller, 'order', 'Dispute closed',
        'Msika closed the problem reported on order ' || order_ref || '. Your payment is no longer on hold.',
        '/seller-dashboard?tab=orders', 'dispute:' || new.id || ':settled');
    end loop;
  end if;
  return new;
end;
$$;

create or replace trigger on_dispute_status_changed
  after update on public.disputes
  for each row execute procedure public.handle_dispute_status_change();

-- Sellers move their own orders along: accept a paid order, then send it.
-- Nothing else, and never paying themselves. Before this, a seller's change
-- was refused by the database and lost.
create or replace function public.seller_set_order_status(p_order uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare
  current_status text;
begin
  if not exists (select 1 from public.order_seller_ids(p_order) u where u = auth.uid()) then
    raise exception 'Order not found';
  end if;
  select escrow_status into current_status from public.orders where id = p_order for update;
  if not ((current_status = 'payment_confirmed' and p_status = 'funds_held')
       or (current_status = 'funds_held' and p_status = 'in_transit')) then
    raise exception 'That step isn''t next for this order';
  end if;
  update public.orders
     set escrow_status = p_status,
         status = case when p_status = 'in_transit' then 'in_transit' else 'confirmed' end
   where id = p_order;
end;
$$;
revoke execute on function public.seller_set_order_status(uuid, text) from public, anon;
grant execute on function public.seller_set_order_status(uuid, text) to authenticated;

-- ── Migration: orders load again ─────────────────────────────────────────────
-- The rules on orders looked in order_items, and the rules on order_items
-- looked in orders, so Postgres refused every read of either ("infinite
-- recursion detected in policy"). These two functions answer the question
-- without going through the other table's rules. Who can see what is the same
-- as before. Safe to run again.
create or replace function public.is_order_buyer(the_order uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.orders o where o.id = the_order and o.buyer_id = auth.uid());
$$;

create or replace function public.is_order_seller(the_order uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.order_items oi
    join public.products p on p.id = oi.product_id
    join public.sellers s on s.id = p.seller_id
    where oi.order_id = the_order and s.user_id = auth.uid()
  );
$$;

drop policy if exists "Seller can view orders containing their products" on public.orders;
create policy "Seller can view orders containing their products"
  on public.orders for select using (public.is_order_seller(id));

drop policy if exists "Buyer can view own order items" on public.order_items;
create policy "Buyer can view own order items"
  on public.order_items for select using (public.is_order_buyer(order_id));

drop policy if exists "System can insert order items" on public.order_items;
create policy "System can insert order items"
  on public.order_items for insert with check (public.is_order_buyer(order_id));
