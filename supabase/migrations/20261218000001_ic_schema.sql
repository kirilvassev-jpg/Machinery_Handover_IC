-- ═══════════════════════════════════════════════════════════════════
-- Приемно-предаване на машини — Инфраструктурно строителство
-- Райкомерс Конструкшън
-- Всички таблици са с префикс ic_ и се четат/пишат САМО през
-- Edge Function „ic-proxy“ (service role). Публичният ключ няма достъп.
-- ═══════════════════════════════════════════════════════════════════

-- ─── Потребители с вход (Microsoft): админ / оператор / преглед ───
create table if not exists public.ic_users (
  email       text primary key,
  name        text not null default '',
  role        text not null check (role in ('admin', 'operator', 'viewer')),
  created_at  timestamptz not null default now(),
  created_by  text,
  constraint ic_users_email_format check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')
);

-- ─── Каталог машини ───
create table if not exists public.ic_machines (
  kod         text primary key,                 -- Означение (текст, с водещи нули)
  ime         text not null,
  kat         text not null default '',
  cena_op     numeric(12,2),                    -- мсм с оператор (може да липсва)
  cena_bez    numeric(12,2),                    -- мсм без оператор
  active      boolean not null default true,    -- false = извадена от каталога (историята се пази)
  updated_at  timestamptz not null default now()
);

create table if not exists public.ic_price_history (
  kod         text not null,
  cena_op     numeric(12,2),
  cena_bez    numeric(12,2),
  valid_from  date not null,
  created_by  text,
  created_at  timestamptz not null default now(),
  primary key (kod, valid_from)
);

-- ─── Регистър „Служители“ (работници без вход) ───
create table if not exists public.ic_employees (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  phone       text,
  active      boolean not null default true,
  created_by  text,
  created_at  timestamptz not null default now()
);
create unique index if not exists ic_employees_name_uq on public.ic_employees (lower(btrim(name)));

-- ─── Регистър „Клиенти“ (външни наематели) ───
create table if not exists public.ic_clients (
  id          uuid primary key default gen_random_uuid(),
  firma       text not null,
  eik         text,
  contact     text,
  phone       text,
  active      boolean not null default true,
  created_by  text,
  created_at  timestamptz not null default now()
);
create unique index if not exists ic_clients_eik_uq on public.ic_clients (eik) where eik is not null and eik <> '';

-- ─── Зачисления (собствено ползване и наем) ───
-- Един ред = един период, в който машината е при някого.
-- Отворен период: end_date is null. Машината може да има само един отворен период.
create table if not exists public.ic_assignments (
  id               uuid primary key default gen_random_uuid(),
  machine_kod      text not null references public.ic_machines(kod),
  type             text not null check (type in ('own', 'rent')),
  start_date       date not null,
  location         text not null default '',
  condition_start  text not null default '',
  note_start       text,

  -- собствено ползване: работник от регистъра
  employee_id      uuid references public.ic_employees(id),
  -- наем: вътрешен (от фиксиран списък) или външен клиент
  renter_type      text check (renter_type in ('internal', 'external')),
  renter_internal  text,
  client_id        uuid references public.ic_clients(id),
  rep_name         text,                        -- представител на наемателя (свободно)
  rep_phone        text,
  price_variant    text check (price_variant in ('op', 'bez')),
  price            numeric(12,2),               -- фиксирана при отдаването

  -- кой е зачислил (получава имейлите при прехвърляне)
  operator_email   text not null,
  operator_name    text,

  -- потвърждение с QR / личен линк на работника
  token            uuid not null unique default gen_random_uuid(),
  confirmed        boolean not null default false,
  confirmed_at     timestamptz,

  -- произход: зачисляване от оператор или прехвърляне
  origin           text not null default 'assign' check (origin in ('assign', 'transfer_worker', 'transfer_operator')),
  prev_id          uuid references public.ic_assignments(id),

  -- приключване
  end_date         date,
  end_reason       text check (end_reason in ('return', 'transfer')),
  returned_by      text,
  condition_end    text,
  note_end         text,
  closed_by        text,
  closed_at        timestamptz,

  created_at       timestamptz not null default now(),

  constraint ic_assign_own_chk  check (type <> 'own'  or employee_id is not null),
  constraint ic_assign_rent_chk check (type <> 'rent' or (renter_type is not null and price_variant is not null and price is not null)),
  constraint ic_assign_dates    check (end_date is null or end_date >= start_date)
);
create unique index if not exists ic_assignments_open_uq on public.ic_assignments (machine_kod) where end_date is null;
create index if not exists ic_assignments_kod_idx on public.ic_assignments (machine_kod, start_date);

-- ─── Прехвърляния, започнати от работник (чакат сканиране от новия) ───
create table if not exists public.ic_transfers (
  id              uuid primary key default gen_random_uuid(),  -- съдържа се в QR кода
  assignment_id   uuid not null references public.ic_assignments(id),
  to_employee_id  uuid not null references public.ic_employees(id),
  location        text not null default '',
  condition       text not null default '',
  note            text,
  status          text not null default 'pending' check (status in ('pending', 'accepted', 'cancelled')),
  created_at      timestamptz not null default now(),
  expires_at      timestamptz not null default now() + interval '24 hours',
  accepted_at     timestamptz,
  new_assignment  uuid references public.ic_assignments(id)
);

-- ─── Сигурност: всичко само през service role ───
do $$
declare t text;
begin
  foreach t in array array['ic_users','ic_machines','ic_price_history','ic_employees','ic_clients','ic_assignments','ic_transfers'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "Service role only" on public.%I', t);
    execute format('create policy "Service role only" on public.%I for all using (auth.role() = ''service_role'')', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- Имейлът винаги с малки букви
create or replace function public.ic_users_normalize()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.email := lower(btrim(new.email));
  new.name  := btrim(coalesce(new.name, ''));
  return new;
end $$;
drop trigger if exists ic_users_normalize on public.ic_users;
create trigger ic_users_normalize before insert or update on public.ic_users
  for each row execute function public.ic_users_normalize();

-- ═══════════════════ Функции (атомарни операции) ═══════════════════

-- Импорт на каталога: каталог + история на цените в една транзакция
create or replace function public.ic_catalog_import(p_mode text, p_rows jsonb, p_valid_from date, p_user text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare n int := 0; h int := 0; d int := 0;
begin
  if p_mode not in ('replace', 'upsert') then raise exception 'Невалиден режим: %', p_mode; end if;
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) = 0 then
    raise exception 'Липсват машини за импорт';
  end if;
  perform pg_advisory_xact_lock(hashtext('ic_catalog_import'));

  insert into public.ic_machines (kod, ime, kat, cena_op, cena_bez, active, updated_at)
  select btrim(r->>'kod'), btrim(r->>'ime'), btrim(coalesce(r->>'kat', '')),
         nullif(r->>'cena_op', '')::numeric, nullif(r->>'cena_bez', '')::numeric, true, now()
  from jsonb_array_elements(p_rows) r
  on conflict (kod) do update
    set ime = excluded.ime, kat = excluded.kat, cena_op = excluded.cena_op,
        cena_bez = excluded.cena_bez, active = true, updated_at = now();
  get diagnostics n = row_count;

  -- „Замени“: машините, които ги няма в новия файл, се изваждат от каталога (не се трият — имат история)
  if p_mode = 'replace' then
    update public.ic_machines m set active = false, updated_at = now()
    where m.active and not exists (select 1 from jsonb_array_elements(p_rows) r where btrim(r->>'kod') = m.kod);
    get diagnostics d = row_count;
  end if;

  if p_valid_from is not null then
    insert into public.ic_price_history (kod, cena_op, cena_bez, valid_from, created_by)
    select btrim(r->>'kod'), nullif(r->>'cena_op', '')::numeric, nullif(r->>'cena_bez', '')::numeric, p_valid_from, p_user
    from jsonb_array_elements(p_rows) r
    on conflict (kod, valid_from) do update
      set cena_op = excluded.cena_op, cena_bez = excluded.cena_bez, created_by = excluded.created_by, created_at = now();
    get diagnostics h = row_count;
  end if;
  return jsonb_build_object('count', n, 'history', h, 'deactivated', d);
end $$;

-- Прехвърляне: приключва текущото зачисляване и открива ново за друг работник
-- p_origin: 'transfer_worker' (новият е потвърдил със сканиране) или 'transfer_operator' (чака QR)
create or replace function public.ic_do_transfer(
  p_assignment uuid, p_employee uuid, p_date date, p_location text, p_condition text,
  p_note text, p_origin text, p_by text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare a public.ic_assignments%rowtype; new_id uuid; emp_name text;
begin
  select * into a from public.ic_assignments where id = p_assignment for update;
  if not found then raise exception 'Зачисляването не е намерено'; end if;
  if a.end_date is not null then raise exception 'Машината вече не е зачислена на този служител'; end if;
  if a.type <> 'own' then raise exception 'Машина под наем не може да се прехвърля'; end if;
  if a.employee_id = p_employee then raise exception 'Машината вече е при този служител'; end if;
  if p_date < a.start_date then raise exception 'Датата е преди датата на зачисляване'; end if;
  select name into emp_name from public.ic_employees where id = p_employee and active;
  if emp_name is null then raise exception 'Служителят не е намерен'; end if;

  update public.ic_assignments
     set end_date = p_date, end_reason = 'transfer', returned_by = (select name from public.ic_employees where id = a.employee_id),
         condition_end = p_condition, note_end = p_note, closed_by = p_by, closed_at = now()
   where id = a.id;

  insert into public.ic_assignments (machine_kod, type, start_date, location, condition_start, note_start,
      employee_id, operator_email, operator_name, confirmed, confirmed_at, origin, prev_id)
  values (a.machine_kod, 'own', p_date, coalesce(nullif(btrim(p_location), ''), a.location), p_condition, p_note,
      p_employee, a.operator_email, a.operator_name,
      p_origin = 'transfer_worker', case when p_origin = 'transfer_worker' then now() end, p_origin, a.id)
  returning id into new_id;
  return new_id;
end $$;

-- Работник Б приема прехвърляне (сканирал QR от телефона на А)
create or replace function public.ic_transfer_accept(p_transfer uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare t public.ic_transfers%rowtype; new_id uuid; tok uuid;
begin
  select * into t from public.ic_transfers where id = p_transfer for update;
  if not found then raise exception 'Невалиден QR код'; end if;
  if t.status <> 'pending' then raise exception 'Прехвърлянето вече е %', case t.status when 'accepted' then 'прието' else 'отменено' end; end if;
  if t.expires_at < now() then raise exception 'QR кодът е изтекъл — нека предаващият създаде нов'; end if;
  new_id := public.ic_do_transfer(t.assignment_id, t.to_employee_id, (now() at time zone 'Europe/Sofia')::date,
                                  t.location, t.condition, t.note, 'transfer_worker', 'работник (QR)');
  update public.ic_transfers set status = 'accepted', accepted_at = now(), new_assignment = new_id where id = t.id;
  -- други чакащи прехвърляния за същото зачисляване стават невалидни
  update public.ic_transfers set status = 'cancelled' where assignment_id = t.assignment_id and status = 'pending';
  select token into tok from public.ic_assignments where id = new_id;
  return jsonb_build_object('assignment_id', new_id, 'token', tok);
end $$;

revoke all on function public.ic_catalog_import(text, jsonb, date, text) from public, anon, authenticated;
revoke all on function public.ic_do_transfer(uuid, uuid, date, text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.ic_transfer_accept(uuid) from public, anon, authenticated;
grant execute on function public.ic_catalog_import(text, jsonb, date, text) to service_role;
grant execute on function public.ic_do_transfer(uuid, uuid, date, text, text, text, text, text) to service_role;
grant execute on function public.ic_transfer_accept(uuid) to service_role;

-- Първоначален администратор
insert into public.ic_users (email, name, role, created_by)
values ('k.vassev@raicommerce.bg', 'Кирил Васев', 'admin', 'migration')
on conflict (email) do nothing;
