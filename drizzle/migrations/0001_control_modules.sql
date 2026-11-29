insert into public.default_role_permissions (role_key, module, action)
select 'owner', m, a
from unnest(array['operations','staff','inventory','finance','reports','audit','alerts','settings','users','roles']) m,
     unnest(array['view','create','edit','delete','approve','export']) a
union all select 'owner','dashboard','view';

insert into public.default_role_permissions (role_key, module, action)
select v.role_key, v.module, a
from (values
  ('admin','dashboard','{view}'),
  ('admin','operations','{view,create,edit,delete,approve,export}'),
  ('admin','staff','{view,create,edit,delete,approve,export}'),
  ('admin','inventory','{view,create,edit,delete,approve,export}'),
  ('admin','finance','{view,create,edit}'),
  ('admin','reports','{view,export}'),
  ('admin','audit','{view}'),
  ('admin','alerts','{view,create,edit}'),
  ('admin','settings','{view,edit}'),
  ('admin','users','{view,create,edit,delete}'),
  ('admin','roles','{view}'),
  ('supervisor','dashboard','{view}'),
  ('supervisor','operations','{view,create,edit,approve,export}'),
  ('supervisor','staff','{view}'),
  ('supervisor','inventory','{view,create,edit}'),
  ('supervisor','finance','{view}'),
  ('supervisor','reports','{view}'),
  ('supervisor','audit','{view}'),
  ('supervisor','alerts','{view,edit}'),
  ('employee','dashboard','{view}'),
  ('employee','operations','{view,create}'),
  ('employee','inventory','{view,create}'),
  ('employee','alerts','{view}'),
  ('viewer','dashboard','{view}'),
  ('viewer','operations','{view}'),
  ('viewer','staff','{view}'),
  ('viewer','inventory','{view}'),
  ('viewer','finance','{view}'),
  ('viewer','reports','{view}'),
  ('viewer','audit','{view}'),
  ('viewer','alerts','{view}')
) as v(role_key, module, actions), unnest(v.actions::text[]) as a;

create table public.branches (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id),
  name text not null check (length(btrim(name)) between 1 and 120),
  address text,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), deleted_at timestamptz,
  unique (company_id, id)
);
create unique index branches_name_uq on public.branches (company_id, lower(name)) where deleted_at is null;

create table public.employees (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id),
  branch_id uuid,
  membership_id uuid,
  full_name text not null check (length(btrim(full_name)) between 1 and 160),
  job_title text,
  status text not null default 'active' check (status in ('active','inactive')),
  notes text,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), deleted_at timestamptz,
  unique (company_id, id),
  foreign key (company_id, branch_id) references public.branches (company_id, id),
  foreign key (company_id, membership_id) references public.memberships (company_id, id)
);
create unique index employees_membership_uq on public.employees (company_id, membership_id)
  where membership_id is not null and deleted_at is null;

create table public.operations (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id),
  branch_id uuid,
  type text not null check (length(btrim(type)) between 1 and 80),
  status text not null default 'registrada'
    check (status in ('borrador','registrada','en_revision','observada','cerrada','anulada')),
  responsible_id uuid,
  amount numeric(14,2) check (amount is null or amount >= 0),
  notes text,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), deleted_at timestamptz,
  unique (company_id, id),
  foreign key (company_id, branch_id) references public.branches (company_id, id),
  foreign key (company_id, responsible_id) references public.employees (company_id, id)
);
create index operations_company_date_idx   on public.operations (company_id, occurred_at desc);
create index operations_company_status_idx on public.operations (company_id, status);

create table public.warehouses (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id),
  branch_id uuid,
  name text not null check (length(btrim(name)) between 1 and 120),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), deleted_at timestamptz,
  unique (company_id, id),
  foreign key (company_id, branch_id) references public.branches (company_id, id)
);

create table public.items (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id),
  sku text,
  name text not null check (length(btrim(name)) between 1 and 160),
  category text,
  unit text not null default 'u',
  min_stock numeric(14,3) not null default 0 check (min_stock >= 0),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), deleted_at timestamptz,
  unique (company_id, id)
);
create unique index items_sku_uq on public.items (company_id, sku) where sku is not null and deleted_at is null;

create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id),
  item_id uuid not null,
  warehouse_id uuid not null,
  kind text not null check (kind in
    ('entrada','salida','ajuste_positivo','ajuste_negativo','transferencia_in','transferencia_out')),
  quantity numeric(14,3) not null check (quantity > 0),
  transfer_group_id uuid,
  operation_id uuid,
  reason text,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(),
  unique (company_id, id),
  foreign key (company_id, item_id) references public.items (company_id, id),
  foreign key (company_id, warehouse_id) references public.warehouses (company_id, id),
  foreign key (company_id, operation_id) references public.operations (company_id, id),
  check ((kind in ('transferencia_in','transferencia_out')) = (transfer_group_id is not null))
);
create index stock_mov_item_idx on public.stock_movements (company_id, item_id, warehouse_id);

create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id),
  name text not null check (length(btrim(name)) between 1 and 120),
  kind text not null default 'caja' check (kind in ('caja','banco','billetera','otra')),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), deleted_at timestamptz,
  unique (company_id, id)
);

create table public.financial_movements (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id),
  account_id uuid not null,
  transfer_account_id uuid,
  kind text not null check (kind in ('ingreso','egreso','transferencia')),
  amount numeric(14,2) not null check (amount > 0),
  category text,
  description text,
  operation_id uuid,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(),
  unique (company_id, id),
  foreign key (company_id, account_id) references public.accounts (company_id, id),
  foreign key (company_id, transfer_account_id) references public.accounts (company_id, id),
  foreign key (company_id, operation_id) references public.operations (company_id, id),
  check ((kind = 'transferencia') = (transfer_account_id is not null)),
  check (transfer_account_id is distinct from account_id)
);
create index fin_mov_account_idx on public.financial_movements (company_id, account_id, occurred_at desc);

create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id),
  kind text not null default 'manual',
  severity text not null default 'media' check (severity in ('baja','media','alta','critica')),
  title text not null check (length(btrim(title)) between 1 and 200),
  detail text,
  entity_type text,
  entity_id uuid,
  status text not null default 'nueva' check (status in ('nueva','vista','resuelta')),
  assigned_membership_id uuid,
  resolved_by uuid,
  resolved_at timestamptz,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(),
  unique (company_id, id),
  foreign key (company_id, assigned_membership_id) references public.memberships (company_id, id),
  check ((entity_type is null) = (entity_id is null))
);
create index alerts_company_status_idx on public.alerts (company_id, status, created_at desc);

create or replace function public.tg_guard_soft_delete() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.deleted_at is distinct from old.deleted_at and current_user = 'authenticated'
     and not public.has_permission(new.company_id, tg_argv[0], 'delete') then
    raise exception 'Sin permiso para eliminar o restaurar registros de %', tg_argv[0] using errcode = '42501';
  end if;
  return new;
end $$;

create or replace function public.tg_guard_operation_status() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user = 'authenticated' then
    if (tg_op = 'INSERT' and new.status in ('cerrada','anulada'))
       or (tg_op = 'UPDATE' and new.status is distinct from old.status
           and (new.status in ('cerrada','anulada') or old.status in ('cerrada','anulada'))) then
      if not public.has_permission(new.company_id, 'operations', 'approve') then
        raise exception 'Cerrar, anular o reabrir una operación requiere permiso de aprobación' using errcode = '42501';
      end if;
    end if;
  end if;
  return new;
end $$;

create or replace function public.tg_alert_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_company uuid;
begin
  if new.entity_type is not null then
    if new.entity_type not in ('operations','employees','items','warehouses','accounts',
                               'stock_movements','financial_movements') then
      raise exception 'Tipo de entidad no permitido: %', new.entity_type using errcode = '23514';
    end if;
    execute format('select company_id from public.%I where id = $1', new.entity_type)
      into v_company using new.entity_id;
    if v_company is distinct from new.company_id then
      raise exception 'La entidad asociada no pertenece a la empresa' using errcode = '23514';
    end if;
  end if;
  if new.status = 'resuelta' then
    if tg_op = 'INSERT' or old.status <> 'resuelta' then
      new.resolved_by := auth.uid(); new.resolved_at := now();
    else
      new.resolved_by := old.resolved_by; new.resolved_at := old.resolved_at;
    end if;
  else
    new.resolved_by := null; new.resolved_at := null;
  end if;
  return new;
end $$;

create or replace function public.stock_sign(p_kind text) returns int
language sql immutable set search_path = '' as $$
  select case when p_kind in ('entrada','ajuste_positivo','transferencia_in') then 1 else -1 end;
$$;

create or replace function public.tg_stock_alert() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_qty numeric; v_min numeric; v_name text;
begin
  if public.stock_sign(new.kind) > 0 then return null; end if;
  select min_stock, name into v_min, v_name from public.items
    where id = new.item_id and company_id = new.company_id;
  select coalesce(sum(m.quantity * public.stock_sign(m.kind)), 0) into v_qty
    from public.stock_movements m where m.company_id = new.company_id and m.item_id = new.item_id;
  if (v_qty < 0 or (v_min > 0 and v_qty <= v_min))
     and not exists (select 1 from public.alerts a where a.company_id = new.company_id
       and a.kind = 'stock_bajo' and a.entity_type = 'items' and a.entity_id = new.item_id
       and a.status <> 'resuelta') then
    insert into public.alerts (company_id, kind, severity, title, detail, entity_type, entity_id)
    values (new.company_id, 'stock_bajo', case when v_qty < 0 then 'alta' else 'media' end,
      'Stock bajo: ' || v_name,
      'Stock total actual: ' || v_qty || ' (mínimo configurado: ' || v_min || ')',
      'items', new.item_id);
  end if;
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['branches','employees','operations','warehouses','items',
                           'stock_movements','accounts','financial_movements','alerts'] loop
    execute format('create trigger tg_00_integrity before insert or update on public.%I
                    for each row execute function public.tg_integrity()', t);
    execute format('create trigger tg_99_audit after insert or update or delete on public.%I
                    for each row execute function public.tg_audit()', t);
  end loop;
end $$;

create trigger tg_10_soft_delete before update on public.branches
  for each row execute function public.tg_guard_soft_delete('settings');
create trigger tg_10_soft_delete before update on public.employees
  for each row execute function public.tg_guard_soft_delete('staff');
create trigger tg_10_soft_delete before update on public.operations
  for each row execute function public.tg_guard_soft_delete('operations');
create trigger tg_10_soft_delete before update on public.warehouses
  for each row execute function public.tg_guard_soft_delete('inventory');
create trigger tg_10_soft_delete before update on public.items
  for each row execute function public.tg_guard_soft_delete('inventory');
create trigger tg_10_soft_delete before update on public.accounts
  for each row execute function public.tg_guard_soft_delete('finance');

create trigger tg_10_operation_status before insert or update on public.operations
  for each row execute function public.tg_guard_operation_status();
create trigger tg_10_alert_guard before insert or update on public.alerts
  for each row execute function public.tg_alert_guard();
create trigger tg_50_stock_alert after insert on public.stock_movements
  for each row execute function public.tg_stock_alert();

alter table public.branches            enable row level security;
alter table public.employees           enable row level security;
alter table public.operations          enable row level security;
alter table public.warehouses          enable row level security;
alter table public.items               enable row level security;
alter table public.stock_movements     enable row level security;
alter table public.accounts            enable row level security;
alter table public.financial_movements enable row level security;
alter table public.alerts              enable row level security;

create policy branches_select on public.branches for select to authenticated using (public.is_member(company_id));
create policy branches_insert on public.branches for insert to authenticated with check (public.has_permission(company_id,'settings','create') or public.has_permission(company_id,'settings','edit'));
create policy branches_update on public.branches for update to authenticated using (public.has_permission(company_id,'settings','edit')) with check (public.has_permission(company_id,'settings','edit'));

create policy employees_select on public.employees for select to authenticated using (public.has_permission(company_id,'staff','view'));
create policy employees_insert on public.employees for insert to authenticated with check (public.has_permission(company_id,'staff','create'));
create policy employees_update on public.employees for update to authenticated using (public.has_permission(company_id,'staff','edit')) with check (public.has_permission(company_id,'staff','edit'));

create policy operations_select on public.operations for select to authenticated using (public.has_permission(company_id,'operations','view'));
create policy operations_insert on public.operations for insert to authenticated with check (public.has_permission(company_id,'operations','create'));
create policy operations_update on public.operations for update to authenticated using (public.has_permission(company_id,'operations','edit')) with check (public.has_permission(company_id,'operations','edit'));

create policy warehouses_select on public.warehouses for select to authenticated using (public.has_permission(company_id,'inventory','view'));
create policy warehouses_insert on public.warehouses for insert to authenticated with check (public.has_permission(company_id,'inventory','create'));
create policy warehouses_update on public.warehouses for update to authenticated using (public.has_permission(company_id,'inventory','edit')) with check (public.has_permission(company_id,'inventory','edit'));

create policy items_select on public.items for select to authenticated using (public.has_permission(company_id,'inventory','view'));
create policy items_insert on public.items for insert to authenticated with check (public.has_permission(company_id,'inventory','create'));
create policy items_update on public.items for update to authenticated using (public.has_permission(company_id,'inventory','edit')) with check (public.has_permission(company_id,'inventory','edit'));

create policy stockmov_select on public.stock_movements for select to authenticated using (public.has_permission(company_id,'inventory','view'));
create policy stockmov_insert on public.stock_movements for insert to authenticated with check (public.has_permission(company_id,'inventory','create'));

create policy accounts_select on public.accounts for select to authenticated using (public.has_permission(company_id,'finance','view'));
create policy accounts_insert on public.accounts for insert to authenticated with check (public.has_permission(company_id,'finance','create'));
create policy accounts_update on public.accounts for update to authenticated using (public.has_permission(company_id,'finance','edit')) with check (public.has_permission(company_id,'finance','edit'));

create policy finmov_select on public.financial_movements for select to authenticated using (public.has_permission(company_id,'finance','view'));
create policy finmov_insert on public.financial_movements for insert to authenticated with check (public.has_permission(company_id,'finance','create'));

create policy alerts_select on public.alerts for select to authenticated using (public.has_permission(company_id,'alerts','view'));
create policy alerts_insert on public.alerts for insert to authenticated with check (public.has_permission(company_id,'alerts','create'));
create policy alerts_update on public.alerts for update to authenticated using (public.has_permission(company_id,'alerts','edit')) with check (public.has_permission(company_id,'alerts','edit'));

create view public.stock_levels with (security_invoker = true) as
select company_id, item_id, warehouse_id,
       sum(quantity * public.stock_sign(kind)) as qty
from public.stock_movements
group by company_id, item_id, warehouse_id;

create view public.item_stock with (security_invoker = true) as
select i.company_id, i.id as item_id, i.sku, i.name, i.category, i.unit, i.min_stock,
       coalesce(sum(m.quantity * public.stock_sign(m.kind)), 0) as qty
from public.items i
left join public.stock_movements m on m.company_id = i.company_id and m.item_id = i.id
where i.deleted_at is null
group by i.company_id, i.id, i.sku, i.name, i.category, i.unit, i.min_stock;

create view public.account_balances with (security_invoker = true) as
with flows as (
  select company_id, account_id, case when kind = 'ingreso' then amount else -amount end as delta
  from public.financial_movements
  union all
  select company_id, transfer_account_id, amount
  from public.financial_movements where kind = 'transferencia'
)
select a.company_id, a.id as account_id, a.name, a.kind, coalesce(sum(f.delta), 0) as balance
from public.accounts a
left join flows f on f.company_id = a.company_id and f.account_id = a.id
where a.deleted_at is null
group by a.company_id, a.id, a.name, a.kind;

create view public.staff_directory with (security_invoker = false) as
select e.id, e.company_id, e.branch_id, e.full_name, e.job_title
from public.employees e
where e.deleted_at is null and e.status = 'active' and public.is_member(e.company_id);

revoke all on public.branches, public.employees, public.operations, public.warehouses, public.items,
  public.stock_movements, public.accounts, public.financial_movements, public.alerts,
  public.stock_levels, public.item_stock, public.account_balances, public.staff_directory
  from anon, authenticated;

grant select, insert, update on public.branches, public.employees, public.operations,
  public.warehouses, public.items, public.accounts, public.alerts to authenticated;
grant select, insert on public.stock_movements, public.financial_movements to authenticated;
grant select on public.stock_levels, public.item_stock, public.account_balances,
  public.staff_directory to authenticated;
grant all on public.branches, public.employees, public.operations, public.warehouses, public.items,
  public.stock_movements, public.accounts, public.financial_movements, public.alerts to service_role;
grant select on public.stock_levels, public.item_stock, public.account_balances,
  public.staff_directory to service_role;

revoke all on function public.stock_sign(text) from public, anon;
grant execute on function public.stock_sign(text) to authenticated;

insert into public.role_permissions (company_id, role_id, module, action)
select r.company_id, r.id, d.module, d.action
from public.roles r join public.default_role_permissions d on d.role_key = r.key
on conflict do nothing;