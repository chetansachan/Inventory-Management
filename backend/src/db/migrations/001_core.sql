-- Up Migration

create or replace function set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create table users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  password_hash text not null,
  role text not null default 'staff' check (role in ('staff', 'manager', 'admin')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger users_set_updated_at before update on users
  for each row execute function set_updated_at();

create table refresh_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  replaced_by uuid references refresh_tokens(id) on delete set null,
  user_agent text,
  ip text,
  created_at timestamptz not null default now()
);
create index refresh_tokens_user_idx on refresh_tokens (user_id);

create table categories (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references categories(id) on delete restrict,
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint categories_not_self_parent check (parent_id is null or parent_id <> id)
);
create unique index categories_parent_name_idx on categories (coalesce(parent_id, '00000000-0000-0000-0000-000000000000'::uuid), name);
create trigger categories_set_updated_at before update on categories
  for each row execute function set_updated_at();

create table products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  category_id uuid references categories(id) on delete restrict,
  active boolean not null default true,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_category_idx on products (category_id);
create index products_active_name_idx on products (active, name);
create trigger products_set_updated_at before update on products
  for each row execute function set_updated_at();

create table product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete restrict,
  sku text not null unique,
  attributes jsonb not null default '{}'::jsonb,
  barcode text unique,
  unit_cost_cents integer not null default 0 check (unit_cost_cents >= 0),
  reorder_level integer not null default 0 check (reorder_level >= 0),
  active boolean not null default true,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint product_variants_attributes_object check (jsonb_typeof(attributes) = 'object')
);
create index product_variants_product_idx on product_variants (product_id);
create trigger product_variants_set_updated_at before update on product_variants
  for each row execute function set_updated_at();

create table warehouses (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  address text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger warehouses_set_updated_at before update on warehouses
  for each row execute function set_updated_at();

create table suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text,
  phone text,
  address text,
  notes text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index suppliers_active_name_idx on suppliers (active, name);
create trigger suppliers_set_updated_at before update on suppliers
  for each row execute function set_updated_at();

-- Down Migration

drop table if exists suppliers;
drop table if exists warehouses;
drop table if exists product_variants;
drop table if exists products;
drop table if exists categories;
drop table if exists refresh_tokens;
drop table if exists users;
drop function if exists set_updated_at();
