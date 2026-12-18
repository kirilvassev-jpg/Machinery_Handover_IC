// ═══════════════════════════════════════════════════════════════════
// ic-proxy — Приемно-предаване на машини, Инфраструктурно строителство
// Райкомерс Конструкшън
//
// Единствената врата към таблиците ic_* (service role).
//  A) Публични действия (работници без вход) — само с личен линк (token)
//     или QR код за прехвърляне (transfer id).
//  B) Действия с Microsoft вход — роли от ic_users: admin / operator / viewer.
//
// Тайни (Supabase → Edge Functions → Secrets):
//   FLOW_IC_EMAIL_URL  — Power Automate поток „Изпрати имейл“ (HTTP trigger)
//   FLOW_SECRET        — споделен таен ключ, проверява се в потока
//   IC_ALLOWED_ORIGIN  — по желание (по подразбиране https://kirilvassev-jpg.github.io)
//   IC_APP_URL         — по желание (адрес на приложението за линковете в имейлите)
// ═══════════════════════════════════════════════════════════════════
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const ORIGIN       = Deno.env.get("IC_ALLOWED_ORIGIN") ?? "https://kirilvassev-jpg.github.io";
const APP_URL      = Deno.env.get("IC_APP_URL") ?? "https://kirilvassev-jpg.github.io/Machinery_Handover_IC/";
const EMAIL_DOMAINS = (Deno.env.get("ALLOWED_EMAIL_DOMAINS") ?? "raicommerce.bg")
  .split(",").map((d) => d.trim().toLowerCase()).filter(Boolean);
const ALLOWED_TENANTS = (Deno.env.get("ALLOWED_TENANT_IDS") ?? "0b822811-c53c-4f5e-9444-350c2fb3f935")
  .split(",").map((t) => t.trim().toLowerCase()).filter(Boolean);

// Вътрешни наематели (по азбучен ред)
const INTERNAL_RENTERS = [
  "Ар Си Техник ООД",
  "Безизкопни технологии",
  "Логистика",
  "Райкомерс Сървисис ЕООД",
  "РаТек ООД",
  "Строителство на сгради и съоръжения",
];
const CONDITIONS = ["В изправност", "Неизправно (за ремонт)"];

const db = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } });

const cors = {
  "Access-Control-Allow-Origin":  ORIGIN,
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Max-Age":       "86400",
  "Vary": "Origin",
};
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...cors, "Content-Type": "application/json" } });
const fail = (msg: string, status = 400) => json({ error: msg }, status);

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const str = (v: unknown, max = 300) => String(v ?? "").trim().slice(0, max);
const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Sofia" }); // YYYY-MM-DD
const fmtDate = (d: string | null) => d ? d.split("-").reverse().join(".") : "";
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

// Грешки от PL/pgSQL функциите идват като текст на български — подаваме ги на потребителя
function dbMsg(e: any, fallback: string): string {
  const m = String(e?.message ?? "");
  if (/ic_assignments_open_uq|duplicate key.*machine_kod/.test(m)) return "Машината вече е зачислена — първо я отчислете";
  if (/ic_employees_name_uq/.test(m)) return "Служител с това име вече съществува";
  if (/ic_clients_eik_uq/.test(m)) return "Клиент с този ЕИК вече съществува";
  if (/[А-Яа-я]/.test(m)) return m;
  return fallback;
}

// ───────── Microsoft вход: проверка при Microsoft Graph, кеш 5 мин ─────────
function tokenTenant(token: string): string {
  try {
    const p = token.split(".")[1] ?? "";
    const b64 = p.replace(/-/g, "+").replace(/_/g, "/");
    return String(JSON.parse(atob(b64 + "==".slice(0, (4 - b64.length % 4) % 4))).tid ?? "").toLowerCase();
  } catch { return ""; }
}
const idCache = new Map<string, { email: string; until: number }>();
async function verifyMicrosoftUser(h: string | null): Promise<string | null> {
  if (!h?.startsWith("Bearer ")) return null;
  const token = h.slice(7);
  const c = idCache.get(token);
  if (c && c.until > Date.now()) return c.email;
  try {
    const r = await fetch("https://graph.microsoft.com/v1.0/me?$select=mail,userPrincipalName",
      { headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok) return null;
    if (!ALLOWED_TENANTS.includes(tokenTenant(token))) return null;
    const u = await r.json();
    const email = String(u.mail || u.userPrincipalName || "").toLowerCase();
    if (!email || !EMAIL_DOMAINS.includes(email.split("@")[1] ?? "")) return null;
    idCache.set(token, { email, until: Date.now() + 5 * 60000 });
    if (idCache.size > 500) idCache.clear();
    return email;
  } catch (e) {
    console.error("[ic] Graph грешка:", e);
    return null;
  }
}

// ───────── Имейл през Power Automate (грешка тук не спира операцията) ─────────
async function sendEmail(to: string, subject: string, html: string): Promise<boolean> {
  const url = Deno.env.get("FLOW_IC_EMAIL_URL");
  if (!url || !to) { console.warn("[ic] имейл пропуснат (няма FLOW_IC_EMAIL_URL или получател)"); return false; }
  try {
    const r = await fetch(url, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret: Deno.env.get("FLOW_SECRET") ?? "", to, subject, html }),
    });
    console.log(`[ic] имейл → ${to}: ${r.status}`);
    return r.ok;
  } catch (e) {
    console.error("[ic] имейл грешка:", e);
    return false;
  }
}

function transferEmailHtml(p: { kod: string; ime: string; from: string; to: string; date: string; location: string; condition: string; note?: string | null; how: string }) {
  const row = (k: string, v: string) =>
    `<tr><td style="padding:6px 12px;color:#5b6678;border-bottom:1px solid #dde3ea">${k}</td><td style="padding:6px 12px;font-weight:600;border-bottom:1px solid #dde3ea">${esc(v)}</td></tr>`;
  return `<div style="font-family:'IBM Plex Sans',Segoe UI,Arial,sans-serif;color:#18202e;max-width:560px">
  <div style="background:#13296b;color:#fff;padding:14px 18px;border-radius:10px 10px 0 0">
    <div style="font-size:16px;font-weight:700">Прехвърляне на машина</div>
    <div style="font-size:12px;opacity:.8">Инфраструктурно строителство · Райкомерс Конструкшън</div>
  </div>
  <table style="border-collapse:collapse;width:100%;border:1px solid #dde3ea;border-top:none">
    ${row("Машина", `${p.kod} – ${p.ime}`)}${row("Предал", p.from)}${row("Приел", p.to)}
    ${row("Дата", fmtDate(p.date))}${row("Местонахождение", p.location || "—")}${row("Състояние", p.condition)}
    ${p.note ? row("Забележка", p.note) : ""}${row("Начин", p.how)}
  </table>
  <p style="font-size:13px;color:#5b6678">Машината беше зачислена от вас, затова получавате това уведомление.
  <a href="${APP_URL}" style="color:#1a3a8f">Отвори приложението</a></p></div>`;
}

// ───────── Изглед на зачисляване за публичните страници (без вътрешни полета) ─────────
async function assignmentByToken(token: string) {
  if (!UUID_RE.test(token)) return null;
  const { data } = await db.from("ic_assignments")
    .select("id, machine_kod, type, start_date, location, condition_start, confirmed, confirmed_at, end_date, end_reason, employee_id, renter_type, renter_internal, client_id, rep_name, operator_name, operator_email, origin, ic_machines(ime, kat), ic_employees(name), ic_clients(firma)")
    .eq("token", token).maybeSingle();
  return data as any;
}
function publicView(a: any) {
  return {
    machine_kod: a.machine_kod, machine_name: a.ic_machines?.ime ?? "", category: a.ic_machines?.kat ?? "",
    type: a.type, start_date: a.start_date, location: a.location, condition: a.condition_start,
    holder: a.type === "own" ? (a.ic_employees?.name ?? "") : (a.rep_name || ""),
    renter: a.type === "rent" ? (a.renter_type === "internal" ? a.renter_internal : a.ic_clients?.firma) : null,
    operator_name: a.operator_name || "", confirmed: a.confirmed, confirmed_at: a.confirmed_at,
    open: !a.end_date, end_date: a.end_date, end_reason: a.end_reason,
    can_transfer: !a.end_date && a.type === "own" && a.confirmed,
  };
}

async function notifyTransfer(fromAssignmentId: string, newAssignmentId: string, how: string, skipEmail?: string) {
  const { data: rows } = await db.from("ic_assignments")
    .select("id, machine_kod, start_date, location, condition_start, note_start, operator_email, employee_id, ic_machines(ime), ic_employees(name)")
    .in("id", [fromAssignmentId, newAssignmentId]);
  const from = (rows ?? []).find((r: any) => r.id === fromAssignmentId) as any;
  const to   = (rows ?? []).find((r: any) => r.id === newAssignmentId) as any;
  if (!from || !to) return;
  if (skipEmail && to.operator_email === skipEmail) return; // операторът сам е направил прехвърлянето
  await sendEmail(to.operator_email, `Прехвърляне: ${to.machine_kod} – ${to.ic_machines?.ime ?? ""}`, transferEmailHtml({
    kod: to.machine_kod, ime: to.ic_machines?.ime ?? "", from: from.ic_employees?.name ?? "", to: to.ic_employees?.name ?? "",
    date: to.start_date, location: to.location, condition: to.condition_start, note: to.note_start, how,
  }));
}

// Намира или създава служител (добавяне „на място“ от оператора)
async function resolveEmployee(b: any, by: string): Promise<{ id?: string; error?: string }> {
  if (b.employee_id && UUID_RE.test(String(b.employee_id))) {
    const { data } = await db.from("ic_employees").select("id").eq("id", b.employee_id).eq("active", true).maybeSingle();
    return data ? { id: (data as any).id } : { error: "Служителят не е намерен" };
  }
  const name = str(b.new_employee_name, 120).replace(/\s+/g, " ");
  if (name.length < 3) return { error: "Изберете служител или въведете име (поне 3 букви)" };
  const { data: ex } = await db.from("ic_employees").select("id, active").ilike("name", name.replace(/[\\%_]/g, (c) => "\\" + c)).maybeSingle();
  if (ex) {
    if (!(ex as any).active) await db.from("ic_employees").update({ active: true }).eq("id", (ex as any).id);
    return { id: (ex as any).id };
  }
  const { data, error } = await db.from("ic_employees")
    .insert({ name, phone: str(b.new_employee_phone, 40) || null, created_by: by }).select("id").single();
  if (error) return { error: dbMsg(error, "Грешка при добавяне на служител") };
  return { id: (data as any).id };
}

const fetchAll = async (table: string, select: string, order: string) => {
  const all: any[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from(table).select(select).order(order).range(from, from + 999);
    if (error) throw error;
    all.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return all;
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return fail("Method Not Allowed", 405);

  let b: Record<string, any> = {};
  try { b = await req.json(); } catch { /* празно */ }
  const action = str(b.action, 40).toLowerCase();

  try {
    // ═══════════ A. ПУБЛИЧНИ (работник без вход) ═══════════

    // Личният линк „Моята машина“ (QR при зачисляване)
    if (action === "me-get" || action === "me-confirm") {
      const a = await assignmentByToken(str(b.token, 40));
      if (!a) return fail("Невалиден линк", 404);
      if (action === "me-confirm") {
        if (a.end_date) return fail("Това зачисляване вече е приключено");
        if (!a.confirmed) {
          await db.from("ic_assignments").update({ confirmed: true, confirmed_at: new Date().toISOString() })
            .eq("id", a.id).eq("confirmed", false);
          console.log(`[ic] потвърдено: ${a.machine_kod}`);
        }
        const fresh = await assignmentByToken(str(b.token, 40));
        return json({ data: publicView(fresh) });
      }
      // активно чакащо прехвърляне (ако има) — за да се покаже QR кодът отново
      let pending = null;
      if (!a.end_date) {
        const { data: p } = await db.from("ic_transfers")
          .select("id, expires_at, ic_employees(name)").eq("assignment_id", a.id).eq("status", "pending")
          .gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false }).limit(1).maybeSingle();
        if (p) pending = { id: (p as any).id, expires_at: (p as any).expires_at, to_name: (p as any).ic_employees?.name ?? "" };
      }
      return json({ data: publicView(a), pending });
    }

    if (action === "me-employees") {
      const a = await assignmentByToken(str(b.token, 40));
      if (!a || a.end_date || a.type !== "own" || !a.confirmed) return fail("Нямате право за прехвърляне", 403);
      const { data } = await db.from("ic_employees").select("id, name").eq("active", true).order("name");
      return json({ data: (data ?? []).filter((e: any) => e.id !== a.employee_id) });
    }

    if (action === "me-transfer-create") {
      const a = await assignmentByToken(str(b.token, 40));
      if (!a || a.end_date || a.type !== "own") return fail("Машината не е зачислена на вас", 403);
      if (!a.confirmed) return fail("Първо потвърдете получаването на машината");
      const to = str(b.employee_id, 40);
      if (!UUID_RE.test(to) || to === a.employee_id) return fail("Изберете на кого предавате машината");
      const { data: emp } = await db.from("ic_employees").select("id").eq("id", to).eq("active", true).maybeSingle();
      if (!emp) return fail("Служителят не е намерен");
      const condition = str(b.condition, 60);
      if (!CONDITIONS.includes(condition)) return fail("Изберете състояние");
      await db.from("ic_transfers").update({ status: "cancelled" }).eq("assignment_id", a.id).eq("status", "pending");
      const { data, error } = await db.from("ic_transfers").insert({
        assignment_id: a.id, to_employee_id: to, condition,
        location: str(b.location, 200), note: str(b.note, 500) || null,
      }).select("id, expires_at").single();
      if (error) return fail(dbMsg(error, "Грешка при създаване на прехвърляне"), 500);
      console.log(`[ic] прехвърляне създадено: ${a.machine_kod}`);
      return json({ id: (data as any).id, expires_at: (data as any).expires_at });
    }

    if (action === "me-transfer-cancel" || action === "me-transfer-status") {
      const a = await assignmentByToken(str(b.token, 40));
      const id = str(b.transfer_id, 40);
      if (!a || !UUID_RE.test(id)) return fail("Невалидна заявка", 404);
      if (action === "me-transfer-cancel") {
        await db.from("ic_transfers").update({ status: "cancelled" }).eq("id", id).eq("assignment_id", a.id).eq("status", "pending");
        return json({ ok: true });
      }
      const { data } = await db.from("ic_transfers").select("status").eq("id", id).eq("assignment_id", a.id).maybeSingle();
      return json({ status: (data as any)?.status ?? "missing" });
    }

    // QR кодът за прехвърляне — отваря го новият работник
    if (action === "tr-get" || action === "tr-accept") {
      const id = str(b.id, 40);
      if (!UUID_RE.test(id)) return fail("Невалиден QR код", 404);
      const { data: t } = await db.from("ic_transfers")
        .select("id, status, expires_at, location, condition, note, assignment_id, ic_employees(name), ic_assignments!ic_transfers_assignment_id_fkey(machine_kod, location, ic_machines(ime, kat), ic_employees(name))")
        .eq("id", id).maybeSingle();
      if (!t) return fail("Невалиден QR код", 404);
      const tt = t as any;
      if (action === "tr-get") {
        return json({ data: {
          status: tt.status, expired: new Date(tt.expires_at) < new Date(),
          machine_kod: tt.ic_assignments?.machine_kod, machine_name: tt.ic_assignments?.ic_machines?.ime,
          category: tt.ic_assignments?.ic_machines?.kat, from_name: tt.ic_assignments?.ic_employees?.name,
          to_name: tt.ic_employees?.name, location: tt.location || tt.ic_assignments?.location,
          condition: tt.condition, note: tt.note,
        } });
      }
      const { data: res, error } = await db.rpc("ic_transfer_accept", { p_transfer: id });
      if (error) return fail(dbMsg(error, "Грешка при приемане"));
      const r = res as any;
      console.log(`[ic] прехвърляне прието: ${tt.ic_assignments?.machine_kod}`);
      await notifyTransfer(tt.assignment_id, r.assignment_id, "Между работници (QR)");
      return json({ ok: true, token: r.token });
    }

    // ═══════════ B. С MICROSOFT ВХОД ═══════════
    const email = await verifyMicrosoftUser(req.headers.get("Authorization"));
    if (!email) return fail("Unauthorized — невалиден или изтекъл вход", 401);
    const { data: me, error: meErr } = await db.from("ic_users").select("email, name, role").eq("email", email).maybeSingle();
    if (meErr) return fail("Грешка при проверка на правата — опитайте отново", 503);
    if (!me) {
      console.warn(`[ic] без достъп: ${email} → ${action}`);
      return json({ error: "Нямате достъп до приложението", email }, 403);
    }
    const role = (me as any).role as "admin" | "operator" | "viewer";
    const myName = (me as any).name || email;
    const isAdmin = role === "admin";
    const canOperate = role === "admin" || role === "operator";
    console.log(`[ic] ${email} (${role}) → ${action}`);

    if (action === "whoami") return json({ email, name: myName, role });

    if (action === "data") {
      const [machines, assignments, employees, clients, prices] = await Promise.all([
        fetchAll("ic_machines", "kod, ime, kat, cena_op, cena_bez, active", "kod"),
        fetchAll("ic_assignments", "*", "start_date"),
        fetchAll("ic_employees", "id, name, phone, active", "name"),
        fetchAll("ic_clients", "id, firma, eik, contact, phone, active", "firma"),
        fetchAll("ic_price_history", "kod, cena_op, cena_bez, valid_from", "valid_from"),
      ]);
      // Личните линкове (token) са само за операторите — с тях се показва QR кодът отново
      const asg = canOperate ? assignments : assignments.map(({ token: _t, ...r }: any) => r);
      return json({ machines, assignments: asg, employees, clients, prices, internalRenters: INTERNAL_RENTERS, conditions: CONDITIONS });
    }

    if (!canOperate) return fail("Акаунтът е само за преглед", 403);

    // ─── Зачисляване (собствено ползване или наем) ───
    if (action === "assign") {
      const kod = str(b.kod, 40);
      const { data: m } = await db.from("ic_machines").select("kod, cena_op, cena_bez, active").eq("kod", kod).maybeSingle();
      if (!m || !(m as any).active) return fail("Машината не е намерена в каталога");
      const start = str(b.start_date, 10);
      if (!DATE_RE.test(start)) return fail("Невалидна дата");
      const condition = str(b.condition, 60);
      if (!CONDITIONS.includes(condition)) return fail("Изберете състояние");
      const location = str(b.location, 200);
      if (!location) return fail("Въведете местонахождение");
      const row: Record<string, unknown> = {
        machine_kod: kod, start_date: start, location, condition_start: condition, note_start: str(b.note, 500) || null,
        operator_email: email, operator_name: myName,
      };
      if (b.type === "own") {
        const emp = await resolveEmployee(b, email);
        if (emp.error) return fail(emp.error);
        Object.assign(row, { type: "own", employee_id: emp.id });
      } else if (b.type === "rent") {
        const variant = b.price_variant === "op" ? "op" : b.price_variant === "bez" ? "bez" : "";
        if (!variant) return fail("Изберете вариант: с оператор или без оператор");
        const price = variant === "op" ? (m as any).cena_op : (m as any).cena_bez;
        if (price == null) return fail(`За тази машина няма цена ${variant === "op" ? "с оператор" : "без оператор"}`);
        const rep = str(b.rep_name, 120);
        if (!rep) return fail("Въведете представител на наемателя");
        Object.assign(row, { type: "rent", price_variant: variant, price, rep_name: rep, rep_phone: str(b.rep_phone, 40) || null });
        if (b.renter_type === "internal") {
          const r = str(b.renter_internal, 120);
          if (!INTERNAL_RENTERS.includes(r)) return fail("Изберете вътрешен наемател");
          Object.assign(row, { renter_type: "internal", renter_internal: r });
        } else if (b.renter_type === "external") {
          const cid = str(b.client_id, 40);
          const { data: c } = UUID_RE.test(cid)
            ? await db.from("ic_clients").select("id").eq("id", cid).eq("active", true).maybeSingle() : { data: null };
          if (!c) return fail("Изберете клиент");
          Object.assign(row, { renter_type: "external", client_id: cid });
        } else return fail("Изберете наемател");
      } else return fail("Изберете тип: собствено ползване или наем");

      const { data, error } = await db.from("ic_assignments").insert(row).select("id, token").single();
      if (error) return fail(dbMsg(error, "Грешка при запис"), 400);
      return json({ ok: true, id: (data as any).id, token: (data as any).token });
    }

    // ─── Отчисляване ───
    if (action === "close") {
      const id = str(b.id, 40);
      const end = str(b.end_date, 10);
      if (!UUID_RE.test(id) || !DATE_RE.test(end)) return fail("Невалидни данни");
      const condition = str(b.condition, 60);
      if (!CONDITIONS.includes(condition)) return fail("Изберете състояние");
      const returned = str(b.returned_by, 120);
      if (!returned) return fail("Въведете кой връща машината");
      const { data: a } = await db.from("ic_assignments").select("start_date, end_date").eq("id", id).maybeSingle();
      if (!a) return fail("Зачисляването не е намерено", 404);
      if ((a as any).end_date) return fail("Машината вече е отчислена");
      if (end < (a as any).start_date) return fail("Датата на отчисляване е преди датата на зачисляване");
      const { data, error } = await db.from("ic_assignments").update({
        end_date: end, end_reason: "return", returned_by: returned, condition_end: condition,
        note_end: str(b.note, 500) || null, closed_by: email, closed_at: new Date().toISOString(),
      }).eq("id", id).is("end_date", null).select("id");
      if (error) return fail(dbMsg(error, "Грешка при запис"));
      if (!data?.length) return fail("Машината вече е отчислена");
      await db.from("ic_transfers").update({ status: "cancelled" }).eq("assignment_id", id).eq("status", "pending");
      return json({ ok: true });
    }

    // ─── Прехвърляне от оператор (новият потвърждава с QR) ───
    if (action === "transfer") {
      const id = str(b.id, 40);
      const date = str(b.date, 10);
      if (!UUID_RE.test(id) || !DATE_RE.test(date)) return fail("Невалидни данни");
      const condition = str(b.condition, 60);
      if (!CONDITIONS.includes(condition)) return fail("Изберете състояние");
      const emp = await resolveEmployee(b, email);
      if (emp.error) return fail(emp.error);
      const { data: newId, error } = await db.rpc("ic_do_transfer", {
        p_assignment: id, p_employee: emp.id, p_date: date, p_location: str(b.location, 200),
        p_condition: condition, p_note: str(b.note, 500) || null, p_origin: "transfer_operator", p_by: email,
      });
      if (error) return fail(dbMsg(error, "Грешка при прехвърляне"));
      await db.from("ic_transfers").update({ status: "cancelled" }).eq("assignment_id", id).eq("status", "pending");
      await notifyTransfer(id, newId as string, `От оператор (${myName})`, email);
      const { data: n } = await db.from("ic_assignments").select("token").eq("id", newId).single();
      return json({ ok: true, id: newId, token: (n as any).token });
    }

    // ─── Служители (операторът добавя, админът редактира) ───
    if (action === "employee-add") {
      const emp = await resolveEmployee({ new_employee_name: b.name, new_employee_phone: b.phone }, email);
      if (emp.error) return fail(emp.error);
      return json({ ok: true, id: emp.id });
    }

    // ═══ Всичко по-долу — само администратор ═══
    if (!isAdmin) return fail("Изисква се администраторска роля", 403);

    if (action === "employee-save") {
      const id = str(b.id, 40);
      const name = str(b.name, 120).replace(/\s+/g, " ");
      if (!UUID_RE.test(id) || name.length < 3) return fail("Невалидни данни");
      const { error } = await db.from("ic_employees")
        .update({ name, phone: str(b.phone, 40) || null, active: b.active !== false }).eq("id", id);
      if (error) return fail(dbMsg(error, "Грешка при запис"));
      return json({ ok: true });
    }

    if (action === "client-save") {
      const firma = str(b.firma, 200);
      if (firma.length < 2) return fail("Въведете фирма");
      const eik = str(b.eik, 20).replace(/\s/g, "");
      if (eik && !/^(BG)?\d{9}(\d{4})?$/i.test(eik)) return fail("ЕИК трябва да е 9 или 13 цифри");
      const row = { firma, eik: eik || null, contact: str(b.contact, 120) || null, phone: str(b.phone, 40) || null, active: b.active !== false };
      const id = str(b.id, 40);
      const q = UUID_RE.test(id)
        ? db.from("ic_clients").update(row).eq("id", id).select("id").single()
        : db.from("ic_clients").insert({ ...row, created_by: email }).select("id").single();
      const { data, error } = await q;
      if (error) return fail(dbMsg(error, "Грешка при запис"));
      return json({ ok: true, id: (data as any).id });
    }

    if (action === "users-list" || action === "users-save" || action === "users-delete") {
      if (action !== "users-list") {
        const target = str(b.email, 200).toLowerCase();
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(target)) return fail("Невалиден имейл");
        if (target === email) return fail("Не можете да променяте собствения си достъп");
        if (action === "users-save") {
          if (!EMAIL_DOMAINS.includes(target.split("@")[1] ?? "")) return fail("Имейлът трябва да е от домейн " + EMAIL_DOMAINS.join(", "));
          const r = str(b.role, 20);
          if (!["admin", "operator", "viewer"].includes(r)) return fail("Изберете роля");
          const { error } = await db.from("ic_users").upsert({ email: target, name: str(b.name, 120), role: r, created_by: email }, { onConflict: "email" });
          if (error) return fail(dbMsg(error, "Грешка при запис"));
        } else {
          const { error } = await db.from("ic_users").delete().eq("email", target);
          if (error) return fail(dbMsg(error, "Грешка при изтриване"));
        }
        console.log(`[ic] ${action}: ${target} (от ${email})`);
      }
      const { data, error } = await db.from("ic_users").select("email, name, role, created_at").order("role").order("name");
      if (error) return fail("Грешка при четене", 500);
      return json({ ok: true, data });
    }

    if (action === "catalog-import") {
      const rows = Array.isArray(b.machines) ? b.machines : [];
      if (!rows.length) return fail("Няма машини за импорт");
      if (rows.length > 5000) return fail("Твърде много редове");
      const clean = rows.map((m: any) => ({
        kod: str(m.kod, 40), ime: str(m.ime, 200), kat: str(m.kat, 100),
        cena_op: m.cena_op === "" || m.cena_op == null ? "" : String(Number(m.cena_op)),
        cena_bez: m.cena_bez === "" || m.cena_bez == null ? "" : String(Number(m.cena_bez)),
      }));
      if (clean.some((m: any) => !m.kod || !m.ime)) return fail("Всеки ред трябва да има код и наименование");
      if (new Set(clean.map((m: any) => m.kod)).size !== clean.length) return fail("Има повтарящи се кодове във файла");
      if (clean.some((m: any) => [m.cena_op, m.cena_bez].some((v) => v !== "" && !(Number(v) >= 0)))) return fail("Невалидна цена във файла");
      const validFrom = str(b.valid_from, 10);
      if (validFrom && !/^\d{4}-\d{2}-01$/.test(validFrom)) return fail("„Важи от“ трябва да е 1-во число на месец");
      const { data, error } = await db.rpc("ic_catalog_import", {
        p_mode: b.mode === "replace" ? "replace" : "upsert", p_rows: clean, p_valid_from: validFrom || null, p_user: email,
      });
      if (error) return fail("Импортът не е записан (нищо не е променено): " + dbMsg(error, error.message));
      return json({ ok: true, ...(data as any) });
    }

    return fail(`Невалидно действие: ${action}`);
  } catch (e) {
    console.error("[ic] неочаквана грешка:", e);
    return fail("Неочаквана грешка — опитайте отново", 500);
  }
});
