alter default privileges in schema public revoke all on tables from anon;

create table public.companies (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(btrim(name)) between 2 and 120),
  tax_id      text,
  timezone    text not null default 'America/Argentina/Mendoza',
  currency    text not null default 'ARS' check (length(currency) = 3),
  status      text not null default 'active' check (status in ('active','suspended','archived')),
  created_at  timestamptz not null default now(),
  created_by  uuid,
  updated_at  timestamptz not null default now()
);

create table public.profiles (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  email       text,
  full_name   text,
  created_at  timestamptz not null default now()
);

create table public.roles (
  id          uuid primary key default gen_random_uuid(),
  company_id  uuid not null references public.companies(id),
  key         text check (key in ('owner','admin','supervisor','employee','viewer')),
  name        text not null check (length(btrim(name)) between 1 and 60),
  description text,
  is_system   boolean not null default false,
  created_at  timestamptz not null default now(),
  created_by  uuid,
  updated_at  timestamptz not null default now(),
  unique (company_id, id),
  unique (company_id, name),
  check (is_system = (key is not null))
);
create unique index roles_company_key_uq on public.roles (company_id, key) where key is not null;

create table public.role_permissions (
  company_id  uuid not null,
  role_id     uuid not null,
  module      text not null check (module in
    ('dashboard','operations','staff','inventory','finance','reports','audit','alerts','settings','users','roles')),
  action      text not null check (action in ('view','create','edit','delete','approve','export')),
  primary key (role_id, module, action),
  foreign key (company_id, role_id) references public.roles (company_id, id) on delete cascade
);

create table public.default_role_permissions (
  role_key text not null check (role_key in ('owner','admin','supervisor','employee','viewer')),
  module   text not null,
  action   text not null,
  primary key (role_key, module, action)
);

create table public.memberships (
  id          uuid primary key default gen_random_uuid(),
  company_id  uuid not null references public.companies(id),
  user_id     uuid not null references public.profiles(user_id) on delete cascade,
  role_id     uuid not null,
  status      text not null default 'active' check (status in ('active','suspended')),
  created_at  timestamptz not null default now(),
  created_by  uuid,
  updated_at  timestamptz not null default now(),
  unique (company_id, user_id),
  unique (company_id, id),
  foreign key (company_id, role_id) references public.roles (company_id, id)
);
create index memberships_user_idx on public.memberships (user_id);

create table public.invitations (
  id          uuid primary key default gen_random_uuid(),
  company_id  uuid not null references public.companies(id),
  email       text not null,
  role_id     uuid not null,
  token       uuid not null default gen_random_uuid() unique,
  expires_at  timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  accepted_by uuid,
  created_at  timestamptz not null default now(),
  created_by  uuid,
  updated_at  timestamptz not null default now(),
  unique (company_id, id),
  foreign key (company_id, role_id) references public.roles (company_id, id)
);
create unique index invitations_pending_uq on public.invitations (company_id, email) where accepted_at is null;

create table public.audit_log (
  id          bigint generated always as identity primary key,
  company_id  uuid not null references public.companies(id),
  user_id     uuid,
  entity_type text not null,
  entity_id   uuid,
  action      text not null check (action in ('insert','update','delete')),
  old_data    jsonb,
  new_data    jsonb,
  created_at  timestamptz not null default now()
);
create index audit_company_time_idx   on public.audit_log (company_id, created_at desc);
create index audit_company_entity_idx on public.audit_log (company_id, entity_type, entity_id);

create or replace function public.is_member(p_company uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    join public.companies c on c.id = m.company_id and c.status = 'active'
    where m.company_id = p_company and m.user_id = (select auth.uid()) and m.status = 'active');
$$;

create or replace function public.has_permission(p_company uuid, p_module text, p_action text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    join public.companies c on c.id = m.company_id and c.status = 'active'
    join public.role_permissions rp on rp.role_id = m.role_id and rp.company_id = m.company_id
    where m.company_id = p_company and m.user_id = (select auth.uid()) and m.status = 'active'
      and rp.module = p_module and rp.action = p_action);
$$;

create or replace function public.is_owner(p_company uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    join public.roles r on r.id = m.role_id and r.company_id = m.company_id
    where m.company_id = p_company and m.user_id = (select auth.uid())
      and m.status = 'active' and r.key = 'owner');
$$;

create or replace function public.shares_company(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships a
    join public.memberships b on b.company_id = a.company_id
    where a.user_id = (select auth.uid()) and a.status = 'active' and b.user_id = p_user);
$$;

create or replace function public.tg_integrity() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.updated_at := now();
    new.created_by := coalesce(auth.uid(), new.created_by);
  else
    if new.id <> old.id then raise exception 'El id no se puede modificar' using errcode = '42501'; end if;
    if new.company_id <> old.company_id then
      raise exception 'No se puede mover un registro a otra empresa' using errcode = '42501';
    end if;
    new.created_at := old.created_at;
    new.created_by := old.created_by;
    new.updated_at := now();
  end if;
  return new;
end $$;

create or replace function public.tg_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_old jsonb; v_new jsonb; v_row jsonb; v_company uuid;
begin
  if tg_op in ('UPDATE','DELETE') then v_old := to_jsonb(old) - 'token'; end if;
  if tg_op in ('INSERT','UPDATE') then v_new := to_jsonb(new) - 'token'; end if;
  if tg_op = 'UPDATE' and (v_old - 'updated_at') = (v_new - 'updated_at') then return null; end if;
  v_row := coalesce(v_new, v_old);
  v_company := case when tg_table_name = 'companies' then (v_row->>'id')::uuid
                    else (v_row->>'company_id')::uuid end;
  insert into public.audit_log (company_id, user_id, entity_type, entity_id, action, old_data, new_data)
  values (v_company, auth.uid(), tg_table_name, nullif(v_row->>'id','')::uuid, lower(tg_op), v_old, v_new);
  return null;
end $$;

create or replace function public.tg_audit_immutable() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'audit_log es de solo lectura (inmutable)' using errcode = '42501';
end $$;

create or replace function public.tg_companies_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := now(); new.updated_at := now();
    new.created_by := coalesce(auth.uid(), new.created_by);
  else
    new.id := old.id; new.created_at := old.created_at; new.created_by := old.created_by;
    new.updated_at := now();
    if new.status is distinct from old.status and current_user = 'authenticated'
       and not public.is_owner(old.id) then
      raise exception 'Solo un propietario puede cambiar el estado de la empresa' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

create or replace function public.tg_guard_role() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user = 'authenticated' then
    if tg_op = 'INSERT' and (new.is_system or new.key is not null) then
      raise exception 'Los roles de sistema no se crean manualmente' using errcode = '42501';
    elsif tg_op = 'UPDATE' and old.is_system and
      (new.key is distinct from old.key or new.is_system is distinct from old.is_system
       or new.name is distinct from old.name) then
      raise exception 'Los roles de sistema no se pueden modificar' using errcode = '42501';
    elsif tg_op = 'DELETE' and old.is_system then
      raise exception 'Los roles de sistema no se pueden eliminar' using errcode = '42501';
    end if;
  end if;
  return coalesce(new, old);
end $$;

create or replace function public.tg_guard_membership() returns trigger
language plpgsql set search_path = '' as $$
declare v_old_key text; v_new_key text; v_others int;
begin
  if current_user <> 'authenticated' then return coalesce(new, old); end if;
  if tg_op = 'INSERT' then
    raise exception 'Las membresías se crean aceptando una invitación' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and new.user_id <> old.user_id then
    raise exception 'No se puede cambiar el usuario de una membresía' using errcode = '42501';
  end if;
  if old.user_id = auth.uid() then
    raise exception 'No podés modificar ni eliminar tu propia membresía' using errcode = '42501';
  end if;
  select key into v_old_key from public.roles where id = old.role_id and company_id = old.company_id;
  if tg_op = 'UPDATE' then
    select key into v_new_key from public.roles where id = new.role_id and company_id = new.company_id;
  end if;
  if (v_old_key = 'owner' or v_new_key = 'owner') and not public.is_owner(old.company_id) then
    raise exception 'Solo un propietario puede asignar o modificar propietarios' using errcode = '42501';
  end if;
  if v_old_key = 'owner' and old.status = 'active'
     and (tg_op = 'DELETE' or new.status <> 'active' or v_new_key is distinct from 'owner') then
    select count(*) into v_others from public.memberships m
      join public.roles r on r.id = m.role_id and r.company_id = m.company_id
      where m.company_id = old.company_id and m.status = 'active' and r.key = 'owner' and m.id <> old.id;
    if v_others = 0 then
      raise exception 'La empresa debe conservar al menos un propietario activo' using errcode = '42501';
    end if;
  end if;
  return coalesce(new, old);
end $$;

create or replace function public.tg_guard_invitation() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.email := lower(btrim(new.email));
  if new.email !~ '^[^@\s]+@[^@\s]+$' then raise exception 'Email inválido'; end if;
  if tg_op = 'INSERT' then
    new.token := gen_random_uuid();
    if current_user = 'authenticated' then new.accepted_at := null; new.accepted_by := null; end if;
  else
    new.token := old.token;
    if current_user = 'authenticated' and (new.accepted_at is distinct from old.accepted_at
        or new.accepted_by is distinct from old.accepted_by) then
      raise exception 'Una invitación solo se acepta con accept_invitation()' using errcode = '42501';
    end if;
  end if;
  if current_user = 'authenticated' and not public.is_owner(new.company_id)
     and exists (select 1 from public.roles r where r.id = new.role_id
                 and r.company_id = new.company_id and r.key = 'owner') then
    raise exception 'Solo un propietario puede invitar propietarios' using errcode = '42501';
  end if;
  return new;
end $$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (user_id, email, full_name)
  values (new.id, new.email, coalesce(nullif(new.raw_user_meta_data->>'full_name',''), split_part(new.email,'@',1)))
  on conflict (user_id) do nothing;
  return new;
end $$;

create or replace function public.seed_company_roles(p_company uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_owner uuid;
begin
  insert into public.roles (company_id, key, name, description, is_system) values
    (p_company,'owner','Propietario','Acceso total a la empresa',true),
    (p_company,'admin','Administrador','Gestión diaria; no administra roles',true),
    (p_company,'supervisor','Supervisor','Controla y aprueba operaciones',true),
    (p_company,'employee','Empleado','Registra operaciones y movimientos',true),
    (p_company,'viewer','Solo lectura','Consulta sin modificar',true);
  insert into public.role_permissions (company_id, role_id, module, action)
  select p_company, r.id, d.module, d.action
  from public.default_role_permissions d
  join public.roles r on r.company_id = p_company and r.key = d.role_key;
  select id into v_owner from public.roles where company_id = p_company and key = 'owner';
  return v_owner;
end $$;

create or replace function public.create_company(p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_company uuid; v_owner_role uuid; v_name text := btrim(coalesce(p_name,''));
begin
  if auth.uid() is null then raise exception 'No autenticado' using errcode = '28000'; end if;
  if length(v_name) not between 2 and 120 then raise exception 'Nombre de empresa inválido'; end if;
  insert into public.companies (name, created_by) values (v_name, auth.uid()) returning id into v_company;
  v_owner_role := public.seed_company_roles(v_company);
  insert into public.memberships (company_id, user_id, role_id) values (v_company, auth.uid(), v_owner_role);
  return v_company;
end $$;

create or replace function public.accept_invitation(p_token uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare inv public.invitations%rowtype; v_email text := lower(coalesce(auth.jwt() ->> 'email',''));
begin
  if auth.uid() is null then raise exception 'No autenticado' using errcode = '28000'; end if;
  select * into inv from public.invitations where token = p_token for update;
  if not found or inv.accepted_at is not null or inv.expires_at < now() or inv.email <> v_email then
    raise exception 'Invitación inválida, vencida o destinada a otro email' using errcode = '42501';
  end if;
  insert into public.memberships (company_id, user_id, role_id) values (inv.company_id, auth.uid(), inv.role_id);
  update public.invitations set accepted_at = now(), accepted_by = auth.uid() where id = inv.id;
  return inv.company_id;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create trigger tg_00_guard before insert or update on public.companies
  for each row execute function public.tg_companies_guard();
create trigger tg_99_audit after insert or update or delete on public.companies
  for each row execute function public.tg_audit();

create trigger tg_00_integrity before insert or update on public.roles
  for each row execute function public.tg_integrity();
create trigger tg_10_guard before insert or update or delete on public.roles
  for each row execute function public.tg_guard_role();
create trigger tg_99_audit after insert or update or delete on public.roles
  for each row execute function public.tg_audit();

create trigger tg_99_audit after insert or update or delete on public.role_permissions
  for each row execute function public.tg_audit();

create trigger tg_00_integrity before insert or update on public.memberships
  for each row execute function public.tg_integrity();
create trigger tg_10_guard before insert or update or delete on public.memberships
  for each row execute function public.tg_guard_membership();
create trigger tg_99_audit after insert or update or delete on public.memberships
  for each row execute function public.tg_audit();

create trigger tg_00_integrity before insert or update on public.invitations
  for each row execute function public.tg_integrity();
create trigger tg_10_guard before insert or update on public.invitations
  for each row execute function public.tg_guard_invitation();
create trigger tg_99_audit after insert or update or delete on public.invitations
  for each row execute function public.tg_audit();

create trigger tg_00_immutable before update or delete on public.audit_log
  for each row execute function public.tg_audit_immutable();
create trigger tg_01_immutable before truncate on public.audit_log
  for each statement execute function public.tg_audit_immutable();

alter table public.companies                enable row level security;
alter table public.profiles                 enable row level security;
alter table public.roles                    enable row level security;
alter table public.role_permissions         enable row level security;
alter table public.default_role_permissions enable row level security;
alter table public.memberships              enable row level security;
alter table public.invitations              enable row level security;
alter table public.audit_log                enable row level security;

create policy companies_select on public.companies for select to authenticated
  using (public.is_member(id));
create policy companies_update on public.companies for update to authenticated
  using (public.has_permission(id,'settings','edit'))
  with check (public.has_permission(id,'settings','edit'));

create policy profiles_select on public.profiles for select to authenticated
  using (user_id = (select auth.uid()) or public.shares_company(user_id));
create policy profiles_update on public.profiles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy roles_select on public.roles for select to authenticated
  using (public.is_member(company_id));
create policy roles_insert on public.roles for insert to authenticated
  with check (public.has_permission(company_id,'roles','edit'));
create policy roles_update on public.roles for update to authenticated
  using (public.has_permission(company_id,'roles','edit'))
  with check (public.has_permission(company_id,'roles','edit'));
create policy roles_delete on public.roles for delete to authenticated
  using (public.has_permission(company_id,'roles','edit'));

create policy rp_select on public.role_permissions for select to authenticated
  using (public.is_member(company_id));
create policy rp_insert on public.role_permissions for insert to authenticated
  with check (public.has_permission(company_id,'roles','edit')
    and not exists (select 1 from public.roles r where r.id = role_id and r.company_id = role_permissions.company_id and r.key = 'owner'));
create policy rp_delete on public.role_permissions for delete to authenticated
  using (public.has_permission(company_id,'roles','edit')
    and not exists (select 1 from public.roles r where r.id = role_id and r.company_id = role_permissions.company_id and r.key = 'owner'));

create policy mem_select on public.memberships for select to authenticated
  using (user_id = (select auth.uid()) or public.has_permission(company_id,'users','view'));
create policy mem_update on public.memberships for update to authenticated
  using (public.has_permission(company_id,'users','edit'))
  with check (public.has_permission(company_id,'users','edit'));
create policy mem_delete on public.memberships for delete to authenticated
  using (public.has_permission(company_id,'users','delete'));

create policy inv_select on public.invitations for select to authenticated
  using (public.has_permission(company_id,'users','view'));
create policy inv_insert on public.invitations for insert to authenticated
  with check (public.has_permission(company_id,'users','create'));
create policy inv_update on public.invitations for update to authenticated
  using (public.has_permission(company_id,'users','edit'))
  with check (public.has_permission(company_id,'users','edit'));
create policy inv_delete on public.invitations for delete to authenticated
  using (public.has_permission(company_id,'users','delete'));

create policy audit_select on public.audit_log for select to authenticated
  using (public.has_permission(company_id,'audit','view'));

revoke all on all tables in schema public from anon, authenticated;

grant select on public.companies, public.profiles, public.roles, public.role_permissions,
                public.memberships, public.invitations, public.audit_log to authenticated;
grant update (name, tax_id, timezone, currency, status) on public.companies to authenticated;
grant update (full_name) on public.profiles to authenticated;
grant insert (company_id, name, description) on public.roles to authenticated;
grant update (name, description) on public.roles to authenticated;
grant delete on public.roles to authenticated;
grant insert, delete on public.role_permissions to authenticated;
grant update (role_id, status) on public.memberships to authenticated;
grant delete on public.memberships to authenticated;
grant insert (company_id, email, role_id, expires_at) on public.invitations to authenticated;
grant update (email, role_id, expires_at) on public.invitations to authenticated;
grant delete on public.invitations to authenticated;
grant all on public.companies, public.profiles, public.roles, public.role_permissions,
  public.default_role_permissions, public.memberships, public.invitations, public.audit_log to service_role;

revoke all on function public.is_member(uuid), public.has_permission(uuid,text,text),
  public.is_owner(uuid), public.shares_company(uuid), public.seed_company_roles(uuid),
  public.create_company(text), public.accept_invitation(uuid) from public, anon, authenticated;
grant execute on function public.is_member(uuid), public.has_permission(uuid,text,text),
  public.is_owner(uuid), public.shares_company(uuid),
  public.create_company(text), public.accept_invitation(uuid) to authenticated;

insert into public.profiles (user_id, email, full_name)
select id, email, split_part(email,'@',1) from auth.users
on conflict (user_id) do nothing;