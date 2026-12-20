-- Роля „Отговорник механизация“ (manager), корекция и анулиране на записи

alter table public.ic_users drop constraint if exists ic_users_role_check;
alter table public.ic_users add constraint ic_users_role_check check (role in ('admin', 'manager', 'operator', 'viewer'));

alter table public.ic_assignments
  add column if not exists annulled      boolean not null default false,
  add column if not exists annulled_at   timestamptz,
  add column if not exists annulled_by   text,
  add column if not exists annul_reason  text,
  add column if not exists updated_at    timestamptz,
  add column if not exists updated_by    text,
  add column if not exists update_reason text;

-- Анулираните не заемат машината
drop index if exists public.ic_assignments_open_uq;
create unique index ic_assignments_open_uq on public.ic_assignments (machine_kod) where end_date is null and not annulled;

-- Прехвърляне: анулиран запис се третира като приключен
create or replace function public.ic_do_transfer(
  p_assignment uuid, p_employee uuid, p_date date, p_location text, p_condition text,
  p_note text, p_origin text, p_by text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare a public.ic_assignments%rowtype; new_id uuid; emp_name text;
begin
  select * into a from public.ic_assignments where id = p_assignment for update;
  if not found then raise exception 'Зачисляването не е намерено'; end if;
  if a.end_date is not null or a.annulled then raise exception 'Машината вече не е зачислена на този служител'; end if;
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

-- Анулиране: само последният (неанулиран) запис на машината.
-- Ако е получен с прехвърляне — предишният запис се отваря отново (машината се връща при предишния служител).
create or replace function public.ic_annul(p_id uuid, p_by text, p_reason text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare a public.ic_assignments%rowtype; last_id uuid; reopened uuid;
begin
  if coalesce(btrim(p_reason), '') = '' then raise exception 'Въведете причина за анулирането'; end if;
  select * into a from public.ic_assignments where id = p_id;
  if not found then raise exception 'Записът не е намерен'; end if;
  if a.annulled then raise exception 'Записът вече е анулиран'; end if;
  perform pg_advisory_xact_lock(hashtext('ic_machine:' || a.machine_kod));
  select id into last_id from public.ic_assignments
   where machine_kod = a.machine_kod and not annulled
   order by start_date desc, created_at desc limit 1;
  if last_id <> a.id then raise exception 'Може да се анулира само последният запис на машината'; end if;

  update public.ic_assignments
     set annulled = true, annulled_at = now(), annulled_by = p_by, annul_reason = btrim(p_reason)
   where id = a.id;
  update public.ic_transfers set status = 'cancelled' where assignment_id = a.id and status = 'pending';

  if a.end_date is null and a.prev_id is not null then
    update public.ic_assignments
       set end_date = null, end_reason = null, returned_by = null, condition_end = null, note_end = null, closed_by = null, closed_at = null,
           updated_at = now(), updated_by = p_by, update_reason = 'Отворен отново след анулиране на прехвърляне'
     where id = a.prev_id and not annulled and end_reason = 'transfer'
     returning id into reopened;
  end if;
  return jsonb_build_object('ok', true, 'reopened', reopened);
end $$;

revoke all on function public.ic_annul(uuid, text, text) from public, anon, authenticated;
grant execute on function public.ic_annul(uuid, text, text) to service_role;
