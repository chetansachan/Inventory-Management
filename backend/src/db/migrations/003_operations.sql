-- Up Migration

create table purchase_orders (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references suppliers(id) on delete restrict,
  warehouse_id uuid not null references warehouses(id) on delete restrict,
  status text not null default 'draft'
    check (status in ('draft', 'submitted', 'partially_received', 'received', 'cancelled')),
  expected_at timestamptz,
  notes text,
  version integer not null default 1,
  created_by uuid references users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index purchase_orders_status_idx on purchase_orders (status, created_at desc);
create index purchase_orders_supplier_idx on purchase_orders (supplier_id);
create trigger purchase_orders_set_updated_at before update on purchase_orders
  for each row execute function set_updated_at();

create table purchase_order_lines (
  id uuid primary key default gen_random_uuid(),
  purchase_order_id uuid not null references purchase_orders(id) on delete cascade,
  variant_id uuid not null references product_variants(id) on delete restrict,
  quantity_ordered integer not null check (quantity_ordered > 0),
  quantity_received integer not null default 0,
  unit_cost_cents integer not null check (unit_cost_cents >= 0),
  constraint purchase_order_lines_received_bounds
    check (quantity_received >= 0 and quantity_received <= quantity_ordered),
  constraint purchase_order_lines_variant_unique unique (purchase_order_id, variant_id)
);
create index purchase_order_lines_po_idx on purchase_order_lines (purchase_order_id);

create table low_stock_alerts (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references product_variants(id) on delete restrict,
  warehouse_id uuid not null references warehouses(id) on delete restrict,
  quantity_at_trigger integer not null,
  threshold integer not null,
  status text not null default 'open'
    check (status in ('open', 'acknowledged', 'resolved')),
  created_at timestamptz not null default now(),
  acknowledged_by uuid references users(id) on delete restrict,
  acknowledged_at timestamptz,
  resolved_at timestamptz
);
-- only one live alert per variant/warehouse, no matter how many movements race
create unique index low_stock_alerts_one_open_idx
  on low_stock_alerts (variant_id, warehouse_id)
  where status = 'open';
create index low_stock_alerts_status_idx on low_stock_alerts (status, created_at desc);

create table audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references users(id) on delete restrict,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  before jsonb,
  after jsonb,
  request_id text,
  ip text,
  created_at timestamptz not null default now()
);
create index audit_logs_entity_idx on audit_logs (entity_type, entity_id, created_at desc);
create index audit_logs_created_at_idx on audit_logs (created_at desc, id desc);

create table idempotency_keys (
  actor_id uuid not null references users(id) on delete cascade,
  key text not null,
  request_hash text not null,
  status_code integer,
  response jsonb,
  created_at timestamptz not null default now(),
  primary key (actor_id, key)
);
create index idempotency_keys_created_at_idx on idempotency_keys (created_at);

-- Transactional outbox: alerts are queued in the same transaction that creates them.
create table outbox_messages (
  id uuid primary key default gen_random_uuid(),
  topic text not null,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'pending'
    check (status in ('pending', 'sent', 'failed')),
  attempts integer not null default 0,
  available_at timestamptz not null default now(),
  error text,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);
create index outbox_messages_pending_idx on outbox_messages (status, available_at);

-- Nobody gets to rewrite or erase the ledger through the app role.
revoke update, delete, truncate on stock_movements from public;

-- Down Migration

drop table if exists outbox_messages;
drop table if exists idempotency_keys;
drop table if exists audit_logs;
drop table if exists low_stock_alerts;
drop table if exists purchase_order_lines;
drop table if exists purchase_orders;
