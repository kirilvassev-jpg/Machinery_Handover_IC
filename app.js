/* ═══════════════════════════════════════════════════════════════════
   Приемно-предаване на машини — Инфраструктурно строителство
   Райкомерс Конструкшън
   ═══════════════════════════════════════════════════════════════════ */
'use strict';

// ───────── Помощни ─────────
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// За текст вътре в JS низ в onclick="…('…')": първо JS escape, после HTML escape
const jsq = (s) => esc(String(s ?? '').replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r?\n/g, ' '));
const BASE_URL = location.origin + location.pathname;
const todayISO = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Sofia' });
const fmtDate = (d) => d ? String(d).slice(0, 10).split('-').reverse().join('.') : '';
const fmtDT = (d) => d ? new Date(d).toLocaleString('bg-BG', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
const money = (n) => (n == null || n === '') ? '—' : Number(n).toLocaleString('bg-BG', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
const dayMs = 86400000;
const toUTC = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
// Календарни дни включително
const daysIncl = (a, b) => Math.round((toUTC(b) - toUTC(a)) / dayMs) + 1;
const cmpBg = (a, b) => String(a).localeCompare(String(b), 'bg', { sensitivity: 'base', numeric: true });
const ICO = {
  plus: '<svg class="ico sm" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  back: '<svg class="ico sm" viewBox="0 0 24 24"><path d="M9 14l-5-5 5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-1"/></svg>',
  swap: '<svg class="ico sm" viewBox="0 0 24 24"><path d="M17 1l4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14M7 23l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>',
  qr: '<svg class="ico sm" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 17h4v4"/></svg>',
  hist: '<svg class="ico sm" viewBox="0 0 24 24"><path d="M3 3v5h5"/><path d="M3.05 13A9 9 0 1 0 6 5.3L3 8"/><path d="M12 7v5l4 2"/></svg>',
  print: '<svg class="ico sm" viewBox="0 0 24 24"><path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>',
  ok: '<svg class="ico sm" viewBox="0 0 24 24"><path d="M20 6L9 17l-5-5"/></svg>',
  wait: '<svg class="ico sm" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>',
  user: '<svg class="ico sm" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
  euro: '<svg class="ico sm" viewBox="0 0 24 24"><path d="M18 7a6 6 0 1 0 0 10M4 10h10M4 14h10"/></svg>',
  edit: '<svg class="ico sm" viewBox="0 0 24 24"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
  trash: '<svg class="ico sm" viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>',
  dl: '<svg class="ico sm" viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>',
  copy: '<svg class="ico sm" viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  share: '<svg class="ico sm" viewBox="0 0 24 24"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>',
};

let toastTimer;
function toast(msg, type = 'info', ms = 3800) {
  const t = $('toast');
  t.className = 'toast ' + type;
  t.textContent = msg;
  requestAnimationFrame(() => t.classList.add('show'));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

// ───────── Модален прозорец ─────────
function openModal(title, body, foot = '', wide = false) {
  $('mdl-title').innerHTML = title;
  $('mdl-body').innerHTML = body;
  $('mdl-foot').innerHTML = foot;
  $('mdl-foot').hidden = !foot;
  $('mdl').classList.toggle('wide', wide);
  $('ov').classList.add('open');
  document.body.style.overflow = 'hidden';
  $('ov').scrollTop = 0;
}
function closeModal() {
  $('ov').classList.remove('open');
  document.body.style.overflow = '';
  stopPolling();
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('ov').classList.contains('open')) closeModal(); });

// ───────── Сървър ─────────
async function api(action, body = {}, auth = true) {
  const headers = { 'Content-Type': 'application/json' };
  if (auth) headers.Authorization = 'Bearer ' + await getToken();
  let res;
  try {
    res = await fetch(APP_CONFIG.proxyUrl, { method: 'POST', headers, body: JSON.stringify({ action, ...body }) });
  } catch (e) {
    throw new Error('Няма връзка със сървъра — проверете интернета');
  }
  let data = {};
  try { data = await res.json(); } catch { /* празно */ }
  if (!res.ok) {
    const err = new Error(data.error || ('Грешка ' + res.status));
    err.status = res.status;
    throw err;
  }
  return data;
}

function qrSvg(text) {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  return qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
}

// Личните линкове, отворени на това устройство (за работници без вход)
const MY_KEY = 'ic_my_machines';
function rememberMine(token, label) {
  try {
    const list = JSON.parse(localStorage.getItem(MY_KEY) || '[]').filter((x) => x.token !== token);
    list.unshift({ token, label, at: Date.now() });
    localStorage.setItem(MY_KEY, JSON.stringify(list.slice(0, 20)));
  } catch { /* браузърът не пази данни */ }
}
function forgetMine(token) {
  try { localStorage.setItem(MY_KEY, JSON.stringify(JSON.parse(localStorage.getItem(MY_KEY) || '[]').filter((x) => x.token !== token))); } catch { /* */ }
}
function myMachines() { try { return JSON.parse(localStorage.getItem(MY_KEY) || '[]'); } catch { return []; } }

/* ═══════════════════════════════════════════════════════════════════
   ПУБЛИЧНИ СТРАНИЦИ — работник без вход
   ?k=<token>  — „Моята машина“ (потвърждаване + прехвърляне)
   ?t=<id>     — приемане на прехвърляне (QR от телефона на колегата)
   ═══════════════════════════════════════════════════════════════════ */
let pollTimer = null;
function stopPolling() { if (pollTimer) { clearInterval(pollTimer); pollTimer = null; } }

function machCard(d, extra = '') {
  return `<div class="mach"><h3>${esc(d.machine_kod)} – ${esc(d.machine_name)}</h3>
    <div class="kv"><span>Категория</span><b>${esc(d.category || '—')}</b></div>${extra}</div>`;
}

async function showMyMachine(token, flash = '') {
  stopPolling();
  $('pub-title').textContent = 'МОЯТА МАШИНА';
  const body = $('pub-body');
  body.innerHTML = '<div class="loading"><span class="spinner"></span>Зареждане…</div>';
  let r;
  try { r = await api('me-get', { token }, false); }
  catch (e) {
    body.innerHTML = `<div class="info-box warn">${esc(e.message)}</div>`;
    if (e.status === 404) forgetMine(token);
    return;
  }
  const d = r.data;
  const label = `${d.machine_kod} – ${d.machine_name}`;
  const rows = `
    <div class="kv"><span>${d.type === 'rent' ? 'Представител' : 'Зачислена на'}</span><b>${esc(d.holder)}</b></div>
    ${d.renter ? `<div class="kv"><span>Наемател</span><b>${esc(d.renter)}</b></div>` : ''}
    <div class="kv"><span>От дата</span><b>${fmtDate(d.start_date)}</b></div>
    <div class="kv"><span>Местонахождение</span><b>${esc(d.location || '—')}</b></div>
    <div class="kv"><span>Състояние при получаване</span><b>${esc(d.condition)}</b></div>
    <div class="kv"><span>Предал (оператор)</span><b>${esc(d.operator_name || '—')}</b></div>`;

  if (!d.open) {
    forgetMine(token);
    body.innerHTML = machCard(d, rows) + `<div class="info-box warn"><b>Машината вече не е при вас.</b><br>
      ${d.end_reason === 'transfer' ? 'Прехвърлена е на друг служител' : 'Върната е'} на ${fmtDate(d.end_date)}.</div>`;
    return;
  }
  if (d.type === 'own') rememberMine(token, label);

  if (!d.confirmed) {
    body.innerHTML = machCard(d, rows) + `
      <button class="btn green block" id="btn-conf" onclick="confirmMine('${jsq(token)}')">${ICO.ok} Потвърждавам получаването</button>
      <div class="note">С натискането потвърждавате, че сте получили машината в описаното състояние.<br>Датата и часът се записват.</div>`;
    return;
  }

  let html = (flash ? `<div class="big-ok">${ICO.ok}<div class="t">${esc(flash)}</div></div>` : '') +
    machCard(d, rows + `<div class="kv"><span>Потвърдено</span><b>${fmtDT(d.confirmed_at)}</b></div>`);
  if (d.can_transfer) {
    html += r.pending
      ? `<div class="info-box">Има започнато прехвърляне към <b>${esc(r.pending.to_name)}</b>.</div>
         <button class="btn primary block" onclick="showTransferQR('${jsq(token)}','${jsq(r.pending.id)}','${jsq(r.pending.to_name)}')">${ICO.qr} Покажи QR кода отново</button>`
      : `<button class="btn primary block" onclick="startWorkerTransfer('${jsq(token)}')">${ICO.swap} Прехвърли машината на колега</button>`;
  }
  html += `<div class="note">Запазете тази страница (отметка или „Добави към началния екран“).<br>Тя е вашият документ за машината — с нея я предавате на колега.</div>`;
  body.innerHTML = html;
}

async function confirmMine(token) {
  const b = $('btn-conf'); b.disabled = true; b.innerHTML = '<span class="spinner"></span>Потвърждаване…';
  try {
    await api('me-confirm', { token }, false);
    showMyMachine(token, 'Получаването е потвърдено');
  } catch (e) { toast(e.message, 'error'); b.disabled = false; b.innerHTML = ICO.ok + ' Потвърждавам получаването'; }
}

async function startWorkerTransfer(token) {
  const body = $('pub-body');
  body.innerHTML = '<div class="loading"><span class="spinner"></span>Зареждане…</div>';
  let emps = [], cur;
  try {
    [emps, cur] = await Promise.all([api('me-employees', { token }, false).then((r) => r.data), api('me-get', { token }, false).then((r) => r.data)]);
  } catch (e) { body.innerHTML = `<div class="info-box warn">${esc(e.message)}</div>`; return; }
  $('pub-title').textContent = 'ПРЕХВЪРЛЯНЕ НА МАШИНА';
  body.innerHTML = machCard(cur) + `
    <div class="fld"><label>Търсене на колега</label><input id="w-q" placeholder="Започнете да пишете име…" oninput="filterWorkerList()"></div>
    <div class="fld"><label>На кого предавате <span class="req">*</span></label>
      <select id="w-emp" size="6" style="height:auto;padding:6px">${emps.map((e) => `<option value="${esc(e.id)}">${esc(e.name)}</option>`).join('')}</select>
      <div class="hint">Ако колегата го няма в списъка — обърнете се към складовия/отговорния служител.</div></div>
    <div class="fld"><label>Местонахождение (обект)</label><input id="w-loc" value="${esc(cur.location || '')}"></div>
    <div class="fld"><label>Състояние при предаване <span class="req">*</span></label>
      <select id="w-cond"><option value="">— Изберете —</option><option>В изправност</option><option>Неизправно (за ремонт)</option></select></div>
    <div class="fld"><label>Забележка</label><textarea id="w-note" rows="2"></textarea></div>
    <button class="btn primary block" id="w-go" onclick="createWorkerTransfer('${jsq(token)}')">${ICO.qr} Генерирай QR код</button>
    <button class="btn block" onclick="showMyMachine('${jsq(token)}')">Отказ</button>`;
  window._wEmps = emps;
}
function filterWorkerList() {
  const q = $('w-q').value.trim().toLowerCase();
  $('w-emp').innerHTML = (window._wEmps || []).filter((e) => e.name.toLowerCase().includes(q))
    .map((e) => `<option value="${esc(e.id)}">${esc(e.name)}</option>`).join('');
}
async function createWorkerTransfer(token) {
  const sel = $('w-emp');
  const empId = sel.value, cond = $('w-cond').value;
  if (!empId) return toast('Изберете на кого предавате машината', 'error');
  if (!cond) return toast('Изберете състояние', 'error');
  const name = sel.options[sel.selectedIndex].text;
  const b = $('w-go'); b.disabled = true;
  try {
    const r = await api('me-transfer-create', { token, employee_id: empId, location: $('w-loc').value, condition: cond, note: $('w-note').value }, false);
    showTransferQR(token, r.id, name);
  } catch (e) { toast(e.message, 'error'); b.disabled = false; }
}
function showTransferQR(token, id, toName) {
  $('pub-title').textContent = 'ПРЕХВЪРЛЯНЕ НА МАШИНА';
  const url = BASE_URL + '?t=' + id;
  $('pub-body').innerHTML = `
    <div class="info-box">Покажете този QR код на <b>${esc(toName)}</b>. Той го сканира с камерата на телефона си и потвърждава приемането.</div>
    <div class="qr-box">${qrSvg(url)}</div>
    <div class="info-box" id="w-status">${ICO.wait} Чака сканиране…</div>
    <div class="note">Кодът важи 24 часа. Ако колегата няма телефон с камера, изпратете му линка:</div>
    <div class="copy-row"><input readonly value="${esc(url)}"><button class="btn" onclick="copyText('${jsq(url)}')">${ICO.copy}</button></div>
    <button class="btn block" onclick="cancelWorkerTransfer('${jsq(token)}','${jsq(id)}')">Отмени прехвърлянето</button>`;
  stopPolling();
  pollTimer = setInterval(async () => {
    try {
      const r = await api('me-transfer-status', { token, transfer_id: id }, false);
      if (r.status === 'accepted') {
        stopPolling(); forgetMine(token);
        $('pub-body').innerHTML = `<div class="big-ok">${ICO.ok}<div class="t">Машината е предадена</div><div>Приел: ${esc(toName)}</div></div>
          <div class="note">Отговорността за машината вече е на колегата. Тази страница повече не е активна.</div>`;
      } else if (r.status === 'cancelled' || r.status === 'missing') { stopPolling(); showMyMachine(token); }
    } catch { /* следващ опит */ }
  }, 4000);
}
async function cancelWorkerTransfer(token, id) {
  stopPolling();
  try { await api('me-transfer-cancel', { token, transfer_id: id }, false); } catch { /* */ }
  showMyMachine(token);
}

async function showAcceptTransfer(id) {
  $('pub-title').textContent = 'ПРИЕМАНЕ НА МАШИНА';
  const body = $('pub-body');
  let d;
  try { d = (await api('tr-get', { id }, false)).data; }
  catch (e) { body.innerHTML = `<div class="info-box warn">${esc(e.message)}</div>`; return; }
  const rows = `<div class="kv"><span>Предава</span><b>${esc(d.from_name)}</b></div>
    <div class="kv"><span>Приема</span><b>${esc(d.to_name)}</b></div>
    <div class="kv"><span>Местонахождение</span><b>${esc(d.location || '—')}</b></div>
    <div class="kv"><span>Състояние</span><b>${esc(d.condition)}</b></div>
    ${d.note ? `<div class="kv"><span>Забележка</span><b>${esc(d.note)}</b></div>` : ''}`;
  if (d.status !== 'pending' || d.expired) {
    body.innerHTML = machCard(d, rows) + `<div class="info-box warn">${d.status === 'accepted' ? 'Това прехвърляне вече е прието.' : d.status === 'cancelled' ? 'Прехвърлянето е отменено.' : 'QR кодът е изтекъл — помолете колегата да създаде нов.'}</div>`;
    return;
  }
  body.innerHTML = machCard(d, rows) + `
    <div class="info-box">Вие сте <b>${esc(d.to_name)}</b>? С потвърждението поемате отговорност за машината.</div>
    <button class="btn green block" id="btn-acc" onclick="acceptTransfer('${jsq(id)}')">${ICO.ok} Приемам машината</button>`;
}
async function acceptTransfer(id) {
  const b = $('btn-acc'); b.disabled = true; b.innerHTML = '<span class="spinner"></span>Записване…';
  try {
    const r = await api('tr-accept', { id }, false);
    history.replaceState(null, '', BASE_URL + '?k=' + r.token);
    showMyMachine(r.token, 'Машината е приета — това е вашата страница');
  } catch (e) { toast(e.message, 'error'); b.disabled = false; b.innerHTML = ICO.ok + ' Приемам машината'; }
}

function copyText(t) {
  navigator.clipboard?.writeText(t).then(() => toast('Линкът е копиран', 'success'), () => toast('Копирайте ръчно', 'error'));
}

/* ═══════════════════════════════════════════════════════════════════
   MICROSOFT ВХОД
   ═══════════════════════════════════════════════════════════════════ */
let msalApp = null;
const SCOPES = ['User.Read'];
async function initMsal() {
  msalApp = new msal.PublicClientApplication({
    auth: {
      clientId: APP_CONFIG.msal.clientId,
      authority: 'https://login.microsoftonline.com/' + APP_CONFIG.msal.tenantId,
      redirectUri: BASE_URL,
    },
    cache: { cacheLocation: 'localStorage' },
  });
  if (msalApp.initialize) await msalApp.initialize();
  const res = await msalApp.handleRedirectPromise().catch((e) => { showLoginMsg('Входът не успя: ' + e.message); return null; });
  if (res?.account) msalApp.setActiveAccount(res.account);
  if (!msalApp.getActiveAccount()) {
    const all = msalApp.getAllAccounts();
    if (all.length) msalApp.setActiveAccount(all[0]);
  }
  return msalApp.getActiveAccount();
}
async function getToken() {
  const account = msalApp.getActiveAccount();
  if (!account) throw new Error('Не сте влезли');
  try {
    return (await msalApp.acquireTokenSilent({ scopes: SCOPES, account })).accessToken;
  } catch (e) {
    await msalApp.acquireTokenRedirect({ scopes: SCOPES, account });
    throw new Error('Пренасочване към вход…');
  }
}
function login() { msalApp.loginRedirect({ scopes: SCOPES, prompt: 'select_account' }); }
function logout() { msalApp.logoutRedirect({ postLogoutRedirectUri: BASE_URL }); }
function showLoginMsg(t) { const m = $('login-msg'); m.hidden = false; m.innerHTML = t; }

function showLogin() {
  $('view-login').hidden = false;
  const mine = myMachines();
  $('my-machines').hidden = !mine.length;
  $('my-list').innerHTML = mine.map((m) => `<a href="?k=${esc(m.token)}"><span>${esc(m.label)}</span>${ICO.qr}</a>`).join('');
}

/* ═══════════════════════════════════════════════════════════════════
   ПРИЛОЖЕНИЕ
   ═══════════════════════════════════════════════════════════════════ */
let ME = null;
let D = { machines: [], assignments: [], employees: [], clients: [], prices: [], internalRenters: [], conditions: [] };
let M = {}, EMP = {}, CLI = {}, OPEN = {};
let statusFilter = '';
const isOp = () => ME && ['admin', 'manager', 'operator'].includes(ME.role);
const isManager = () => ME && ['admin', 'manager'].includes(ME.role);   // Отговорник механизация
const isAdmin = () => ME && ME.role === 'admin';
const ROLE_BG = { admin: 'Админ', manager: 'Отговорник механизация', operator: 'Оператор', viewer: 'Преглед' };
const live = (a) => !a.annulled;   // анулираните не участват в нищо

async function startApp() {
  try { ME = await api('whoami'); }
  catch (e) {
    if (e.status === 403) {
      showLogin();
      showLoginMsg(`Акаунтът <b>${esc(msalApp.getActiveAccount()?.username || '')}</b> няма достъп до приложението.<br>Обърнете се към администратора.<br><button class="link-btn" onclick="logout()">Вход с друг акаунт</button>`);
      $('btn-login').hidden = true;
      return;
    }
    showLogin(); showLoginMsg(esc(e.message)); return;
  }
  $('view-app').hidden = false;
  $('who-name').textContent = ME.name || ME.email;
  $('who-role').textContent = ROLE_BG[ME.role];
  document.querySelectorAll('.op-only').forEach((el) => { el.hidden = !isOp(); });
  document.querySelectorAll('.admin-only').forEach((el) => { el.hidden = !isAdmin(); });
  document.querySelectorAll('.manager-only').forEach((el) => { el.hidden = !isManager(); });
  $('fab').classList.toggle('can', isOp());
  await loadData();
}

async function loadData() {
  try {
    D = await api('data');
  } catch (e) { toast(e.message, 'error'); return; }
  M = Object.fromEntries(D.machines.map((m) => [m.kod, m]));
  EMP = Object.fromEntries(D.employees.map((e) => [e.id, e]));
  CLI = Object.fromEntries(D.clients.map((c) => [c.id, c]));
  OPEN = {};
  for (const a of D.assignments) if (!a.end_date && live(a)) OPEN[a.machine_kod] = a;
  const cats = [...new Set(D.machines.filter((m) => m.active).map((m) => m.kat).filter(Boolean))].sort(cmpBg);
  const sel = $('f-cat'), cur = sel.value;
  sel.innerHTML = '<option value="">Всички категории</option>' + cats.map((c) => `<option>${esc(c)}</option>`).join('');
  sel.value = cur;
  renderTable();
}

const holderOf = (a) => a.type === 'own'
  ? (EMP[a.employee_id]?.name || '—')
  : (a.renter_type === 'internal' ? a.renter_internal : (CLI[a.client_id]?.firma || '—'));
const statusOf = (kod) => { const a = OPEN[kod]; return !a ? 'free' : a.type; };

function setStatus(st) { statusFilter = st; renderTable(); }

function visibleMachines() {
  // активните машини + извадени от каталога, които още са зачислени
  return D.machines.filter((m) => m.active || OPEN[m.kod]);
}

function renderTable() {
  const all = visibleMachines();
  const open = all.filter((m) => OPEN[m.kod]);
  $('k-total').textContent = all.length;
  $('k-free').textContent = all.length - open.length;
  $('k-own').textContent = open.filter((m) => OPEN[m.kod].type === 'own').length;
  $('k-rent').textContent = open.filter((m) => OPEN[m.kod].type === 'rent').length;
  const waiting = open.filter((m) => !OPEN[m.kod].confirmed).length;
  $('k-wait').textContent = waiting;
  $('bell-count').textContent = waiting;
  $('bell-count').hidden = !waiting;
  document.querySelectorAll('.kpi').forEach((k) => k.classList.toggle('active', k.dataset.st === statusFilter));

  const q = $('q').value.trim().toLowerCase();
  const cat = $('f-cat').value;
  const rows = all.filter((m) => {
    const a = OPEN[m.kod];
    if (cat && m.kat !== cat) return false;
    if (statusFilter === 'free' && a) return false;
    if (statusFilter === 'own' && a?.type !== 'own') return false;
    if (statusFilter === 'rent' && a?.type !== 'rent') return false;
    if (statusFilter === 'wait' && !(a && !a.confirmed)) return false;
    if (q) {
      const hay = [m.kod, m.ime, m.kat, a && holderOf(a), a?.location, a?.rep_name].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }).sort((x, y) => cmpBg(x.kat, y.kat) || cmpBg(x.kod, y.kod));
  $('t-count').textContent = `${rows.length} от ${all.length}`;

  if (!D.machines.length) {
    const msg = isAdmin() ? 'Каталогът е празен — заредете машините от Админ → Импорт на машини.' : 'Каталогът е празен.';
    $('tbody').innerHTML = `<tr><td colspan="8"><div class="empty">${msg}</div></td></tr>`;
    $('mcards').innerHTML = `<div class="empty">${msg}</div>`;
    return;
  }
  if (!rows.length) {
    $('tbody').innerHTML = '<tr><td colspan="8"><div class="empty">Няма машини по избраните филтри.</div></td></tr>';
    $('mcards').innerHTML = '<div class="empty">Няма машини по избраните филтри.</div>';
    return;
  }
  // Групиране по категория (сгъваеми групи). При търсене всички групи са отворени.
  const groups = [];
  for (const m of rows) {
    const g = groups[groups.length - 1];
    if (g && g.kat === m.kat) g.items.push(m); else groups.push({ kat: m.kat, items: [m] });
  }
  const searching = !!q;
  const grpHead = (g) => {
    const open = searching || !COLLAPSED.has(g.kat);
    const o = g.items.filter((m) => OPEN[m.kod]);
    const own = o.filter((m) => OPEN[m.kod].type === 'own').length, rent = o.length - own;
    return { open, html: `<span class="grp-arrow">${open ? '▾' : '▸'}</span><b>${esc(g.kat || 'Без категория')}</b>
      <span class="grp-n">${g.items.length}</span>
      <span class="grp-stats"><span class="gs free">${g.items.length - o.length} свободни</span>${own ? `<span class="gs own">${own} собствено</span>` : ''}${rent ? `<span class="gs rent">${rent} отдадени</span>` : ''}</span>` };
  };
  const rowHtml = (m) => {
    const a = OPEN[m.kod];
    return `<tr>
      <td class="kod">${esc(m.kod)}</td>
      <td>${esc(m.ime)}${!m.active ? ' <span class="chip ch-off">извън каталога</span>' : ''}</td>
      <td>${statusChip(a)}</td>
      <td>${a ? esc(holderOf(a)) + (a.type === 'rent' && a.rep_name ? `<div class="small muted">${esc(a.rep_name)}</div>` : '') : '<span class="muted">—</span>'}</td>
      <td>${a ? esc(a.location) : '<span class="muted">—</span>'}</td>
      <td class="num">${a ? fmtDate(a.start_date) : ''}</td>
      <td>${a ? confChip(a) : ''}</td>
      <td class="right">${rowActions(m, a)}</td></tr>`;
  };
  const cardHtml = (m) => {
    const a = OPEN[m.kod];
    return `<div class="mcard"><div class="top"><div><span class="kod" style="font-weight:700;color:var(--primary)">${esc(m.kod)}</span> · <span class="name">${esc(m.ime)}</span></div>${statusChip(a)}</div>
      ${a ? `<div class="meta">${esc(holderOf(a))} · ${esc(a.location)} · от ${fmtDate(a.start_date)}</div><div>${confChip(a)}</div>` : ''}
      <div class="acts">${rowActions(m, a)}</div></div>`;
  };
  $('tbody').innerHTML = groups.map((g) => {
    const h = grpHead(g);
    return `<tr class="grp" onclick="toggleGrp('${jsq(g.kat)}')"><td colspan="8">${h.html}</td></tr>` + (h.open ? g.items.map(rowHtml).join('') : '');
  }).join('');
  $('mcards').innerHTML = groups.map((g) => {
    const h = grpHead(g);
    return `<div class="mgrp" onclick="toggleGrp('${jsq(g.kat)}')">${h.html}</div>` + (h.open ? g.items.map(cardHtml).join('') : '');
  }).join('');
  $('btn-grp').hidden = searching || groups.length < 2;
  $('btn-grp').textContent = groups.every((g) => COLLAPSED.has(g.kat)) ? 'Разгъни всички' : 'Свий всички';
}

// Свити групи — пазят се на устройството
let COLLAPSED = new Set();
try { COLLAPSED = new Set(JSON.parse(localStorage.getItem('ic_collapsed') || '[]')); } catch { /* */ }
function saveCollapsed() { try { localStorage.setItem('ic_collapsed', JSON.stringify([...COLLAPSED])); } catch { /* */ } }
function toggleGrp(kat) { COLLAPSED.has(kat) ? COLLAPSED.delete(kat) : COLLAPSED.add(kat); saveCollapsed(); renderTable(); }
function toggleAllGroups() {
  const cats = [...new Set(visibleMachines().map((m) => m.kat))];
  const allClosed = cats.every((c) => COLLAPSED.has(c));
  COLLAPSED = allClosed ? new Set() : new Set(cats);
  saveCollapsed(); renderTable();
}

function statusChip(a) {
  if (!a) return `<span class="chip ch-free">${ICO.ok}Свободна</span>`;
  if (a.type === 'rent') return `<span class="chip ch-rent">${ICO.euro}Отдадена · ${a.price_variant === 'op' ? 'с оператор' : 'без оператор'}</span>`;
  return `<span class="chip ch-own">${ICO.user}Собствено</span>`;
}
function confChip(a) {
  return a.confirmed
    ? `<span class="chip ch-ok" title="${esc(fmtDT(a.confirmed_at))}">${ICO.ok}Да</span>`
    : `<span class="chip ch-wait">${ICO.wait}Чака</span>`;
}
function rowActions(m, a) {
  const k = jsq(m.kod);
  let h = '';
  if (isOp()) {
    if (!a && m.active) h += `<button class="row-btn go" onclick="openAssign('${k}')">${ICO.plus}Зачисли</button> `;
    if (a) {
      h += `<button class="row-btn" onclick="openClose('${jsq(a.id)}')">${ICO.back}Отчисли</button> `;
      if (a.type === 'own') h += `<button class="row-btn" onclick="openTransfer('${jsq(a.id)}')">${ICO.swap}Прехвърли</button> `;
      h += `<button class="row-btn" title="QR код" onclick="showQR('${jsq(a.id)}')">${ICO.qr}</button> `;
    }
  }
  h += `<button class="row-btn" title="История" onclick="openHistory('${k}')">${ICO.hist}</button>`;
  return h;
}

function toggleMenu(e) { e.stopPropagation(); $('admin-menu').classList.toggle('open'); }
document.addEventListener('click', () => $('admin-menu')?.classList.remove('open'));

/* ───────── Помощни полета за формите ───────── */
function employeeField(prefix, selected = '', exclude = '') {
  const opts = D.employees.filter((e) => e.active && e.id !== exclude).sort((a, b) => cmpBg(a.name, b.name))
    .map((e) => `<option value="${esc(e.id)}" ${e.id === selected ? 'selected' : ''}>${esc(e.name)}</option>`).join('');
  return `<div class="fld full"><label>Приел (служител) <span class="req">*</span></label>
    <select id="${prefix}-emp" onchange="$('${prefix}-new').hidden = this.value !== '__new'">
      <option value="">— Изберете служител —</option>${opts}<option value="__new">+ Нов служител…</option></select></div>
    <div class="grid2 full" id="${prefix}-new" hidden>
      <div class="fld"><label>Три имена на новия служител <span class="req">*</span></label><input id="${prefix}-new-name" autocomplete="off"></div>
      <div class="fld"><label>Телефон</label><input id="${prefix}-new-phone" inputmode="tel" autocomplete="off"></div>
    </div>`;
}
function employeePayload(prefix) {
  const v = $(prefix + '-emp').value;
  if (v === '__new') return { new_employee_name: $(prefix + '-new-name').value.trim(), new_employee_phone: $(prefix + '-new-phone').value.trim() };
  return { employee_id: v };
}
const locationsList = () => [...new Set(D.assignments.filter(live).map((a) => a.location).filter(Boolean))].sort(cmpBg);
const condSelect = (id) => `<select id="${id}"><option value="">— Изберете —</option>${D.conditions.map((c) => `<option>${esc(c)}</option>`).join('')}</select>`;

/* ═══════════ ЗАЧИСЛЯВАНЕ ═══════════ */
let asgType = 'own', asgVariant = '', asgRenter = 'internal';
function openAssign(kod = '') {
  if (!isOp()) return;
  asgType = 'own'; asgVariant = ''; asgRenter = 'internal';
  const free = D.machines.filter((m) => m.active && !OPEN[m.kod]).sort((a, b) => cmpBg(a.kat, b.kat) || cmpBg(a.kod, b.kod));
  if (!free.length) return toast('Няма свободни машини', 'error');
  openModal(`${ICO.plus} Зачисляване на машина`, `
    <div class="sec"><div class="sec-title">Машина</div>
      <div class="fld"><label>Машина <span class="req">*</span></label>
        <input type="hidden" id="a-kod">
        <div class="pick" id="pick">
          <input id="a-q" placeholder="Търсете по код, наименование или категория…" autocomplete="off" oninput="fillMachineSelect()" onfocus="fillMachineSelect()">
          <div class="pick-list" id="pick-list"></div>
        </div>
        <div class="pick-sel" id="pick-sel" hidden></div>
      </div></div>
    <div class="sec"><div class="sec-title">Вид</div>
      <div class="opt-cards">
        <button type="button" class="opt active" id="t-own" onclick="setAsgType('own')"><b>Собствено ползване</b><span>Без цена · служител от направлението</span></button>
        <button type="button" class="opt" id="t-rent" onclick="setAsgType('rent')"><b>Отдаване под наем</b><span>Цена мсм · вътрешен или външен наемател</span></button>
      </div></div>
    <div class="sec" id="sec-own"><div class="sec-title">Получател</div><div class="grid2">${employeeField('a')}</div></div>
    <div class="sec" id="sec-rent" hidden><div class="sec-title">Наемател</div>
      <div class="seg" style="margin-bottom:10px"><button type="button" class="active" id="r-int" onclick="setRenter('internal')">Вътрешен (холдинг)</button><button type="button" id="r-ext" onclick="setRenter('external')">Външен клиент</button></div>
      <div class="grid2">
        <div class="fld full" id="r-int-f"><label>Направление / фирма <span class="req">*</span></label><select id="a-rint"><option value="">— Изберете —</option>${D.internalRenters.map((r) => `<option>${esc(r)}</option>`).join('')}</select></div>
        <div class="fld full" id="r-ext-f" hidden><label>Клиент <span class="req">*</span></label>
          <select id="a-cli"><option value="">— Изберете клиент —</option>${D.clients.filter((c) => c.active).sort((a, b) => cmpBg(a.firma, b.firma)).map((c) => `<option value="${esc(c.id)}">${esc(c.firma)}${c.eik ? ' · ЕИК ' + esc(c.eik) : ''}</option>`).join('')}</select>
          <div class="hint">${isAdmin() ? '<button type="button" class="link-btn" onclick="quickClient()">+ Нов клиент</button>' : 'Нов клиент се добавя от администратора.'}</div></div>
        <div class="fld"><label>Представител (приел) <span class="req">*</span></label><input id="a-rep" autocomplete="off"></div>
        <div class="fld"><label>Телефон</label><input id="a-repph" inputmode="tel" autocomplete="off"></div>
      </div>
      <div class="sec-title" style="margin-top:14px">Цена (мсм/ден)</div>
      <div class="opt-cards" id="variants"></div>
    </div>
    <div class="sec"><div class="sec-title">Детайли</div><div class="grid2">
      <div class="fld"><label>Дата на зачисляване <span class="req">*</span></label><input type="date" id="a-date" value="${todayISO()}"></div>
      <div class="fld"><label>Състояние при предаване <span class="req">*</span></label>${condSelect('a-cond')}</div>
      <div class="fld full"><label>Местонахождение (обект) <span class="req">*</span></label><input id="a-loc" list="dl-loc" autocomplete="off"><datalist id="dl-loc">${locationsList().map((l) => `<option value="${esc(l)}">`).join('')}</datalist></div>
      <div class="fld full"><label>Забележка</label><textarea id="a-note" rows="2"></textarea></div>
      <div class="fld full"><label>Оператор (предал)</label><input readonly value="${esc(ME.name || ME.email)}"></div>
    </div></div>`,
    `<button class="btn" onclick="closeModal()">Отказ</button><button class="btn primary" id="a-save" onclick="saveAssign()">${ICO.ok} Зачисли</button>`);
  window._freeMachines = free;
  fillMachineSelect(kod);
}
function fillMachineSelect(pre) {
  if (pre) return pickMachine(pre);
  const words = ($('a-q').value || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  const list = window._freeMachines.filter((m) => { const hay = (m.kod + ' ' + m.ime + ' ' + m.kat).toLowerCase(); return words.every((w) => hay.includes(w)); });
  $('pick-list').innerHTML = list.length
    ? list.slice(0, 60).map((m) => `<button type="button" onclick="pickMachine('${jsq(m.kod)}')"><b>${esc(m.kod)}</b> – ${esc(m.ime)}<span>${esc(m.kat)}</span></button>`).join('') + (list.length > 60 ? `<div class="pick-more">… още ${list.length - 60}, уточнете търсенето</div>` : '')
    : '<div class="pick-more">Няма свободна машина по това търсене</div>';
  $('pick-list').hidden = false;
}
function pickMachine(kod) {
  const m = M[kod];
  if (!m) return;
  $('a-kod').value = kod;
  $('pick').hidden = true;
  $('pick-sel').hidden = false;
  $('pick-sel').innerHTML = `<div><b>${esc(m.kod)}</b> – ${esc(m.ime)}<div class="small muted">${esc(m.kat)}</div></div><button type="button" class="row-btn" onclick="unpickMachine()">Смени</button>`;
  onAssignMachine();
}
function unpickMachine() {
  $('a-kod').value = '';
  $('pick-sel').hidden = true; $('pick').hidden = false;
  $('a-q').value = ''; $('a-q').focus(); fillMachineSelect();
  onAssignMachine();
}
function onAssignMachine() {
  const m = M[$('a-kod').value];
  const box = $('variants');
  if (!m) { box.innerHTML = '<div class="hint full">Първо изберете машина.</div>'; asgVariant = ''; return; }
  const v = (key, label, price) => `<button type="button" class="opt ${asgVariant === key ? 'active' : ''}" ${price == null ? 'disabled' : ''} onclick="setVariant('${key}')"><b>${label}</b><span>${price == null ? 'Няма цена в каталога' : money(price) + ' / мсм'}</span></button>`;
  if (asgVariant === 'op' && m.cena_op == null) asgVariant = '';
  if (asgVariant === 'bez' && m.cena_bez == null) asgVariant = '';
  box.innerHTML = v('op', 'С оператор', m.cena_op) + v('bez', 'Без оператор', m.cena_bez);
}
function setVariant(k) { asgVariant = k; onAssignMachine(); }
function setAsgType(t) {
  asgType = t;
  $('t-own').classList.toggle('active', t === 'own'); $('t-rent').classList.toggle('active', t === 'rent');
  $('sec-own').hidden = t !== 'own'; $('sec-rent').hidden = t !== 'rent';
}
function setRenter(r) {
  asgRenter = r;
  $('r-int').classList.toggle('active', r === 'internal'); $('r-ext').classList.toggle('active', r === 'external');
  $('r-int-f').hidden = r !== 'internal'; $('r-ext-f').hidden = r !== 'external';
}
async function saveAssign() {
  const kod = $('a-kod').value;
  if (!kod) return toast('Изберете машина', 'error');
  const p = { kod, type: asgType, start_date: $('a-date').value, location: $('a-loc').value.trim(), condition: $('a-cond').value, note: $('a-note').value.trim() };
  if (!p.start_date) return toast('Въведете дата', 'error');
  if (asgType === 'own') {
    Object.assign(p, employeePayload('a'));
    if (!p.employee_id && !p.new_employee_name) return toast('Изберете служител', 'error');
  } else {
    if (!asgVariant) return toast('Изберете цена: с оператор или без оператор', 'error');
    Object.assign(p, { price_variant: asgVariant, renter_type: asgRenter, rep_name: $('a-rep').value.trim(), rep_phone: $('a-repph').value.trim() });
    if (asgRenter === 'internal') { p.renter_internal = $('a-rint').value; if (!p.renter_internal) return toast('Изберете наемател', 'error'); }
    else { p.client_id = $('a-cli').value; if (!p.client_id) return toast('Изберете клиент', 'error'); }
    if (!p.rep_name) return toast('Въведете представител на наемателя', 'error');
  }
  if (!p.location) return toast('Въведете местонахождение', 'error');
  if (!p.condition) return toast('Изберете състояние', 'error');
  const b = $('a-save'); b.disabled = true;
  try {
    const r = await api('assign', p);
    await loadData();
    toast('Машината е зачислена', 'success');
    showQR(r.id, true);
  } catch (e) { toast(e.message, 'error'); b.disabled = false; }
}

async function quickClient() {
  const firma = prompt('Фирма на клиента:');
  if (!firma) return;
  const eik = prompt('ЕИК (по желание):') || '';
  try {
    const r = await api('client-save', { firma, eik });
    await loadData();
    const sel = $('a-cli');
    if (sel) {
      sel.innerHTML = '<option value="">— Изберете клиент —</option>' + D.clients.filter((c) => c.active).sort((a, b) => cmpBg(a.firma, b.firma)).map((c) => `<option value="${esc(c.id)}">${esc(c.firma)}${c.eik ? ' · ЕИК ' + esc(c.eik) : ''}</option>`).join('');
      sel.value = r.id;
    }
    toast('Клиентът е добавен', 'success');
  } catch (e) { toast(e.message, 'error'); }
}

/* ═══════════ QR ЗА ПОТВЪРЖДЕНИЕ ═══════════ */
function showQR(id, fresh = false) {
  const a = D.assignments.find((x) => x.id === id);
  if (!a || !a.token) return toast('Няма личен линк за това зачисляване', 'error');
  const m = M[a.machine_kod] || {};
  const url = BASE_URL + '?k=' + a.token;
  openModal(`${ICO.qr} QR код за потвърждение`, `
    ${fresh ? '<div class="info-box ok" style="margin-bottom:12px"><b>Записано.</b> Нека приемащият сканира кода с камерата на телефона си и натисне „Потвърждавам“.</div>' : ''}
    <div class="mach"><h3>${esc(a.machine_kod)} – ${esc(m.ime || '')}</h3>
      <div class="kv"><span>${a.type === 'rent' ? 'Наемател' : 'Приел'}</span><b>${esc(holderOf(a))}</b></div>
      ${a.type === 'rent' ? `<div class="kv"><span>Представител</span><b>${esc(a.rep_name || '')}</b></div><div class="kv"><span>Цена</span><b>${money(a.price)} / мсм (${a.price_variant === 'op' ? 'с оператор' : 'без оператор'})</b></div>` : ''}
      <div class="kv"><span>Статус</span><b id="qr-st">${a.confirmed ? 'Потвърдено ' + fmtDT(a.confirmed_at) : 'Чака потвърждение'}</b></div></div>
    <div class="qr-box">${qrSvg(url)}</div>
    <div class="hint" style="text-align:center;margin-bottom:10px">${a.type === 'own' ? 'Страницата остава на телефона на служителя като „Моята машина“ — с нея той може да я прехвърли на колега.' : 'Резервен вариант: изпратете линка по Viber/SMS/имейл.'}</div>
    <div class="copy-row"><input readonly value="${esc(url)}"><button class="btn" onclick="copyText('${jsq(url)}')">${ICO.copy}</button>${navigator.share ? `<button class="btn" onclick="navigator.share({title:'Потвърждение на машина',url:'${jsq(url)}'}).catch(()=>{})">${ICO.share}</button>` : ''}</div>`,
    `<button class="btn" onclick="printProtocol('${jsq(a.id)}')">${ICO.print} Протокол</button><button class="btn primary" onclick="closeModal(); loadData()">Готово</button>`);
  if (!a.confirmed) {
    stopPolling();
    pollTimer = setInterval(async () => {
      try {
        const r = await api('me-get', { token: a.token }, false);
        if (r.data.confirmed) {
          stopPolling();
          const st = $('qr-st');
          if (st) { st.textContent = 'Потвърдено ' + fmtDT(r.data.confirmed_at); st.style.color = '#0b6b4a'; }
          toast('Получаването е потвърдено', 'success');
          loadData();
        }
      } catch { /* следващ опит */ }
    }, 4000);
  }
}

/* ═══════════ ОТЧИСЛЯВАНЕ ═══════════ */
function openClose(id) {
  const a = D.assignments.find((x) => x.id === id);
  if (!a) return;
  const m = M[a.machine_kod] || {};
  const rentCalc = a.type === 'rent' ? `<div class="info-box" id="c-calc" style="margin-top:12px"></div>` : '';
  openModal(`${ICO.back} Отчисляване на машина`, `
    <div class="mach" style="margin-bottom:14px"><h3>${esc(a.machine_kod)} – ${esc(m.ime || '')}</h3>
      <div class="kv"><span>${a.type === 'rent' ? 'Наемател' : 'При'}</span><b>${esc(holderOf(a))}</b></div>
      <div class="kv"><span>Зачислена на</span><b>${fmtDate(a.start_date)}</b></div>
      <div class="kv"><span>Местонахождение</span><b>${esc(a.location)}</b></div></div>
    <div class="grid2">
      <div class="fld"><label>Дата на отчисляване <span class="req">*</span></label><input type="date" id="c-date" value="${todayISO()}" min="${a.start_date}" oninput="calcClose('${jsq(id)}')"></div>
      <div class="fld"><label>Състояние при връщане <span class="req">*</span></label>${condSelect('c-cond')}</div>
      <div class="fld full"><label>Предал (върнал) <span class="req">*</span></label><input id="c-by" value="${esc(a.type === 'rent' ? (a.rep_name || '') : holderOf(a))}"></div>
      <div class="fld full"><label>Забележка</label><textarea id="c-note" rows="2"></textarea></div>
      <div class="fld full"><label>Оператор (приел)</label><input readonly value="${esc(ME.name || ME.email)}"></div>
    </div>${rentCalc}`,
    `<button class="btn" onclick="closeModal()">Отказ</button><button class="btn red" id="c-save" onclick="saveClose('${jsq(id)}')">${ICO.back} Отчисли</button>`);
  calcClose(id);
}
function calcClose(id) {
  const a = D.assignments.find((x) => x.id === id);
  const box = $('c-calc');
  if (!box || !a) return;
  const end = $('c-date').value;
  if (!end || end < a.start_date) { box.innerHTML = 'Невалидна дата'; return; }
  const d = daysIncl(a.start_date, end);
  box.innerHTML = `<div class="sum-line"><span>${fmtDate(a.start_date)} – ${fmtDate(end)}: ${d} дни × ${money(a.price)}</span><span>${money(d * a.price)}</span></div>`;
}
async function saveClose(id) {
  const p = { id, end_date: $('c-date').value, condition: $('c-cond').value, returned_by: $('c-by').value.trim(), note: $('c-note').value.trim() };
  if (!p.end_date) return toast('Въведете дата', 'error');
  if (!p.condition) return toast('Изберете състояние', 'error');
  if (!p.returned_by) return toast('Въведете кой връща машината', 'error');
  const b = $('c-save'); b.disabled = true;
  try {
    await api('close', p);
    await loadData();
    toast('Машината е отчислена', 'success');
    openModal(`${ICO.ok} Отчислена`, '<div class="info-box ok">Машината е отчислена и вече е свободна.</div>',
      `<button class="btn" onclick="printProtocol('${jsq(id)}', true)">${ICO.print} Протокол за връщане</button><button class="btn primary" onclick="closeModal()">Готово</button>`);
  } catch (e) { toast(e.message, 'error'); b.disabled = false; }
}

/* ═══════════ ПРЕХВЪРЛЯНЕ (от оператор) ═══════════ */
function openTransfer(id) {
  const a = D.assignments.find((x) => x.id === id);
  if (!a) return;
  const m = M[a.machine_kod] || {};
  openModal(`${ICO.swap} Прехвърляне на машина`, `
    <div class="mach" style="margin-bottom:14px"><h3>${esc(a.machine_kod)} – ${esc(m.ime || '')}</h3>
      <div class="kv"><span>Сега е при</span><b>${esc(holderOf(a))}</b></div>
      <div class="kv"><span>От дата</span><b>${fmtDate(a.start_date)}</b></div></div>
    <div class="grid2">${employeeField('tr', '', a.employee_id)}
      <div class="fld"><label>Дата <span class="req">*</span></label><input type="date" id="tr-date" value="${todayISO()}" min="${a.start_date}"></div>
      <div class="fld"><label>Състояние <span class="req">*</span></label>${condSelect('tr-cond')}</div>
      <div class="fld full"><label>Местонахождение</label><input id="tr-loc" value="${esc(a.location)}" list="dl-loc2"><datalist id="dl-loc2">${locationsList().map((l) => `<option value="${esc(l)}">`).join('')}</datalist></div>
      <div class="fld full"><label>Забележка</label><textarea id="tr-note" rows="2"></textarea></div>
    </div>
    <div class="hint" style="margin-top:8px">Новият служител потвърждава с QR код. Работниците могат да прехвърлят и сами — от своята страница „Моята машина“.</div>`,
    `<button class="btn" onclick="closeModal()">Отказ</button><button class="btn primary" id="tr-save" onclick="saveTransfer('${jsq(id)}')">${ICO.swap} Прехвърли</button>`);
}
async function saveTransfer(id) {
  const p = { id, date: $('tr-date').value, condition: $('tr-cond').value, location: $('tr-loc').value.trim(), note: $('tr-note').value.trim(), ...employeePayload('tr') };
  if (!p.employee_id && !p.new_employee_name) return toast('Изберете служител', 'error');
  if (!p.condition) return toast('Изберете състояние', 'error');
  const b = $('tr-save'); b.disabled = true;
  try {
    const r = await api('transfer', p);
    await loadData();
    toast('Машината е прехвърлена', 'success');
    showQR(r.id, true);
  } catch (e) { toast(e.message, 'error'); b.disabled = false; }
}

/* ═══════════ ИСТОРИЯ ═══════════ */
let SHOW_ANNULLED = false;
function openHistory(kod) {
  const m = M[kod] || {};
  const all = D.assignments.filter((a) => a.machine_kod === kod).sort((a, b) => cmpBg(b.start_date, a.start_date) || cmpBg(b.created_at, a.created_at));
  const lastLive = all.find(live);
  const list = all.filter((a) => live(a) || (SHOW_ANNULLED && isManager()));
  const nAnn = all.length - all.filter(live).length;
  const ORIG = { assign: 'Зачисляване', transfer_worker: 'Прехвърляне между работници (QR)', transfer_operator: 'Прехвърляне от оператор' };
  const body = list.length ? `<div class="tl">${list.map((a) => {
    if (!live(a)) {
      return `<div class="tl-item annulled"><div class="h"><s>${fmtDate(a.start_date)} – ${a.end_date ? fmtDate(a.end_date) : '…'} · ${esc(holderOf(a))}</s> <span class="chip ch-red">Анулиран</span></div>
        <div class="d">${esc(fmtDT(a.annulled_at))} · ${esc(a.annulled_by || '')} · причина: <b>${esc(a.annul_reason || '')}</b></div></div>`;
    }
    const end = a.end_date || todayISO();
    const d = daysIncl(a.start_date, end);
    const acts = isManager() ? ` · <button class="link-btn small" onclick="openEdit('${jsq(a.id)}')">${ICO.edit} Коригирай</button>${a === lastLive ? ` · <button class="link-btn small" style="color:var(--red)" onclick="openAnnul('${jsq(a.id)}')">${ICO.trash} Анулирай</button>` : ''}` : '';
    return `<div class="tl-item ${a.type}">
      <div class="h">${fmtDate(a.start_date)} – ${a.end_date ? fmtDate(a.end_date) : '<span class="chip ch-own">в момента</span>'} ${statusChip(a)} ${confChip(a)}</div>
      <div><b>${esc(holderOf(a))}</b>${a.type === 'rent' && a.rep_name ? ' · ' + esc(a.rep_name) : ''} · ${esc(a.location)}</div>
      <div class="d">${ORIG[a.origin] || ''} · оператор: ${esc(a.operator_name || a.operator_email)} · състояние: ${esc(a.condition_start)}${a.note_start ? ' · ' + esc(a.note_start) : ''}</div>
      ${a.type === 'rent' ? `<div class="d">${d} дни × ${money(a.price)} = <b>${money(d * a.price)}</b>${a.end_date ? '' : ' (до днес)'}</div>` : `<div class="d">${d} дни</div>`}
      ${a.end_date ? `<div class="d">${a.end_reason === 'transfer' ? 'Прехвърлена' : 'Върната'} · предал: ${esc(a.returned_by || '')} · състояние: ${esc(a.condition_end || '')}${a.note_end ? ' · ' + esc(a.note_end) : ''}</div>` : ''}
      ${a.updated_at && isManager() ? `<div class="d" style="color:#8a5a00">Коригирано ${esc(fmtDT(a.updated_at))} · ${esc(a.updated_by || '')} · ${esc(a.update_reason || '')}</div>` : ''}
      <div style="margin-top:4px"><button class="link-btn small" onclick="printProtocol('${jsq(a.id)}')">${ICO.print} Протокол</button>${a.end_date && a.end_reason === 'return' ? ` · <button class="link-btn small" onclick="printProtocol('${jsq(a.id)}', true)">Протокол за връщане</button>` : ''}${acts}</div>
    </div>`;
  }).join('')}</div>` : '<div class="empty">Машината още не е зачислявана.</div>';
  const toggle = isManager() && nAnn ? `<label class="small" style="display:flex;gap:6px;align-items:center;margin-bottom:10px;cursor:pointer"><input type="checkbox" ${SHOW_ANNULLED ? 'checked' : ''} onchange="SHOW_ANNULLED=this.checked;openHistory('${jsq(kod)}')"> Покажи анулирани (${nAnn})</label>` : '';
  openModal(`${ICO.hist} ${esc(kod)} – ${esc(m.ime || '')}`, `
    <div class="info-box" style="margin-bottom:14px">${esc(m.kat || '')} · с оператор: <b>${money(m.cena_op)}</b> · без оператор: <b>${money(m.cena_bez)}</b> / мсм</div>${toggle}${body}`,
    `<button class="btn primary" onclick="closeModal()">Затвори</button>`, true);
}

/* ═══════════ КОРЕКЦИЯ И АНУЛИРАНЕ (Отговорник механизация, Админ) ═══════════ */
function openEdit(id) {
  const a = D.assignments.find((x) => x.id === id);
  if (!a || !live(a)) return;
  const m = M[a.machine_kod] || {};
  const cond = (sid, val) => `<select id="${sid}">${D.conditions.map((c) => `<option ${c === val ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>`;
  openModal(`${ICO.edit} Корекция на запис`, `
    <div class="mach" style="margin-bottom:14px"><h3>${esc(a.machine_kod)} – ${esc(m.ime || '')}</h3>
      <div class="kv"><span>${a.type === 'rent' ? 'Наемател' : 'При'}</span><b>${esc(holderOf(a))}</b></div></div>
    <div class="hint" style="margin-bottom:10px">Машина, вид, служител и наемател не се коригират — за тях анулирайте записа и направете ново зачисляване.</div>
    <div class="grid2">
      <div class="fld"><label>Дата на зачисляване</label><input type="date" id="e-start" value="${a.start_date}"></div>
      ${a.end_date ? `<div class="fld"><label>Дата на отчисляване</label><input type="date" id="e-end" value="${a.end_date}"></div>` : '<div></div>'}
      <div class="fld full"><label>Местонахождение</label><input id="e-loc" value="${esc(a.location)}"></div>
      <div class="fld"><label>Състояние при предаване</label>${cond('e-cs', a.condition_start)}</div>
      ${a.end_date ? `<div class="fld"><label>Състояние при връщане</label>${cond('e-ce', a.condition_end)}</div>` : '<div></div>'}
      <div class="fld full"><label>Забележка при предаване</label><textarea id="e-ns" rows="2">${esc(a.note_start || '')}</textarea></div>
      ${a.end_date ? `<div class="fld"><label>Върнал</label><input id="e-rb" value="${esc(a.returned_by || '')}"></div><div class="fld"><label>Забележка при връщане</label><input id="e-ne" value="${esc(a.note_end || '')}"></div>` : ''}
      ${a.type === 'rent' ? `<div class="fld"><label>Представител</label><input id="e-rep" value="${esc(a.rep_name || '')}"></div>
        <div class="fld"><label>Телефон</label><input id="e-repph" value="${esc(a.rep_phone || '')}"></div>
        <div class="fld"><label>Цена мсм (€) — ${a.price_variant === 'op' ? 'с оператор' : 'без оператор'}</label><input id="e-price" type="number" step="0.01" min="0" value="${a.price}"></div><div></div>` : ''}
      <div class="fld full"><label>Причина за корекцията <span class="req">*</span></label><input id="e-reason" placeholder="напр. грешна дата при въвеждане"></div>
    </div>`,
    `<button class="btn" onclick="openHistory('${jsq(a.machine_kod)}')">Отказ</button><button class="btn primary" id="e-save" onclick="saveEdit('${jsq(id)}')">${ICO.ok} Запази</button>`);
}
async function saveEdit(id) {
  const a = D.assignments.find((x) => x.id === id);
  const v = (i) => $(i) ? $(i).value.trim() : undefined;
  const p = { id, reason: v('e-reason'), start_date: v('e-start'), end_date: v('e-end'), location: v('e-loc'), condition_start: v('e-cs'),
    condition_end: v('e-ce'), note_start: v('e-ns'), note_end: v('e-ne'), returned_by: v('e-rb'), rep_name: v('e-rep'), rep_phone: v('e-repph'), price: v('e-price') };
  Object.keys(p).forEach((k) => p[k] === undefined && delete p[k]);
  if (!p.reason) return toast('Въведете причина за корекцията', 'error');
  const b = $('e-save'); b.disabled = true;
  try { await api('asg-edit', p); await loadData(); toast('Корекцията е записана', 'success'); openHistory(a.machine_kod); }
  catch (e) { toast(e.message, 'error'); b.disabled = false; }
}
function openAnnul(id) {
  const a = D.assignments.find((x) => x.id === id);
  if (!a) return;
  const m = M[a.machine_kod] || {};
  const back = !a.end_date && a.prev_id ? '<div class="info-box" style="margin-top:10px">Записът е получен с прехвърляне — машината ще се върне при предишния служител.</div>'
    : !a.end_date ? '<div class="info-box" style="margin-top:10px">Машината ще стане свободна.</div>' : '';
  openModal(`${ICO.trash} Анулиране на запис`, `
    <div class="mach"><h3>${esc(a.machine_kod)} – ${esc(m.ime || '')}</h3>
      <div class="kv"><span>${a.type === 'rent' ? 'Наемател' : 'При'}</span><b>${esc(holderOf(a))}</b></div>
      <div class="kv"><span>Период</span><b>${fmtDate(a.start_date)} – ${a.end_date ? fmtDate(a.end_date) : 'сега'}</b></div></div>
    ${back}
    <div class="fld" style="margin-top:12px"><label>Причина за анулирането <span class="req">*</span></label><input id="an-reason" placeholder="напр. грешно избрана машина"></div>
    <div class="hint">Записът ще изчезне от историята и справките. Вижда се само при „Покажи анулирани“.</div>`,
    `<button class="btn" onclick="openHistory('${jsq(a.machine_kod)}')">Отказ</button><button class="btn red" id="an-go" onclick="doAnnul('${jsq(id)}')">${ICO.trash} Анулирай</button>`);
}
async function doAnnul(id) {
  const a = D.assignments.find((x) => x.id === id);
  const reason = $('an-reason').value.trim();
  if (!reason) return toast('Въведете причина за анулирането', 'error');
  const b = $('an-go'); b.disabled = true;
  try { await api('asg-annul', { id, reason }); await loadData(); toast('Записът е анулиран', 'success'); openHistory(a.machine_kod); }
  catch (e) { toast(e.message, 'error'); b.disabled = false; }
}

/* ═══════════ ПРОТОКОЛ (печат) ═══════════ */
function printProtocol(id, isReturn = false) {
  const a = D.assignments.find((x) => x.id === id);
  if (!a) return;
  const m = M[a.machine_kod] || {};
  const no = String(a.id).slice(0, 8).toUpperCase();
  const date = isReturn ? a.end_date : a.start_date;
  const renterName = a.type === 'rent' ? holderOf(a) : 'Инфраструктурно строителство';
  const recipient = isReturn ? 'Райкомерс Конструкшън – ' + (a.closed_by || '') : (a.type === 'rent' ? `${renterName}, представител: ${a.rep_name || ''}` : holderOf(a));
  const giver = isReturn ? (a.returned_by || '') : `Райкомерс Конструкшън – ${a.operator_name || a.operator_email}`;
  const row = (k, v) => `<tr><td class="k">${k}</td><td>${esc(v)}</td></tr>`;
  let rent = '';
  if (a.type === 'rent') {
    rent = row('Вид', 'Отдаване под наем') + row('Наемател', renterName) +
      row('Вариант / цена', `${a.price_variant === 'op' ? 'С оператор' : 'Без оператор'} – ${money(a.price)} / мсм`);
    if (isReturn) { const d = daysIncl(a.start_date, a.end_date); rent += row('Период', `${fmtDate(a.start_date)} – ${fmtDate(a.end_date)} (${d} дни)`) + row('Стойност', money(d * a.price)); }
  } else rent = row('Вид', 'Собствено ползване');
  const confirmLine = !isReturn && a.confirmed ? `<p class="conf">✔ Получаването е потвърдено електронно от приемащия (QR код) на ${fmtDT(a.confirmed_at)}.</p>` : '';
  const html = `<!DOCTYPE html><html lang="bg"><head><meta charset="utf-8"><title>Протокол ${no}</title>
  <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;600;700&display=swap" rel="stylesheet">
  <style>body{font-family:'IBM Plex Sans',Arial,sans-serif;color:#18202e;max-width:760px;margin:24px auto;padding:0 24px;font-size:13.5px}
  .hd{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #13296b;padding-bottom:12px}
  .hd img{height:44px}.hd .r{text-align:right;font-size:12px;color:#5b6678}
  h1{text-align:center;font-size:18px;margin:22px 0 4px;letter-spacing:.5px;color:#13296b}.sub{text-align:center;color:#5b6678;margin-bottom:18px}
  table{width:100%;border-collapse:collapse;margin:10px 0}td{border:1px solid #c9d2de;padding:7px 10px;vertical-align:top}td.k{width:34%;background:#f2f5fc;font-weight:600}
  .sig{display:flex;justify-content:space-between;margin-top:56px;gap:40px}.sig div{flex:1;border-top:1px solid #18202e;padding-top:6px;text-align:center;font-size:12px}
  .conf{background:#e9f7f1;border:1px solid #bfe6d3;padding:8px 10px;border-radius:6px;color:#0b6b4a}
  @media print{body{margin:0}.noprint{display:none}}</style></head><body>
  <div class="hd"><img src="${BASE_URL.replace(/[^/]*$/, '')}logo.png" alt=""><div class="r">Райкомерс Конструкшън<br>Инфраструктурно строителство</div></div>
  <h1>ПРИЕМНО-ПРЕДАВАТЕЛЕН ПРОТОКОЛ</h1>
  <div class="sub">${isReturn ? 'за връщане на машина' : 'за предаване на машина'} · № ${no} · ${fmtDate(date)}</div>
  <table>${row('Машина', `${a.machine_kod} – ${m.ime || ''}`)}${row('Категория', m.kat || '')}${rent}
  ${row('Предал', giver)}${row('Приел', recipient)}${row('Местонахождение', a.location)}
  ${row('Състояние', isReturn ? (a.condition_end || '') : a.condition_start)}
  ${(isReturn ? a.note_end : a.note_start) ? row('Забележка', isReturn ? a.note_end : a.note_start) : ''}</table>
  ${confirmLine}
  <div class="sig"><div>Предал: ${esc(giver)}</div><div>Приел: ${esc(recipient)}</div></div>
  <p class="noprint" style="text-align:center;margin-top:30px"><button onclick="print()" style="padding:10px 22px;font-size:14px">Печат / PDF</button></p>
  <script>window.onload=()=>setTimeout(()=>print(),400)<\/script></body></html>`;
  const w = window.open('', '_blank');
  if (!w) return toast('Разрешете изскачащите прозорци за протокола', 'error');
  w.document.write(html); w.document.close();
}

/* ═══════════ СПРАВКА ═══════════ */
function openReport() {
  const now = todayISO();
  const first = now.slice(0, 8) + '01';
  const last = new Date(Date.UTC(+now.slice(0, 4), +now.slice(5, 7), 0)).toISOString().slice(0, 10);
  const renters = [...D.internalRenters, ...D.clients.map((c) => c.firma)].sort(cmpBg);
  const cats = [...new Set(D.machines.map((m) => m.kat).filter(Boolean))].sort(cmpBg);
  openModal(`<svg class="ico" viewBox="0 0 24 24"><path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/></svg> Справка за ползване и отдаване под наем`, `
    <div class="grid2" style="grid-template-columns:repeat(4,1fr)">
      <div class="fld"><label>Месец</label><input type="month" id="r-month" value="${now.slice(0, 7)}" onchange="setReportMonth()"></div>
      <div class="fld"><label>От</label><input type="date" id="r-from" value="${first}" onchange="runReport()"></div>
      <div class="fld"><label>До</label><input type="date" id="r-to" value="${last}" onchange="runReport()"></div>
      <div class="fld"><label>Вид</label><select id="r-type" onchange="runReport()"><option value="rent">Отдадени под наем</option><option value="own">Собствено ползване</option><option value="">Всички</option></select></div>
      <div class="fld"><label>Наемател</label><select id="r-renter" onchange="runReport()"><option value="">Всички</option>${renters.map((r) => `<option>${esc(r)}</option>`).join('')}</select></div>
      <div class="fld"><label>Категория</label><select id="r-cat" onchange="runReport()"><option value="">Всички</option>${cats.map((c) => `<option>${esc(c)}</option>`).join('')}</select></div>
      <div class="fld full" style="grid-column:span 2"><label>Машина</label><input id="r-q" placeholder="код или наименование" oninput="runReport()"></div>
    </div>
    <div id="r-out" style="margin-top:14px"></div>`,
    `<button class="btn" onclick="exportReport()">${ICO.dl} Excel</button><button class="btn primary" onclick="closeModal()">Затвори</button>`, true);
  runReport();
}
function setReportMonth() {
  const v = $('r-month').value;
  if (!v) return;
  $('r-from').value = v + '-01';
  $('r-to').value = new Date(Date.UTC(+v.slice(0, 4), +v.slice(5, 7), 0)).toISOString().slice(0, 10);
  runReport();
}
let REPORT = { rows: [], sums: [] };
function runReport() {
  const from = $('r-from').value, to = $('r-to').value;
  const type = $('r-type').value, renter = $('r-renter').value, cat = $('r-cat').value, q = $('r-q').value.trim().toLowerCase();
  if (!from || !to || to < from) { $('r-out').innerHTML = '<div class="info-box warn">Невалиден период</div>'; return; }
  const today = todayISO();
  const rows = [];
  for (const a of D.assignments) {
    if (!live(a)) continue;
    if (type && a.type !== type) continue;
    const end = a.end_date || (to < today ? to : today);
    const s = a.start_date > from ? a.start_date : from;
    const e = end < to ? end : to;
    if (e < s) continue;
    const m = M[a.machine_kod] || {};
    if (cat && m.kat !== cat) continue;
    const holder = holderOf(a);
    if (renter && (a.type !== 'rent' || holder !== renter)) continue;
    if (q && !(a.machine_kod + ' ' + (m.ime || '')).toLowerCase().includes(q)) continue;
    const days = daysIncl(s, e);
    rows.push({
      kod: a.machine_kod, ime: m.ime || '', kat: m.kat || '', type: a.type, holder,
      rep: a.rep_name || '', variant: a.type === 'rent' ? (a.price_variant === 'op' ? 'с оператор' : 'без оператор') : '',
      from: s, to: e, open: !a.end_date, days, price: a.type === 'rent' ? Number(a.price) : null,
      sum: a.type === 'rent' ? Math.round(days * Number(a.price) * 100) / 100 : null, location: a.location,
    });
  }
  rows.sort((x, y) => cmpBg(x.holder, y.holder) || cmpBg(x.kod, y.kod) || cmpBg(x.from, y.from));
  const byRenter = {};
  for (const r of rows.filter((r) => r.type === 'rent')) {
    byRenter[r.holder] ??= { renter: r.holder, count: 0, days: 0, sum: 0 };
    byRenter[r.holder].count++; byRenter[r.holder].days += r.days; byRenter[r.holder].sum += r.sum;
  }
  const sums = Object.values(byRenter).sort((a, b) => cmpBg(a.renter, b.renter));
  REPORT = { rows, sums, from, to };
  const total = sums.reduce((t, s) => t + s.sum, 0);
  $('r-out').innerHTML = (sums.length ? `
    <div class="sec-title">Обобщение по наемател (основа за фактуриране)</div>
    <table class="mini-tbl" style="margin-bottom:16px"><thead><tr><th>Наемател</th><th class="num">Позиции</th><th class="num">Дни (мсм)</th><th style="text-align:right">Сума</th></tr></thead><tbody>
    ${sums.map((s) => `<tr><td><b>${esc(s.renter)}</b></td><td class="num">${s.count}</td><td class="num">${s.days}</td><td class="num" style="text-align:right"><b>${money(s.sum)}</b></td></tr>`).join('')}
    <tr><td><b>Общо</b></td><td></td><td></td><td class="num" style="text-align:right"><b>${money(total)}</b></td></tr></tbody></table>` : '') +
    (rows.length ? `<div class="sec-title">Детайли (${rows.length})</div><div class="tbl-wrap" style="display:block"><table class="mini-tbl"><thead><tr><th>Машина</th><th>${type === 'own' ? 'Служител' : 'При / наемател'}</th><th>Вариант</th><th>Период</th><th class="num">Дни</th><th style="text-align:right">Цена</th><th style="text-align:right">Сума</th></tr></thead><tbody>
    ${rows.map((r) => `<tr><td><b>${esc(r.kod)}</b> ${esc(r.ime)}</td><td>${esc(r.holder)}${r.rep ? `<div class="small muted">${esc(r.rep)}</div>` : ''}</td><td>${r.type === 'rent' ? esc(r.variant) : '<span class="muted">собствено</span>'}</td><td class="num">${fmtDate(r.from)} – ${fmtDate(r.to)}${r.open ? ' *' : ''}</td><td class="num">${r.days}</td><td class="num" style="text-align:right">${r.price != null ? money(r.price) : ''}</td><td class="num" style="text-align:right">${r.sum != null ? money(r.sum) : ''}</td></tr>`).join('')}
    </tbody></table></div><div class="hint">* Активно — изчислено до края на периода или до днес. Дните са календарни, включително първия и последния.</div>`
    : '<div class="empty">Няма данни за избрания период.</div>');
}
function exportReport() {
  if (!window.XLSX) return toast('Библиотеката за Excel още се зарежда', 'error');
  const { rows, sums, from, to } = REPORT;
  const wb = XLSX.utils.book_new();
  if (sums.length) {
    const s = sums.map((x) => ({ 'Наемател': x.renter, 'Позиции': x.count, 'Дни (мсм)': x.days, 'Сума (€)': Math.round(x.sum * 100) / 100 }));
    s.push({ 'Наемател': 'ОБЩО', 'Позиции': '', 'Дни (мсм)': '', 'Сума (€)': Math.round(sums.reduce((t, x) => t + x.sum, 0) * 100) / 100 });
    const ws = XLSX.utils.json_to_sheet(s); ws['!cols'] = [{ wch: 40 }, { wch: 10 }, { wch: 12 }, { wch: 14 }];
    XLSX.utils.book_append_sheet(wb, ws, 'Обобщение');
  }
  const d = rows.map((r) => ({
    'Код': r.kod, 'Наименование': r.ime, 'Категория': r.kat, 'Вид': r.type === 'rent' ? 'Отдадена под наем' : 'Собствено ползване',
    'При / наемател': r.holder, 'Представител': r.rep, 'Вариант': r.variant, 'Местонахождение': r.location,
    'От': fmtDate(r.from), 'До': fmtDate(r.to) + (r.open ? ' (активно)' : ''), 'Дни': r.days,
    'Цена мсм (€)': r.price ?? '', 'Сума (€)': r.sum ?? '',
  }));
  const ws2 = XLSX.utils.json_to_sheet(d.length ? d : [{ 'Код': 'Няма данни' }]);
  ws2['!cols'] = [{ wch: 10 }, { wch: 34 }, { wch: 18 }, { wch: 10 }, { wch: 32 }, { wch: 20 }, { wch: 14 }, { wch: 22 }, { wch: 11 }, { wch: 20 }, { wch: 6 }, { wch: 12 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(wb, ws2, 'Детайли');
  XLSX.writeFile(wb, `Spravka_Mashini_IS_${from}_${to}.xlsx`);
}
function exportTable() {
  if (!window.XLSX) return toast('Библиотеката за Excel още се зарежда', 'error');
  const rows = visibleMachines().sort((x, y) => cmpBg(x.kat, y.kat) || cmpBg(x.kod, y.kod)).map((m) => {
    const a = OPEN[m.kod];
    return { 'Код': m.kod, 'Наименование': m.ime, 'Категория': m.kat, 'Статус': !a ? 'Свободна' : a.type === 'rent' ? 'Отдадена под наем' : 'Собствено ползване',
      'При кого': a ? holderOf(a) : '', 'Представител': a?.rep_name || '', 'Местонахождение': a?.location || '', 'От дата': a ? fmtDate(a.start_date) : '',
      'Потвърдено': a ? (a.confirmed ? 'Да' : 'Не') : '', 'Цена с оператор': m.cena_op ?? '', 'Цена без оператор': m.cena_bez ?? '' };
  });
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Машини');
  XLSX.writeFile(wb, `Mashini_IS_${todayISO()}.xlsx`);
}

/* ═══════════ АДМИН: ИМПОРТ ═══════════ */
let IMPORT_ROWS = [];
function openImport() {
  IMPORT_ROWS = [];
  const nm = todayISO().slice(0, 7);
  openModal(`${ICO.dl} Импорт на машини от Excel`, `
    <div class="info-box" style="margin-bottom:12px">Файлът трябва да има заглавен ред с колони:
      <b>Означение</b> (или <b>Код</b>) · <b>Наименование</b> · <b>Категория</b> · <b>Цена с оператор</b> · <b>Цена без оператор</b>.
      Редовете без код се пропускат. Форматирайте колоната с кода като <b>текст</b>, за да се запазят водещите нули.</div>
    <div class="grid2">
      <div class="fld full"><label>Excel файл</label><input type="file" id="im-file" accept=".xlsx,.xls,.csv" onchange="readImport(this.files[0])"></div>
      <div class="fld"><label>Режим</label><select id="im-mode"><option value="upsert">Добави / обнови</option><option value="replace">Замени целия каталог</option></select>
        <div class="hint">„Замени“ изважда от каталога машините, които ги няма във файла (историята им се пази).</div></div>
      <div class="fld"><label>Новите цени важат от (по желание)</label><input type="month" id="im-from" value="${nm}"><div class="hint">Записва се в историята на цените. Цената на вече отдадените машини не се променя.</div></div>
    </div>
    <div id="im-prev" style="margin-top:12px"></div>`,
    `<button class="btn" onclick="closeModal()">Отказ</button><button class="btn primary" id="im-go" onclick="doImport()" disabled>${ICO.ok} Импортирай</button>`, true);
}
async function readImport(file) {
  if (!file) return;
  if (!window.XLSX) return toast('Библиотеката за Excel още се зарежда — опитайте след секунда', 'error');
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const range = XLSX.utils.decode_range(ws['!ref']);
  const cellText = (r, c) => { const cell = ws[XLSX.utils.encode_cell({ r, c })]; return cell ? String(cell.w ?? cell.v ?? '').trim() : ''; };
  const cellNum = (r, c) => { const cell = ws[XLSX.utils.encode_cell({ r, c })]; if (!cell || cell.v === '' || cell.v == null) return ''; const n = typeof cell.v === 'number' ? cell.v : Number(String(cell.v).replace(/\s/g, '').replace(',', '.')); return isNaN(n) ? 'ERR' : n; };
  // заглавен ред: търси в първите 10 реда
  let hr = -1, col = {};
  for (let r = range.s.r; r <= Math.min(range.e.r, range.s.r + 9) && hr < 0; r++) {
    const c2 = {};
    for (let c = range.s.c; c <= range.e.c; c++) {
      const h = cellText(r, c).toLowerCase();
      if (!h) continue;
      if ((h === 'означение' || h === 'код') && c2.kod == null) c2.kod = c;
      else if (h === 'наименование' && c2.ime == null) c2.ime = c;
      else if (h === 'категория' && c2.kat == null) c2.kat = c;
      else if (h.includes('с оператор') && c2.op == null) c2.op = c;
      else if (h.includes('без оператор') && c2.bez == null) c2.bez = c;
    }
    if (c2.kod != null && c2.ime != null) { hr = r; col = c2; }
  }
  if (hr < 0) { $('im-prev').innerHTML = '<div class="info-box warn">Не намерих заглавен ред с колони „Означение“ (или „Код“) и „Наименование“.</div>'; return; }
  const rows = [], skipped = [], errors = [];
  for (let r = hr + 1; r <= range.e.r; r++) {
    const kod = cellText(r, col.kod), ime = cellText(r, col.ime);
    if (!kod && !ime) continue;
    if (!kod) { skipped.push(ime); continue; }
    const op = col.op != null ? cellNum(r, col.op) : '', bez = col.bez != null ? cellNum(r, col.bez) : '';
    if (op === 'ERR' || bez === 'ERR') { errors.push(kod); continue; }
    rows.push({ kod, ime, kat: col.kat != null ? cellText(r, col.kat) : '', cena_op: op, cena_bez: bez });
  }
  const dup = rows.map((r) => r.kod).filter((k, i, a) => a.indexOf(k) !== i);
  IMPORT_ROWS = dup.length || errors.length ? [] : rows;
  const isNew = rows.filter((r) => !M[r.kod]).length;
  $('im-prev').innerHTML = `
    <div class="info-box ${IMPORT_ROWS.length ? 'ok' : 'warn'}">Намерени: <b>${rows.length}</b> машини (нови: ${isNew}, съществуващи: ${rows.length - isNew}).
      ${skipped.length ? `<br>Пропуснати без код: <b>${skipped.length}</b> — ${esc(skipped.slice(0, 6).join('; '))}${skipped.length > 6 ? '…' : ''}` : ''}
      ${dup.length ? `<br><b>Повтарящи се кодове:</b> ${esc([...new Set(dup)].join(', '))} — поправете файла.` : ''}
      ${errors.length ? `<br><b>Невалидна цена</b> при: ${esc(errors.join(', '))} — поправете файла.` : ''}
      ${col.op == null ? '<br>Няма колона „Цена с оператор“.' : ''}${col.bez == null ? '<br>Няма колона „Цена без оператор“.' : ''}</div>
    ${rows.length ? `<table class="mini-tbl" style="margin-top:10px"><thead><tr><th>Код</th><th>Наименование</th><th>Категория</th><th style="text-align:right">С оператор</th><th style="text-align:right">Без оператор</th></tr></thead><tbody>
      ${rows.slice(0, 12).map((r) => `<tr><td><b>${esc(r.kod)}</b></td><td>${esc(r.ime)}</td><td>${esc(r.kat)}</td><td class="num" style="text-align:right">${r.cena_op === '' ? '—' : money(r.cena_op)}</td><td class="num" style="text-align:right">${r.cena_bez === '' ? '—' : money(r.cena_bez)}</td></tr>`).join('')}
      </tbody></table>${rows.length > 12 ? `<div class="hint">… и още ${rows.length - 12}</div>` : ''}` : ''}`;
  $('im-go').disabled = !IMPORT_ROWS.length;
}
async function doImport() {
  if (!IMPORT_ROWS.length) return;
  const mode = $('im-mode').value;
  if (mode === 'replace' && !confirm('Машините, които ги няма във файла, ще бъдат извадени от каталога. Продължаване?')) return;
  const vf = $('im-from').value;
  const b = $('im-go'); b.disabled = true;
  try {
    const r = await api('catalog-import', { mode, machines: IMPORT_ROWS, valid_from: vf ? vf + '-01' : '' });
    await loadData();
    closeModal();
    toast(`Импортирани: ${r.count}${r.deactivated ? `, извадени: ${r.deactivated}` : ''}${r.history ? `, цени в историята: ${r.history}` : ''}`, 'success', 6000);
  } catch (e) { toast(e.message, 'error', 8000); b.disabled = false; }
}

function openCatalog() {
  const list = [...D.machines].sort((a, b) => cmpBg(a.kat, b.kat) || cmpBg(a.kod, b.kod));
  openModal('Каталог и цени', `
    <div class="hint" style="margin-bottom:8px">Цените се променят чрез Импорт. Цената на вече отдадена машина остава фиксирана до отчисляването ѝ.</div>
    <table class="mini-tbl"><thead><tr><th>Код</th><th>Наименование</th><th>Категория</th><th style="text-align:right">С оператор</th><th style="text-align:right">Без оператор</th><th></th></tr></thead><tbody>
    ${list.map((m) => `<tr${m.active ? '' : ' style="opacity:.5"'}><td><b>${esc(m.kod)}</b></td><td>${esc(m.ime)}</td><td>${esc(m.kat)}</td><td class="num" style="text-align:right">${money(m.cena_op)}</td><td class="num" style="text-align:right">${money(m.cena_bez)}</td><td>${m.active ? '' : '<span class="chip ch-off">извадена</span>'}</td></tr>`).join('') || '<tr><td colspan="6"><div class="empty">Каталогът е празен</div></td></tr>'}
    </tbody></table>`, `<button class="btn primary" onclick="closeModal()">Затвори</button>`, true);
}

/* ═══════════ АДМИН: СЛУЖИТЕЛИ ═══════════ */
function openEmployees() {
  const list = [...D.employees].sort((a, b) => (b.active - a.active) || cmpBg(a.name, b.name));
  openModal(`${ICO.user} Служители`, `
    <div class="grid2" style="grid-template-columns:2fr 1fr auto;align-items:end;margin-bottom:14px">
      <div class="fld"><label>Три имена</label><input id="e-name" autocomplete="off"></div>
      <div class="fld"><label>Телефон</label><input id="e-phone" inputmode="tel" autocomplete="off"></div>
      <button class="btn primary" onclick="addEmployee()">${ICO.plus} Добави</button></div>
    <div class="fld" style="margin-bottom:8px"><input id="e-q" placeholder="Търсене…" oninput="document.querySelectorAll('#e-tb tr').forEach(r=>r.hidden=!r.dataset.n.includes(this.value.toLowerCase()))"></div>
    <table class="mini-tbl"><thead><tr><th>Име</th><th>Телефон</th><th>Машини сега</th><th>Статус</th><th></th></tr></thead><tbody id="e-tb">
    ${list.map((e) => { const n = D.assignments.filter((a) => !a.end_date && live(a) && a.employee_id === e.id).length;
      return `<tr data-n="${esc(e.name.toLowerCase())}"><td><b>${esc(e.name)}</b></td><td>${esc(e.phone || '')}</td><td class="num">${n || ''}</td><td>${e.active ? '<span class="chip ch-ok">активен</span>' : '<span class="chip ch-off">неактивен</span>'}</td>
      <td style="text-align:right;white-space:nowrap"><button class="row-btn" onclick="editEmployee('${jsq(e.id)}')">${ICO.edit}</button> <button class="row-btn" onclick="toggleEmployee('${jsq(e.id)}')">${e.active ? 'Деактивирай' : 'Активирай'}</button></td></tr>`; }).join('') || '<tr><td colspan="5"><div class="empty">Няма служители</div></td></tr>'}
    </tbody></table>`, `<button class="btn primary" onclick="closeModal()">Затвори</button>`, true);
}
async function addEmployee() {
  const name = $('e-name').value.trim();
  if (name.length < 3) return toast('Въведете име', 'error');
  try { await api('employee-add', { name, phone: $('e-phone').value.trim() }); await loadData(); openEmployees(); toast('Добавен', 'success'); }
  catch (e) { toast(e.message, 'error'); }
}
async function editEmployee(id) {
  const e = EMP[id];
  const name = prompt('Име:', e.name); if (name == null) return;
  const phone = prompt('Телефон:', e.phone || ''); if (phone == null) return;
  try { await api('employee-save', { id, name, phone, active: e.active }); await loadData(); openEmployees(); }
  catch (er) { toast(er.message, 'error'); }
}
async function toggleEmployee(id) {
  const e = EMP[id];
  try { await api('employee-save', { id, name: e.name, phone: e.phone, active: !e.active }); await loadData(); openEmployees(); }
  catch (er) { toast(er.message, 'error'); }
}

/* ═══════════ АДМИН: КЛИЕНТИ ═══════════ */
function openClients(editId = '') {
  const c = editId ? CLI[editId] : null;
  const list = [...D.clients].sort((a, b) => (b.active - a.active) || cmpBg(a.firma, b.firma));
  openModal('Клиенти (външни наематели)', `
    <div class="sec"><div class="sec-title">${c ? 'Редакция' : 'Нов клиент'}</div><div class="grid2">
      <div class="fld"><label>Фирма <span class="req">*</span></label><input id="cl-firma" value="${esc(c?.firma || '')}"></div>
      <div class="fld"><label>ЕИК</label><input id="cl-eik" inputmode="numeric" value="${esc(c?.eik || '')}"></div>
      <div class="fld"><label>Лице за контакт</label><input id="cl-contact" value="${esc(c?.contact || '')}"></div>
      <div class="fld"><label>Телефон</label><input id="cl-phone" inputmode="tel" value="${esc(c?.phone || '')}"></div>
    </div><div style="margin-top:10px;display:flex;gap:8px">
      <button class="btn primary" onclick="saveClient('${jsq(editId)}')">${ICO.ok} ${c ? 'Запази' : 'Добави'}</button>${c ? '<button class="btn" onclick="openClients()">Отказ</button>' : ''}</div></div>
    <table class="mini-tbl"><thead><tr><th>Фирма</th><th>ЕИК</th><th>Контакт</th><th>Телефон</th><th>Статус</th><th></th></tr></thead><tbody>
    ${list.map((x) => `<tr><td><b>${esc(x.firma)}</b></td><td>${esc(x.eik || '')}</td><td>${esc(x.contact || '')}</td><td>${esc(x.phone || '')}</td><td>${x.active ? '<span class="chip ch-ok">активен</span>' : '<span class="chip ch-off">неактивен</span>'}</td>
      <td style="text-align:right;white-space:nowrap"><button class="row-btn" onclick="openClients('${jsq(x.id)}')">${ICO.edit}</button> <button class="row-btn" onclick="toggleClient('${jsq(x.id)}')">${x.active ? 'Деактивирай' : 'Активирай'}</button></td></tr>`).join('') || '<tr><td colspan="6"><div class="empty">Няма клиенти</div></td></tr>'}
    </tbody></table>`, `<button class="btn primary" onclick="closeModal()">Затвори</button>`, true);
}
async function saveClient(id) {
  const p = { id, firma: $('cl-firma').value.trim(), eik: $('cl-eik').value.trim(), contact: $('cl-contact').value.trim(), phone: $('cl-phone').value.trim(), active: id ? CLI[id].active : true };
  if (p.firma.length < 2) return toast('Въведете фирма', 'error');
  try { await api('client-save', p); await loadData(); openClients(); toast('Записано', 'success'); }
  catch (e) { toast(e.message, 'error'); }
}
async function toggleClient(id) {
  const c = CLI[id];
  try { await api('client-save', { ...c, active: !c.active }); await loadData(); openClients(); }
  catch (e) { toast(e.message, 'error'); }
}

/* ═══════════ АДМИН: ПОТРЕБИТЕЛИ ═══════════ */
async function openUsers() {
  openModal('Потребители и роли', '<div class="loading"><span class="spinner"></span>Зареждане…</div>', '', true);
  let list = [];
  try { list = (await api('users-list')).data; } catch (e) { $('mdl-body').innerHTML = `<div class="info-box warn">${esc(e.message)}</div>`; return; }
  renderUsers(list);
}
function renderUsers(list) {
  $('mdl-body').innerHTML = `
    <div class="info-box" style="margin-bottom:12px"><b>Админ</b> — всичко, вкл. каталог, цени, клиенти и права ·
      <b>Отговорник механизация</b> — като оператор + корекция и анулиране на записи, служители и клиенти ·
      <b>Оператор</b> — складов/отговорен служител: зачисляване, отчисляване, наем, прехвърляне ·
      <b>Преглед</b> — само четене. Работниците не се добавят тук — те ползват личния линк (QR).</div>
    <div class="grid2" style="grid-template-columns:2fr 2fr 1.4fr auto;align-items:end;margin-bottom:14px">
      <div class="fld"><label>Имейл (Microsoft)</label><input id="u-email" type="email" placeholder="ime.familia@raicommerce.bg" autocomplete="off"></div>
      <div class="fld"><label>Име</label><input id="u-name" autocomplete="off"></div>
      <div class="fld"><label>Роля</label><select id="u-role"><option value="operator">Оператор</option><option value="manager">Отговорник механизация</option><option value="viewer">Преглед</option><option value="admin">Админ</option></select></div>
      <button class="btn primary" onclick="saveUser()">${ICO.plus} Добави</button></div>
    <table class="mini-tbl"><thead><tr><th>Имейл</th><th>Име</th><th>Роля</th><th></th></tr></thead><tbody>
    ${list.map((u) => `<tr><td>${esc(u.email)}</td><td>${esc(u.name)}</td><td><span class="chip ${u.role === 'admin' ? 'ch-red' : u.role === 'manager' ? 'ch-rent' : u.role === 'operator' ? 'ch-own' : 'ch-off'}">${ROLE_BG[u.role]}</span></td>
      <td style="text-align:right">${u.email === ME.email ? '<span class="muted small">вие</span>' : `<button class="row-btn" onclick="fillUser('${jsq(u.email)}','${jsq(u.name)}','${u.role}')">${ICO.edit}</button> <button class="row-btn" onclick="deleteUser('${jsq(u.email)}')">${ICO.trash}</button>`}</td></tr>`).join('')}
    </tbody></table>`;
  $('mdl-foot').hidden = false;
  $('mdl-foot').innerHTML = '<button class="btn primary" onclick="closeModal()">Затвори</button>';
}
function fillUser(e, n, r) { $('u-email').value = e; $('u-name').value = n; $('u-role').value = r; }
async function saveUser() {
  const p = { email: $('u-email').value.trim(), name: $('u-name').value.trim(), role: $('u-role').value };
  if (!p.email) return toast('Въведете имейл', 'error');
  try { renderUsers((await api('users-save', p)).data); toast('Записано', 'success'); }
  catch (e) { toast(e.message, 'error'); }
}
async function deleteUser(email) {
  if (!confirm(`Премахване на достъпа на ${email}?`)) return;
  try { renderUsers((await api('users-delete', { email })).data); toast('Достъпът е премахнат', 'success'); }
  catch (e) { toast(e.message, 'error'); }
}

/* ═══════════════════════════════════════════════════════════════════
   СТАРТ
   ═══════════════════════════════════════════════════════════════════ */
(async function boot() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  const p = new URLSearchParams(location.search);
  const k = p.get('k'), t = p.get('t');
  if (k || t) {
    $('view-public').hidden = false;
    if (t) showAcceptTransfer(t); else showMyMachine(k);
    return;
  }
  try {
    const acc = await initMsal();
    if (acc) await startApp(); else showLogin();
  } catch (e) {
    showLogin(); showLoginMsg('Грешка при зареждане: ' + esc(e.message));
  }
})();
