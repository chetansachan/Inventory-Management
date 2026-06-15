-- Up Migration

-- The ledger. Append-only: every quantity change in the system is a row here.
create table stock_movements (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references product_variants(id) on delete restrict,
  warehouse_id uuid not null references warehouses(id) on delete restrict,
  quantity_delta integer not null,
  type text not null,
  transfer_id uuid,
  reference_type text,
  reference_id uuid,
  reason text,
  idempotency_key text,
  created_by uuid references users(id) on delete restrict,
  created_at timestamptz not null default now(),

  constraint stock_movements_delta_nonzero check (quantity_delta <> 0),
  constraint stock_movements_type_valid check (
    type in ('RECEIPT', 'SHIPMENT', 'TRANSFER_OUT', 'TRANSFER_IN', 'ADJUSTMENT')
  ),
  -- transfers always come in pairs that share a transfer_id
  constraint stock_movements_transfer_pair check (
    (type in ('TRANSFER_OUT', 'TRANSFER_IN') and transfer_id is not null)
    or (type not in ('TRANSFER_OUT', 'TRANSFER_IN') and transfer_id is null)
  ),
  -- the sign of the delta is dictated by the movement type
  constraint stock_movements_sign check (
    (type in ('RECEIPT', 'TRANSFER_IN') and quantity_delta > 0)
    or (type in ('SHIPMENT', 'TRANSFER_OUT') and quantity_delta < 0)
    or (type = 'ADJUSTMENT')
  )
);

create unique index stock_movements_idempotency_key_idx
  on stock_movements (idempotency_key)
  where idempotency_key is not null;
create index stock_movements_ledger_idx
  on stock_movements (variant_id, warehouse_id, created_at);
create index stock_movements_keyset_idx
  on stock_movements (created_at desc, id desc);
create index stock_movements_transfer_idx
  on stock_movements (transfer_id)
  where transfer_id is not null;

-- Cached balance, maintained in the same transaction as the ledger insert.
create table stock_levels (
  variant_id uuid not null references product_variants(id) on delete restrict,
  warehouse_id uuid not null references warehouses(id) on delete restrict,
  quantity integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (variant_id, warehouse_id),
  constraint stock_levels_non_negative check (quantity >= 0)
);
create index stock_levels_warehouse_idx on stock_levels (warehouse_id);

-- Defense in depth: even a bug (or a manual UPDATE) cannot rewrite history.
create or replace function forbid_ledger_mutation() returns trigger
language plpgsql as $$
begin
  raise exception 'stock_movements is append-only; write a compensating ADJUSTMENT instead'
    using errcode = '42501';
end;
$$;

create trigger stock_movements_append_only
  before update or delete on stock_movements
  for each row execute function forbid_ledger_mutation();

-- The truth, derived from the ledger. stock_levels must always match this.
create or replace view stock_ledger_totals as
  select variant_id,
         warehouse_id,
         sum(quantity_delta)::integer as quantity,
         max(created_at) as last_movement_at
  from stock_movements
  group by variant_id, warehouse_id;

-- Down Migration

drop view if exists stock_ledger_totals;
drop trigger if exists stock_movements_append_only on stock_movements;
drop function if exists forbid_ledger_mutation();
drop table if exists stock_levels;
drop table if exists stock_movements;
