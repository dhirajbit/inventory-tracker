-- Store Room · Resort Inventory schema (Supabase / Postgres)
-- Single-admin app: every table is readable/writable only by an authenticated user.
-- Sign-ups are disabled at the project level, so the only authenticated user is the admin.

create table if not exists public.categories (
  id text primary key,
  name text not null,
  parent_id text references public.categories(id) on delete cascade,
  icon text,
  color text not null default '#2f7d5b',
  image text,
  description text,
  created_at bigint not null
);

create table if not exists public.labels (
  id text primary key,
  name text not null,
  color text not null default '#2f7d5b',
  icon text,
  image text,
  created_at bigint not null
);

create table if not exists public.suppliers (
  id text primary key,
  name text not null,
  contact_person text,
  phone text,
  email text,
  gstin text,
  address text,
  notes text,
  created_at bigint not null
);

create table if not exists public.items (
  id text primary key,
  name text not null,
  sku text,
  category_id text not null references public.categories(id) on delete restrict,
  label_ids text[] not null default '{}',
  unit text not null,
  location text not null,
  current_stock double precision not null default 0,
  avg_cost double precision not null default 0,
  reorder_level double precision not null default 0,
  par_level double precision not null default 0,
  gst_rate double precision not null default 0,
  hsn text,
  supplier_id text references public.suppliers(id) on delete set null,
  perishable boolean not null default false,
  shelf_life_days integer,
  image text,
  notes text,
  active boolean not null default true,
  created_at bigint not null,
  updated_at bigint not null
);
create index if not exists items_category_idx on public.items(category_id);

create table if not exists public.transactions (
  id text primary key,
  item_id text not null references public.items(id) on delete cascade,
  type text not null check (type in ('purchase','issue','wastage','adjustment','return')),
  qty double precision not null,
  unit_cost double precision not null default 0,
  gst_rate double precision not null default 0,
  total double precision not null default 0,
  gst_amount double precision not null default 0,
  date bigint not null,
  department text,
  supplier_id text references public.suppliers(id) on delete set null,
  invoice_no text,
  expiry_date bigint,
  reason text,
  note text,
  created_at bigint not null
);
create index if not exists tx_item_idx on public.transactions(item_id, date);
create index if not exists tx_date_idx on public.transactions(date);

create table if not exists public.settings (
  id text primary key default 'app',
  resort_name text not null default 'Four Elements, Karjat',
  departments text[] not null default '{}',
  locations text[] not null default '{}',
  expiry_alert_days integer not null default 7,
  seeded boolean not null default false
);

-- ---------- RLS: authenticated admin only ----------
do $$
declare t text;
begin
  foreach t in array array['categories','labels','suppliers','items','transactions','settings'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists admin_all on public.%I', t);
    execute format('create policy admin_all on public.%I for all to authenticated using (true) with check (true)', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;

-- ---------- Stock movement: atomic insert + stock / weighted-avg-cost update ----------
create or replace function public.record_transaction(p jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  it public.items%rowtype;
  v_type text := p->>'type';
  v_qty double precision := (p->>'qty')::double precision;
  v_unit_cost double precision;
  v_gst double precision;
  v_total double precision;
  v_gst_amt double precision;
  v_delta double precision;
  v_prev double precision;
  v_avg double precision;
  v_now bigint := (extract(epoch from now()) * 1000)::bigint;
  tx public.transactions%rowtype;
begin
  select * into it from public.items where id = p->>'item_id' for update;
  if not found then raise exception 'Item not found'; end if;

  v_unit_cost := case when v_type = 'purchase' then coalesce((p->>'unit_cost')::double precision, it.avg_cost) else it.avg_cost end;
  v_gst := coalesce((p->>'gst_rate')::double precision, it.gst_rate);
  v_total := abs(v_qty) * v_unit_cost;
  v_gst_amt := case when v_type = 'purchase' then v_total * v_gst / 100 else 0 end;
  v_delta := case v_type when 'purchase' then v_qty when 'adjustment' then v_qty else -v_qty end;

  v_avg := it.avg_cost;
  if v_type = 'purchase' and v_qty > 0 then
    v_prev := greatest(it.current_stock, 0);
    v_avg := (v_prev * it.avg_cost + v_total) / (v_prev + v_qty);
  end if;

  insert into public.transactions (id, item_id, type, qty, unit_cost, gst_rate, total, gst_amount, date, department,
    supplier_id, invoice_no, expiry_date, reason, note, created_at)
  values (p->>'id', it.id, v_type, v_qty, v_unit_cost, v_gst, v_total, v_gst_amt, (p->>'date')::bigint, p->>'department',
    nullif(p->>'supplier_id', ''), p->>'invoice_no', (p->>'expiry_date')::bigint, p->>'reason', p->>'note', v_now)
  returning * into tx;

  update public.items
     set current_stock = round((current_stock + v_delta)::numeric, 3)::double precision,
         avg_cost = round(v_avg::numeric, 4)::double precision,
         updated_at = v_now
   where id = it.id
  returning * into it;

  return jsonb_build_object('tx', to_jsonb(tx), 'item', to_jsonb(it));
end $$;

create or replace function public.delete_transaction(p_id text)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  tx public.transactions%rowtype;
  it public.items%rowtype;
  v_delta double precision;
begin
  select * into tx from public.transactions where id = p_id;
  if not found then return null; end if;
  v_delta := case tx.type when 'purchase' then tx.qty when 'adjustment' then tx.qty else -tx.qty end;
  delete from public.transactions where id = p_id;
  update public.items
     set current_stock = round((current_stock - v_delta)::numeric, 3)::double precision,
         updated_at = (extract(epoch from now()) * 1000)::bigint
   where id = tx.item_id
  returning * into it;
  return to_jsonb(it);
end $$;

create or replace function public.delete_label(p_id text)
returns void
language sql
security invoker
set search_path = public
as $$
  update public.items set label_ids = array_remove(label_ids, p_id) where p_id = any(label_ids);
  delete from public.labels where id = p_id;
$$;

-- keep_taxonomy=true: wipe items/suppliers/history only. false: wipe everything.
create or replace function public.reset_data(keep_taxonomy boolean)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  delete from public.transactions where true;
  delete from public.items where true;
  delete from public.suppliers where true;
  if not keep_taxonomy then
    delete from public.categories where true;
    delete from public.labels where true;
    delete from public.settings where true;
  end if;
end $$;

revoke all on function public.record_transaction(jsonb) from anon, public;
revoke all on function public.delete_transaction(text) from anon, public;
revoke all on function public.delete_label(text) from anon, public;
revoke all on function public.reset_data(boolean) from anon, public;
grant execute on function public.record_transaction(jsonb) to authenticated;
grant execute on function public.delete_transaction(text) to authenticated;
grant execute on function public.delete_label(text) to authenticated;
grant execute on function public.reset_data(boolean) to authenticated;
