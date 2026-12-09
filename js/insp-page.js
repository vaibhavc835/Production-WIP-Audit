/* =====================================================================
   js/insp-page.js
   Inspection & DPR page. Tabs: Fill, Units (track by serial / temporary number), To verify, Records, Insights.
   Written for the person at the machine first: pick the sheet, fill, send. Everything else is one tap away.
   ===================================================================== */
import {
  icon, esc, toast, openModal, confirmBox, friendlyError, listUsers, lvOf, getMaster, allMasterDepts, masterLines, slug,
  listInspForms, getInspRev, getInspSetup, listInspUnits, getInspUnit, saveInspUnit, inspUnitId, getInspRecord, saveInspRecord, listInspRecords,
  addInspEntries, listInspEntries
} from './wip-core.js';
import {
  MODES, SHIFTS, dateKey, ago, clean, canSeeForm, canFillForm, groupOf, blankSection, sectionVerdict, missingIn, summariseSection,
  routeVerifiers, verifierUidsOf, pendingFor, afterSign, dueState, unitMatches, unitTitle, analyse, toCsv, rangeText, cellsOf
} from './insp-core.js';
import { INSP_CSS, mountSection, viewSection, verdictBadge } from './insp-fill.js';

const CSS = INSP_CSS + `
.insp .ctxbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;background:#fff;border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin-bottom:12px}
.insp .ctxbar label{font-size:12px;font-weight:700;color:#64748b;display:flex;flex-direction:column;gap:3px;flex:1;min-width:120px}
.insp .ctxbar select{min-height:40px;padding:6px 10px;font-size:14.5px}
.insp .tabs{display:flex;gap:6px;overflow-x:auto;margin:0 0 14px;padding-bottom:2px;border-bottom:1px solid var(--line)}
.insp .tabs button{border:0;background:none;padding:11px 16px;font-weight:700;font-size:14.5px;color:#64748b;border-bottom:3px solid transparent;cursor:pointer;white-space:nowrap}
.insp .tabs button[aria-selected=true]{color:#0b1220;border-color:#16a34a}
.insp .tabs b{background:#dc2626;color:#fff;border-radius:999px;font-size:11.5px;padding:1px 7px;margin-left:5px}
.insp .tools{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:12px}
.insp .tools input[type=search],.insp .tools input[type=text]{flex:1;min-width:200px;min-height:44px}
.insp .gchips{display:flex;gap:8px;overflow-x:auto;padding-bottom:4px;margin-bottom:12px}
.insp .gchip{border:1px solid #cbd5e1;background:#fff;border-radius:999px;padding:7px 14px;font-weight:650;font-size:13.5px;color:#334155;cursor:pointer;white-space:nowrap}
.insp .gchip[aria-pressed=true]{background:#0b1220;border-color:#0b1220;color:#fff}
.insp h2.gh{font-size:15px;margin:20px 2px 10px;color:#334155;display:flex;align-items:center;gap:8px}
.insp h2.gh small{font-weight:500;color:#64748b}
.insp .fgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:12px}
.insp .fc{background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px 15px;text-align:left;cursor:pointer;display:flex;flex-direction:column;gap:7px;min-height:112px;position:relative;border-left:6px solid var(--c,#0b1220)}
.insp .fc:hover{box-shadow:0 3px 14px rgba(15,23,42,.1)}.insp .fc:focus-visible{outline:3px solid #2563eb;outline-offset:2px}
.insp .fc b{font-size:15.5px;line-height:1.3}.insp .fc small{color:var(--muted);font-size:12.5px}
.insp .fc .st{margin-top:auto;font-size:12.5px;font-weight:700;display:flex;gap:6px;flex-wrap:wrap}
.insp .tag{display:inline-block;border-radius:999px;padding:2px 9px;font-size:11.5px;font-weight:700;background:#e2e8f0;color:#334155}
.insp .tag.g{background:#dcfce7;color:#166534}.insp .tag.a{background:#fef3c7;color:#92400e}.insp .tag.r{background:#fee2e2;color:#991b1b}.insp .tag.b{background:#dbeafe;color:#1e40af}
.insp .strip{background:#fffbeb;border:1px solid #fde68a;border-radius:12px;padding:10px 14px;margin-bottom:14px}
.insp .strip h3{margin:0 0 8px;font-size:14px}
.insp .rowc{display:flex;gap:10px;align-items:center;justify-content:space-between;background:#fff;border:1px solid var(--line);border-radius:12px;padding:11px 14px;margin-bottom:8px;cursor:pointer;text-align:left;width:100%}
.insp .rowc:hover{box-shadow:0 2px 10px rgba(15,23,42,.08)}.insp .rowc .m{display:flex;flex-direction:column;gap:2px;min-width:0}.insp .rowc .m b{font-size:15px}.insp .rowc .m small{color:var(--muted);font-size:12.5px}
.insp .rowc .r{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
.insp .topbar{display:flex;align-items:center;gap:10px;margin-bottom:10px;flex-wrap:wrap}.insp .topbar h2{margin:0;font-size:19px;flex:1;min-width:200px}
.insp .autobar{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px}.insp .ab{background:#ecfdf5;color:#065f46;border:1px solid #a7f3d0;border-radius:999px;padding:5px 12px;font-size:13px;font-weight:650}
.insp .sc{background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px;margin-bottom:14px}.insp .sc>h3{margin:0 0 10px;font-size:16px;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.insp .actbar{position:sticky;bottom:0;background:linear-gradient(0deg,#f3f5f7 70%,rgba(243,245,247,0));padding:14px 0 6px;display:flex;gap:10px;flex-wrap:wrap;justify-content:flex-end;z-index:5}
.insp .actbar .btn{min-height:48px;font-size:15.5px}
.insp .ubanner{background:#0b1220;color:#fff;border-radius:14px;padding:14px 16px;margin-bottom:12px;display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.insp .ubanner .no{font-size:24px;font-weight:800;letter-spacing:.3px}.insp .ubanner small{color:#94a3b8;display:block}
.insp .stg{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px}
.insp .stg button{background:#fff;border:1px solid var(--line);border-left:6px solid #cbd5e1;border-radius:12px;padding:12px;text-align:left;cursor:pointer;min-height:84px;display:flex;flex-direction:column;gap:5px}
.insp .stg button.ok{border-left-color:#16a34a}.insp .stg button.ng{border-left-color:#dc2626;background:#fffafa}.insp .stg button.part{border-left-color:#f59e0b}
.insp .stg b{font-size:14.5px}.insp .stg small{color:var(--muted);font-size:12.5px}
.insp .tl{border-left:3px solid #e2e8f0;margin-left:8px;padding-left:16px}.insp .tl .ev{position:relative;margin:0 0 14px}.insp .tl .ev::before{content:"";position:absolute;left:-23px;top:5px;width:12px;height:12px;border-radius:50%;background:#94a3b8;border:2px solid #fff}
.insp .tl .ev.ok::before{background:#16a34a}.insp .tl .ev.ng::before{background:#dc2626}
.insp .kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:14px}
.insp .kpi{background:#fff;border:1px solid var(--line);border-radius:12px;padding:12px 14px}.insp .kpi b{display:block;font-size:26px;font-variant-numeric:tabular-nums}.insp .kpi span{color:var(--muted);font-size:12.5px;font-weight:600}
.insp .bars .bar{display:grid;grid-template-columns:70px 1fr 40px;gap:8px;align-items:center;margin:5px 0;font-size:13.5px}.insp .bars .bar i{display:block;height:16px;border-radius:5px;background:#dc2626;min-width:3px}
.insp .bars .bar span:first-child{font-weight:700}.insp .bars.blue .bar i{background:#2563eb}
.insp .cols2{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:14px}
.insp .panel{background:#fff;border:1px solid var(--line);border-radius:12px;padding:14px}.insp .panel h3{margin:0 0 10px;font-size:15px}
.insp table.dt{border-collapse:collapse;width:100%;font-size:13.5px}.insp table.dt th{text-align:left;background:#f1f5f9;padding:7px 8px;font-size:12px}.insp table.dt td{padding:7px 8px;border-bottom:1px solid #eef1f5}.insp table.dt th.n{text-align:right}.insp table.dt td.n{text-align:right;font-variant-numeric:tabular-nums}
.insp .vstep{display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-bottom:1px solid #eef1f5}.insp .vstep:last-child{border:0}
.insp .dot{width:14px;height:14px;border-radius:50%;background:#cbd5e1;margin-top:3px;flex:none}.insp .dot.done{background:#16a34a}.insp .dot.ret{background:#dc2626}
.insp .empty{text-align:center;color:var(--muted);padding:34px 12px}
@media(max-width:560px){.insp .ctxbar label{min-width:calc(50% - 8px)}.insp .ubanner .no{font-size:21px}}`;

const COLORS = { Machining: '#0f766e', 'Cutting Shop': '#b45309', 'Line audit': '#1d4ed8', 'NDT & weld parameters': '#7c3aed', Slips: '#475569', Other: '#0b1220' };
const colorOf = (g) => COLORS[g] || '#0b1220';
const STATUS = { draft: ['Draft', ''], open: ['In progress', 'b'], submitted: ['Waiting for verification', 'a'], verified: ['Verified', 'g'], completed: ['Completed', 'g'], returned: ['Returned to you', 'r'] };
const tagOf = (s) => { const [t, c] = STATUS[s] || [s, '']; return `<span class="tag ${c}">${esc(t)}</span>`; };
const fmtDT = (ms) => ms ? new Date(ms).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
const hourShift = () => { const h = new Date().getHours(); return h >= 6 && h < 14 ? 'A' : h >= 14 && h < 22 ? 'B' : 'C'; };

export async function run(ctx) {
  const main = ctx.main;
  if (!document.getElementById('inspCss')) { const s = document.createElement('style'); s.id = 'inspCss'; s.textContent = CSS; document.head.appendChild(s); }
  main.innerHTML = '<div class="insp ix"><div class="empty">Loading inspection sheets…</div></div>';
  const root = main.firstElementChild;
  const P = ctx.profile;
  const st = { forms: [], setup: {}, master: { stations: [], has: false }, users: null, units: null, mine: null, pend: null, tab: 'fill', group: 'All', q: '', all: false };

  try {
    const [forms, setup, master] = await Promise.all([listInspForms(), getInspSetup(), getMaster().catch(() => ({ stations: [], has: false }))]);
    st.forms = forms.filter((f) => canSeeForm(f, { ...P }));
    st.setup = { defects: [], workers: [], models: [], shifts: SHIFTS, roundMin: 120, ...setup };
    st.master = master;
  } catch (e) { root.innerHTML = `<div class="empty"><b>Could not load the inspection sheets.</b><p>${esc(friendlyError(e))}</p></div>`; return; }
  const shifts = st.setup.shifts?.length ? st.setup.shifts : SHIFTS;

  /* ---------- default selections (department, line, model, shift) ---------- */
  const key = 'inspCtx:' + ctx.uid;
  let sel = {};
  try { sel = JSON.parse(localStorage.getItem(key) || '{}'); } catch { sel = {}; }
  const myDept = P.scopeDept || (P.departments || []).find((d) => d && d !== 'All') || '';
  sel = { dept: sel.dept ?? myDept, line: sel.line ?? (P.scopeLine || ''), model: sel.model || '', shift: hourShift() };
  const saveSel = () => { try { localStorage.setItem(key, JSON.stringify({ dept: sel.dept, line: sel.line, model: sel.model })); } catch { /* ignore */ } };
  const deptOptions = () => { const l = allMasterDepts(st.master); return l.length ? l : [...new Set(st.forms.map((f) => f.dept).filter(Boolean))]; };
  const lineOptions = (d) => (st.master.has ? masterLines(st.master, d).filter(Boolean) : [...new Set(st.forms.filter((f) => f.dept === d).flatMap((f) => f.lines || []))]);
  const modelOptions = (form) => (form?.models?.length ? form.models : (st.setup.models || []));
  const opt = (list, cur, blank) => `${blank != null ? `<option value="">${esc(blank)}</option>` : ''}${list.map((o) => `<option${o === cur ? ' selected' : ''}>${esc(o)}</option>`).join('')}`;

  /* ---------- shell ---------- */
  root.innerHTML = `
    <div id="top">
      <div class="ctxbar" id="ctxbar"></div>
      <div class="tabs" role="tablist" id="tabs">
        <button role="tab" data-t="fill">Fill a sheet</button><button role="tab" data-t="units">Products (serial / temp no.)</button>
        <button role="tab" data-t="verify">To verify <b id="vc" hidden></b></button><button role="tab" data-t="records">Records</button><button role="tab" data-t="insights">Insights</button>
      </div>
    </div>
    <div id="view"></div>`;
  const view = root.querySelector('#view'), top = root.querySelector('#top');

  function drawCtx() {
    const bar = root.querySelector('#ctxbar');
    const lines = lineOptions(sel.dept);
    bar.innerHTML = `<label>Department<select id="cd">${opt(deptOptions(), sel.dept, 'All')}</select></label>
      <label>Line<select id="cl">${opt(lines, sel.line, 'All lines')}</select></label>
      <label>Model<select id="cm">${opt(st.setup.models || [], sel.model, 'Any model')}</select></label>
      <label>Shift<select id="cs">${opt(shifts, sel.shift)}</select></label>`;
    bar.querySelector('#cd').onchange = (e) => { sel.dept = e.target.value; sel.line = ''; saveSel(); drawCtx(); rerender(); };
    bar.querySelector('#cl').onchange = (e) => { sel.line = e.target.value; saveSel(); rerender(); };
    bar.querySelector('#cm').onchange = (e) => { sel.model = e.target.value; saveSel(); };
    bar.querySelector('#cs').onchange = (e) => { sel.shift = e.target.value; };
  }
  const rerender = () => { if (!st.inFlow) showTab(st.tab); };
  root.querySelectorAll('#tabs button').forEach((b) => { b.onclick = () => { location.hash = b.dataset.t; }; });
  window.addEventListener('hashchange', () => { if (!st.inFlow) { const h = location.hash.replace('#', ''); if (TABS.includes(h)) showTab(h); } });
  const TABS = ['fill', 'units', 'verify', 'records', 'insights'];

  const flow = (on) => { st.inFlow = on; top.hidden = on; window.scrollTo?.(0, 0); };
  async function showTab(t) {
    st.tab = t; flow(false);
    root.querySelectorAll('#tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.t === t)));
    ({ fill: tabFill, units: tabUnits, verify: tabVerify, records: tabRecords, insights: tabInsights })[t]();
  }
  const backToTab = () => showTab(st.tab);
  const getUsers = async () => st.users || (st.users = await listUsers());
  async function refreshBadge() {
    try { st.pend = (await listInspRecords({ verifierUid: ctx.uid })).filter((r) => pendingFor(r, ctx.uid)); } catch { st.pend = []; }
    const b = root.querySelector('#vc'); b.hidden = !st.pend.length; b.textContent = st.pend.length;
  }
  const formById = (id) => st.forms.find((f) => f.id === id);
  async function formFor(rec) {   // the sheet exactly as it was when this record was filled
    const cur = formById(rec.formId) || (await listInspForms().then((l) => l.find((f) => f.id === rec.formId)).catch(() => null));
    if (cur && (cur.rev === rec.formRev || rec.formRev == null)) return cur;
    return (await getInspRev(rec.formId, rec.formRev).catch(() => null)) || cur;
  }

  /* =====================================================================
     TAB: FILL
     ===================================================================== */
  async function tabFill() {
    if (!st.mine) view.innerHTML = '<div class="empty">Loading…</div>';
    const mine = st.mine || (st.mine = await listInspRecords({ byUid: ctx.uid }).catch(() => []));
    const forms = st.forms.filter((f) => {
      if (st.all) return true;
      if (sel.dept && f.dept && f.dept !== sel.dept && !(f.access?.viewDepts || []).includes(sel.dept)) return false;
      if (sel.line && (f.lines || []).length && !f.lines.includes(sel.line)) return false;
      if (sel.model && (f.models || []).length && !f.models.some((m) => m.toLowerCase() === sel.model.toLowerCase())) return false;
      return true;
    });
    const groups = [...new Set(forms.map(groupOf))].sort();
    if (st.group !== 'All' && !groups.includes(st.group)) st.group = 'All';
    const q = st.q.toLowerCase();
    const shown = forms.filter((f) => (st.group === 'All' || groupOf(f) === st.group) && (!q || [f.title, f.docNo, f.group].join(' ').toLowerCase().includes(q)));
    const drafts = mine.filter((r) => r.mode !== 'unit' && (r.status === 'draft' || r.status === 'returned')).slice(0, 8);
    const today = dateKey();
    const stateOf = (f) => {
      if (f.mode === 'shift') {
        const r = mine.find((x) => x.formId === f.id && x.dateKey === today && x.shift === sel.shift);
        if (!r) return '<span class="tag">Not started today</span>';
        return r.status === 'draft' ? '<span class="tag b">Today: report open</span>' : r.status === 'returned' ? '<span class="tag r">Returned to you</span>' : '<span class="tag g">Today: sent</span>';
      }
      if (f.mode === 'unit') { const n = (st.units || []).filter((u) => u.kind === f.unitKind && u.status !== 'done' && (!sel.line || !u.line || u.line === sel.line)).length; return st.units ? `<span class="tag b">${n} in progress</span>` : ''; }
      return '';
    };
    view.innerHTML = `
      <div class="tools"><input type="search" id="fq" placeholder="Search sheets by name or document no." value="${esc(st.q)}" aria-label="Search sheets">
        <label style="display:flex;gap:8px;align-items:center;font-size:13.5px;white-space:nowrap"><input type="checkbox" id="fall" style="width:auto" ${st.all ? 'checked' : ''}> Show all my sheets</label></div>
      <div class="gchips"><button class="gchip" data-g="All" aria-pressed="${st.group === 'All'}">All (${forms.length})</button>${groups.map((g) => `<button class="gchip" data-g="${esc(g)}" aria-pressed="${st.group === g}">${esc(g)}</button>`).join('')}</div>
      ${drafts.length ? `<div class="strip"><h3>Continue where you stopped</h3>${drafts.map((r) => `<button class="rowc" data-rec="${esc(r.id)}"><span class="m"><b>${esc(r.formTitle)}</b><small>${esc([r.line, r.shift ? 'Shift ' + r.shift : '', r.dateKey].filter(Boolean).join(' · '))}</small></span><span class="r">${tagOf(r.status)}</span></button>`).join('')}</div>` : ''}
      ${shown.length ? [...new Set(shown.map(groupOf))].sort().map((g) => `<h2 class="gh"><span style="width:10px;height:10px;border-radius:3px;background:${colorOf(g)}"></span>${esc(g)} <small>${shown.filter((f) => groupOf(f) === g).length} sheets</small></h2>
        <div class="fgrid">${shown.filter((f) => groupOf(f) === g).map((f) => `<button class="fc" style="--c:${colorOf(g)}" data-form="${esc(f.id)}"><b>${esc(f.title)}</b><small>${esc([f.docNo, 'Rev ' + (f.rev ?? 0)].filter(Boolean).join(' · '))}</small><span class="st"><span class="tag">${esc(MODES[f.mode]?.short || '')}</span>${stateOf(f)}${(f.lines || []).length ? `<span class="tag">${esc(f.lines.join(', '))}</span>` : ''}</span></button>`).join('')}</div>`).join('')
      : `<div class="empty"><b>No sheets for this selection.</b><p>${st.forms.length ? 'Change the department or line above, or tick “Show all my sheets”.' : 'No inspection sheets have been set up for you yet. Ask the administrator (Admin Control › Inspection).'}</p></div>`}`;
    view.querySelector('#fq').oninput = (e) => { st.q = e.target.value; clearTimeout(st.qt); st.qt = setTimeout(tabFill, 200); };
    view.querySelector('#fall').onchange = (e) => { st.all = e.target.checked; tabFill(); };
    view.querySelectorAll('[data-g]').forEach((b) => { b.onclick = () => { st.group = b.dataset.g; tabFill(); }; });
    view.querySelectorAll('[data-form]').forEach((b) => { b.onclick = () => openForm(formById(b.dataset.form)); });
    view.querySelectorAll('[data-rec]').forEach((b) => { b.onclick = () => openRecord(mine.find((r) => r.id === b.dataset.rec)); });
    if (!st.units) listInspUnits().then((u) => { st.units = u; if (st.tab === 'fill' && !st.inFlow) tabFill(); }).catch(() => { st.units = []; });
  }

  function openForm(form) {
    if (!form) return;
    if (!canFillForm(form, P)) { toast('You can view this sheet but not fill it.'); return; }
    if (form.mode === 'unit') return unitPicker(form);
    if (form.mode === 'shift') {
      const id = [form.id, dateKey(), sel.shift, slug(sel.line || 'all'), ctx.uid].join('__');
      return getInspRecord(id).then((r) => sheet(form, { rec: r, recId: id })).catch((e) => toast(friendlyError(e)));
    }
    return sheet(form, {});
  }
  async function openRecord(rec) {
    const form = await formFor(rec);
    if (!form) { toast('This sheet no longer exists.'); return; }
    if (rec.mode === 'unit') { const u = await getInspUnit(rec.unitId); return u ? unitDetail(u) : toast('Product not found.'); }
    if ((rec.status === 'draft' || rec.status === 'returned') && rec.byUid === ctx.uid) return sheet(form, { rec, recId: rec.id });
    return recordView(rec, form);
  }

  /* =====================================================================
     THE SHEET (once / shift report / one stage of a product)
     ===================================================================== */
  function sheet(form, { rec = null, recId = null, unit = null, stageId = null } = {}) {
    flow(true);
    const S = {
      hdr: { dept: rec?.dept ?? (form.dept || sel.dept), line: rec?.line ?? sel.line ?? (form.lines || [])[0] ?? '', model: rec?.model ?? sel.model, shift: rec?.shift ?? sel.shift },
      data: {}, dirty: false
    };
    if (!S.hdr.line && (form.lines || []).length === 1) S.hdr.line = form.lines[0];
    if (!S.hdr.dept) S.hdr.dept = form.dept || '';
    const unitMode = form.mode === 'unit';
    const roundMode = unitMode && Number(form.roundMin) > 0;
    // a new audit round always starts blank; a one-time sheet shows what was already saved
    form.sections.forEach((s) => { S.data[s.id] = (roundMode ? null : rec?.sections?.[s.id]) ?? blankSection(s); });
    const locked = rec && !['draft', 'returned', 'open', undefined].includes(rec.status) && !unitMode;
    const multi = unitMode && form.sections.length > 1;
    let cur = unitMode ? (stageId || (multi ? null : form.sections[0].id)) : null;
    const ctrls = {};
    const autosave = setInterval(async () => { if (S.dirty && !unitMode && !locked) { try { await saveDraft(true); } catch { /* try again later */ } } }, 45000);
    const leave = () => { clearInterval(autosave); backToTab(); };

    async function guard() {
      if (!S.dirty) return true;
      return confirmBox({ title: 'Leave without saving?', message: 'You have changes that are not saved yet.', okLabel: 'Leave', danger: true });
    }

    function paint() {
      const fm = form.header || {};
      const lines = lineOptions(S.hdr.dept);
      const ctxHtml = (locked || (multi && cur)) ? '' : `<div class="ctxbar" style="margin-bottom:12px">
        <label>Department<select data-h="dept">${opt(deptOptions(), S.hdr.dept, '—')}</select></label>
        ${fm.line !== false ? `<label>Line<select data-h="line">${opt(lines.length ? lines : (form.lines || []), S.hdr.line, '—')}</select></label>` : ''}
        ${fm.model ? `<label>Model<select data-h="model">${opt(modelOptions(form), S.hdr.model, 'Select model')}</select></label>` : ''}
        ${fm.shift !== false ? `<label>Shift<select data-h="shift">${opt(shifts, S.hdr.shift)}</select></label>` : ''}</div>`;
      const now = new Date();
      const secHtml = (unitMode && multi && !cur)
        ? `<h3 style="margin:6px 0 10px;font-size:16px">Stages of this product</h3><div class="stg">${form.sections.map((s) => {
            const t = rec?.stages?.[s.id]; const v = t?.verdict || '';
            return `<button class="${v}" data-stage="${esc(s.id)}"><b>${esc(s.title)}</b><span>${v ? verdictBadge(v) : ''}</span><small>${t ? `${esc(t.byName || '')} · ${esc(ago(t.atMs))}${t.rounds > 1 ? ' · ' + t.rounds + ' rounds' : ''}` : 'Not done yet'}</small></button>`; }).join('')}</div>`
        : (unitMode ? form.sections.filter((s) => s.id === cur) : form.sections).map((s) => `<section class="sc" data-s="${esc(s.id)}"><h3>${esc(s.title)}<span data-vb style="margin-left:auto"></span></h3><div data-host></div></section>`).join('');
      view.innerHTML = `
        <div class="topbar"><button class="btn btn-ghost" data-back>← Back</button><h2>${esc(form.title)}</h2><span class="tag">${esc(form.docNo || '')}${form.docNo ? ' · ' : ''}Rev ${esc(form.rev ?? 0)}</span>${rec ? tagOf(rec.status) : ''}</div>
        ${unitMode ? `<div class="ubanner"><div><small>${esc(form.unitLabel || unit.kind)}</small><div class="no">${esc(unitTitle(unit))}</div></div>
           ${unit.tempNo && unit.finalNo ? `<span class="tag">Temp ${esc(unit.tempNo)}</span>` : ''}<span style="flex:1"></span>
           ${roundMode && rec?.stages ? `<span class="tag b">Round ${1 + Math.max(0, ...Object.values(rec.stages).map((x) => x.rounds || 0))}</span>` : ''}</div>` : ''}
        <div class="autobar"><span class="ab">${icon('user')} ${esc(ctx.name)}</span><span class="ab">${esc(now.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }))}</span><span class="ab" id="clk">${esc(now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }))}</span></div>
        ${rec?.status === 'returned' ? `<div class="strip" style="background:#fef2f2;border-color:#fecaca"><h3>Returned for correction</h3>${(rec.verifiers || []).filter((v) => v.signed?.result === 'return').map((v) => `<div>${esc(v.signed.name)}: ${esc(v.signed.note || 'Please check and send again.')}</div>`).join('')}</div>` : ''}
        ${unitMode && cur && roundMode && rec?.stages?.[cur] ? `<div class="strip"><h3>Last round</h3>${verdictBadge(rec.stages[cur].verdict)} ${esc(rec.stages[cur].byName || '')}, ${esc(ago(rec.stages[cur].atMs))}${(rec.stages[cur].defects || []).length ? ' · defects: ' + esc(rec.stages[cur].defects.join(', ')) : ''}</div>` : ''}
        ${ctxHtml}${secHtml}
        <div class="actbar">${actions()}</div>`;
      bind();
    }
    function actions() {
      if (locked) return '<button class="btn btn-ghost" data-back>Close</button>';
      if (unitMode && multi && !cur) return `<button class="btn btn-ghost" data-back>← Products</button>${submitNeeded() ? '<button class="btn btn-primary" data-submit>Send for verification</button>' : ''}`;
      if (unitMode) return `${multi ? '<button class="btn btn-ghost" data-stages>← All stages</button>' : ''}<button class="btn btn-primary" data-stagesave>${roundMode ? 'Save this round' : 'Save'}</button>${!multi && submitNeeded() ? '<button class="btn btn-primary" data-submit>Save &amp; send for verification</button>' : ''}`;
      return `<button class="btn btn-ghost" data-draft>Save draft</button><button class="btn btn-primary" data-submit>${form.mode === 'shift' ? 'Close shift report &amp; send' : 'Submit'}</button>`;
    }
    const submitNeeded = () => (form.signoffs || []).some((x) => x.role && x.role !== 'self') && (!rec || ['open', 'returned', undefined].includes(rec.status));
    function bind() {
      view.querySelectorAll('[data-back]').forEach((b) => { b.onclick = async () => { if (await guard()) leave(); }; });
      view.querySelectorAll('[data-h]').forEach((el) => { el.onchange = () => { S.hdr[el.dataset.h] = el.value; if (el.dataset.h === 'dept') { S.hdr.line = ''; } S.dirty = true; if (el.dataset.h === 'dept') paint(); }; });
      view.querySelectorAll('section.sc').forEach((sc) => {
        const s = form.sections.find((x) => x.id === sc.dataset.s);
        const badge = sc.querySelector('[data-vb]');
        const upd = () => { badge.innerHTML = verdictBadge(ctrls[s.id].verdict()); };
        ctrls[s.id] = mountSection(sc.querySelector('[data-host]'), s, S.data[s.id], { setup: st.setup, readOnly: locked, onChange: (d) => { S.data[s.id] = d; S.dirty = true; upd(); } });
        upd();
      });
      view.querySelectorAll('[data-stage]').forEach((b) => { b.onclick = () => { cur = b.dataset.stage; if (roundMode) S.data[cur] = blankSection(form.sections.find((x) => x.id === cur)); paint(); }; });
      view.querySelector('[data-stages]')?.addEventListener('click', async () => { if (await guard()) { S.dirty = false; cur = null; paint(); } });
      view.querySelector('[data-draft]')?.addEventListener('click', () => saveDraft(false));
      view.querySelector('[data-submit]')?.addEventListener('click', submit);
      view.querySelector('[data-stagesave]')?.addEventListener('click', (e) => { e.currentTarget.disabled = true; saveStage().then((ok) => { if (!ok) e.currentTarget.disabled = false; }).catch((er) => { toast(friendlyError(er)); e.currentTarget.disabled = false; }); });
      const clk = view.querySelector('#clk'); if (clk) { clearInterval(st.clk); st.clk = setInterval(() => { if (clk.isConnected) clk.textContent = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }); else clearInterval(st.clk); }, 20000); }
    }
    const allData = () => { form.sections.forEach((s) => { if (ctrls[s.id]) S.data[s.id] = ctrls[s.id].get(); }); return S.data; };
    const ngTotal = () => form.sections.reduce((n, s) => n + cellsOf(s, S.data[s.id]).filter((c) => c.verdict === 'ng').length, 0);
    function base(status) {
      const d = allData();
      return {
        formId: form.id, formTitle: form.title, formRev: form.rev ?? 0, mode: form.mode, group: form.group || '', docNo: form.docNo || '',
        dept: S.hdr.dept || '', line: S.hdr.line || '', model: S.hdr.model || '', shift: S.hdr.shift || '', dateKey: rec?.dateKey || dateKey(),
        byUid: rec?.byUid || ctx.uid, byName: rec?.byName || ctx.name, empId: rec?.empId || ctx.employeeId, createdMs: rec?.createdMs || Date.now(),
        sections: d, status, ngCount: ngTotal(),
        ...(unit ? { unitId: unit.id, unitNo: unitTitle(unit), unitKind: unit.kind } : {})
      };
    }
    const newId = () => recId || (unitMode ? `${unit.id}__${form.id}` : null);
    async function saveDraft(quiet) {
      const status = rec?.status === 'returned' ? 'returned' : 'draft';
      const id = await saveInspRecord(rec?.id || newId(), base(status));
      rec = { ...(rec || {}), ...base(status), id }; recId = id; S.dirty = false; st.mine = null;
      if (!quiet) { toast('Draft saved.'); }
    }
    async function submit() {
      const d = allData(); const miss = [];
      if (!unitMode) form.sections.forEach((s) => miss.push(...missingIn(s, d[s.id])));
      if (unitMode) {   // every stage that has no round yet counts as missing
        const done = rec?.stages || {};
        form.sections.forEach((s) => { if (!done[s.id] && !(cur === s.id)) miss.push(`Stage not done: ${s.title}`); });
        if (cur) miss.push(...missingIn(form.sections.find((s) => s.id === cur), d[cur]));
      }
      if (!S.hdr.dept) miss.unshift('Department');
      if (miss.length) { form.sections.forEach((s) => ctrls[s.id]?.flagMissing()); showMissing(miss); return; }
      const btn = view.querySelector('[data-submit]'); if (btn) btn.disabled = true;
      try {
        if (unitMode && cur && !(await saveStage(true))) { if (btn) btn.disabled = false; return; }
        const users = await getUsers();
        const verifiers = routeVerifiers(users, { uid: ctx.uid, ...P }, form);
        const needs = verifiers.filter((v) => v.required);
        const unrouted = needs.filter((v) => !v.uids.length);
        const status = verifiers.length ? 'submitted' : 'completed';
        const b = unitMode ? { status, verifiers, verifierUids: verifierUidsOf(verifiers), submittedMs: Date.now(), unrouted: unrouted.length > 0 }
                           : { ...base(status), verifiers, verifierUids: verifierUidsOf(verifiers), submittedMs: Date.now(), unrouted: unrouted.length > 0 };
        const id = await saveInspRecord(rec?.id || newId(), b);
        S.dirty = false; st.mine = null; clearInterval(autosave);
        refreshBadge();
        flow(true);
        view.innerHTML = `<div class="empty"><div style="font-size:46px">✅</div><h2>${status === 'completed' ? 'Saved' : 'Sent for verification'}</h2>
          <p>${esc(form.title)}${unitMode ? ' · ' + esc(unitTitle(unit)) : ''}</p>
          ${verifiers.length ? `<p>${verifiers.map((v) => { const names = v.uids.map((u) => (users.find((x) => x.uid === u) || {}).name).filter(Boolean); return `${esc(v.label)}: <b>${esc(names.join(', ') || 'no one found')}</b>`; }).join('<br>')}</p>` : ''}
          ${unrouted.length ? `<p class="tag r">No ${esc(unrouted.map((v) => v.label).join(' / '))} could be found. Ask the administrator to set “Reports to” and Department for the users.</p>` : ''}
          <div style="margin-top:16px"><button class="btn btn-primary" id="done">Done</button> ${form.mode === 'once' ? '<button class="btn btn-ghost" id="again">Fill another</button>' : ''}</div></div>`;
        view.querySelector('#done').onclick = backToTab;
        view.querySelector('#again')?.addEventListener('click', () => sheet(form, {}));
      } catch (e) { toast(friendlyError(e)); if (btn) btn.disabled = false; }
    }
    function showMissing(miss) {
      toast(`Please complete: ${miss[0]}${miss.length > 1 ? ` (+${miss.length - 1} more)` : ''}`);
      view.querySelector('.fld.bad')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    async function saveStage(quiet) {
      const s = form.sections.find((x) => x.id === cur); const data = ctrls[s.id].get(); S.data[s.id] = data;
      const miss = missingIn(s, data);
      if (miss.length) { ctrls[s.id].flagMissing(); showMissing(miss); return false; }
      const sum = summariseSection(s, data); const now = Date.now();
      const prev = rec?.stages?.[s.id]?.rounds || 0, rounds = roundMode ? prev + 1 : Math.max(prev, 1);
      const stageMeta = { verdict: sum.verdict, byUid: ctx.uid, byName: ctx.name, atMs: now, rounds, defects: sum.defects, welder: sum.welder };
      const b = { ...base(rec?.status === 'returned' ? 'returned' : 'open'), sections: { ...(rec?.sections || {}), [s.id]: data }, stages: { ...(rec?.stages || {}), [s.id]: stageMeta } };
      b.ngCount = Object.values(b.stages).filter((x) => x.verdict === 'ng').length;
      const id = await saveInspRecord(rec?.id || newId(), b);
      await addInspEntries([{
        formId: form.id, formTitle: form.title, formRev: form.rev ?? 0, group: form.group || '', sectionId: s.id, sectionTitle: s.title, recordId: id,
        unitId: unit.id, unitNo: unitTitle(unit), unitKind: unit.kind, model: S.hdr.model || unit.model || '', line: S.hdr.line || unit.line || '', dept: S.hdr.dept || '',
        shift: S.hdr.shift || '', dateKey: dateKey(), atMs: now, byName: ctx.name, round: rounds, verdict: sum.verdict, checks: sum.checks, ngCount: sum.ngCount,
        defects: sum.defects, welder: sum.welder, meas: sum.meas.slice(0, 20)
      }]);
      const patch = { lastAtMs: now, lastStage: s.title, lastForm: form.title, model: S.hdr.model || unit.model || '', line: S.hdr.line || unit.line || '' };
      if (roundMode) patch.lastAuditMs = now;
      await saveInspUnit(unit.id, patch); Object.assign(unit, patch);
      rec = { ...b, id }; recId = id; S.dirty = false; st.mine = null; st.units = null;
      if (roundMode) S.data[s.id] = blankSection(s);
      if (quiet) return true;
      toast(sum.verdict === 'ng' ? 'Saved. Marked NOT OK.' : 'Saved.');
      if (multi) { cur = null; paint(); } else paint();
      return true;
    }
    paint();
  }

  /* =====================================================================
     PRODUCTS: pick / create (serial or temporary no.), details, final ID
     ===================================================================== */
  async function loadUnits(force) { if (force || !st.units) st.units = await listInspUnits().catch(() => []); return st.units; }
  async function unitPicker(form) {
    flow(true);
    view.innerHTML = '<div class="empty">Loading products…</div>';
    const all = await loadUnits(); let q = '';
    const draw = () => {
      const list = all.filter((u) => u.kind === form.unitKind && u.status !== 'done' && unitMatches(u, q) && (q || !sel.line || !u.line || u.line === sel.line)).slice(0, 40);
      const exact = all.some((u) => u.kind === form.unitKind && [u.unitNo, u.tempNo, u.finalNo, u.serialNo].some((x) => clean(x).toLowerCase() === clean(q).toLowerCase()));
      view.innerHTML = `<div class="topbar"><button class="btn btn-ghost" data-back>← Back</button><h2>${esc(form.title)}</h2><span class="tag">${esc(form.unitLabel || form.unitKind)}</span></div>
        <div class="tools"><input type="search" id="uq" placeholder="Type or scan ${esc(form.unitLabel || 'number')} (serial or temporary)" value="${esc(q)}" autofocus aria-label="Search product number" inputmode="text" autocomplete="off"></div>
        ${q && !exact ? `<button class="rowc" data-new style="border:2px dashed #16a34a;background:#f0fdf4"><span class="m"><b>＋ Start new ${esc(form.unitKind)}: ${esc(q)}</b><small>Choose below whether this is a serial number or a temporary number</small></span><span class="r"><span class="tag g">New</span></span></button>` : ''}
        ${list.length ? `<h2 class="gh">${q ? 'Matches' : 'Products in progress' + (sel.line ? ' on ' + esc(sel.line) : '')}</h2>${list.map((u) => unitRow(u, form)).join('')}` : (!q ? '<div class="empty">No product in progress. Type a number above to start one.</div>' : '')}`;
      const inp = view.querySelector('#uq'); inp.oninput = (e) => { q = e.target.value; const p = e.target.selectionStart; draw(); const n = view.querySelector('#uq'); n.focus(); n.setSelectionRange(p, p); };
      view.querySelector('[data-back]').onclick = backToTab;
      view.querySelectorAll('[data-u]').forEach((b) => { b.onclick = () => startUnit(form, all.find((u) => u.id === b.dataset.u)); });
      view.querySelector('[data-new]')?.addEventListener('click', () => newUnit(form, clean(q)));
    };
    draw();
  }
  function unitRow(u, form) {
    const d = form?.roundMin ? dueState(u, form.roundMin) : { k: 'none', text: '' };
    const cls = d.k === 'over' ? 'r' : d.k === 'soon' ? 'a' : 'g';
    return `<button class="rowc" data-u="${esc(u.id)}"><span class="m"><b>${esc(unitTitle(u))}</b><small>${esc([u.kind, u.tempNo && u.finalNo ? 'temp ' + u.tempNo : '', u.model, u.line, u.lastStage ? 'last: ' + u.lastStage : ''].filter(Boolean).join(' · '))}</small></span>
      <span class="r">${d.text ? `<span class="tag ${cls}">${esc(d.text)}</span>` : ''}<span class="tag">${esc(ago(u.lastAtMs))}</span></span></button>`;
  }
  function newUnit(form, no) {
    openModal({
      title: `Start new ${form.unitKind}`, html: `<p>Number: <b>${esc(no)}</b></p>
        <label class="l">This number is a</label><div class="chips" id="nt"><button type="button" class="cp" data-v="serial" aria-pressed="true">Serial no.</button><button type="button" class="cp" data-v="temp" aria-pressed="false">Temporary no.</button></div>
        <p class="hint">A temporary number can be replaced by the final product ID later. The history stays with the product.</p>`,
      onOpen: (m) => m.body.querySelectorAll('#nt button').forEach((b) => { b.onclick = () => m.body.querySelectorAll('#nt button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); }),
      actions: [{ label: 'Cancel', onClick: (m) => m.close() }, { label: 'Start', kind: 'primary', onClick: async (m, btn) => {
        btn.disabled = true;
        try {
          const type = m.body.querySelector('#nt [aria-pressed=true]').dataset.v, id = inspUnitId(form.unitKind, no);
          let u = await getInspUnit(id);
          if (!u) {
            u = { kind: form.unitKind, unitNo: no, [type === 'temp' ? 'tempNo' : 'serialNo']: no, aliases: [no], model: sel.model || '', line: sel.line || (form.lines || [])[0] || '', dept: form.dept || sel.dept || '',
              status: 'wip', createdMs: Date.now(), createdBy: ctx.name, lastAtMs: Date.now(), lastAuditMs: 0, lastStage: '' };
            await saveInspUnit(id, u); u = { id, ...u }; st.units = null;
          }
          m.close(); startUnit(form, u);
        } catch (e) { toast(friendlyError(e)); btn.disabled = false; }
      } }]
    });
  }
  async function startUnit(form, unit) {
    const id = `${unit.id}__${form.id}`;
    const rec = await getInspRecord(id).catch(() => null);
    if (rec && ['submitted', 'verified', 'completed'].includes(rec.status)) return recordView(rec, form, unit);
    sheet(form, { rec, recId: id, unit });
  }

  async function unitDetail(unit) {
    flow(true);
    view.innerHTML = '<div class="empty">Loading…</div>';
    const [entries, recs] = await Promise.all([listInspEntries({ unitId: unit.id }).catch(() => []), listInspRecords({ unitId: unit.id }).catch(() => [])]);
    const forms = st.forms.filter((f) => f.mode === 'unit' && f.unitKind === unit.kind);
    view.innerHTML = `<div class="topbar"><button class="btn btn-ghost" data-back>← Back</button><h2>${esc(unit.kind)} ${esc(unitTitle(unit))}</h2>${unit.status === 'done' ? '<span class="tag g">Completed</span>' : '<span class="tag b">In progress</span>'}</div>
      <div class="ubanner"><div><small>Numbers</small><div class="no">${esc(unitTitle(unit))}</div></div>
        ${unit.serialNo ? `<span class="tag">Serial ${esc(unit.serialNo)}</span>` : ''}${unit.tempNo ? `<span class="tag">Temp ${esc(unit.tempNo)}</span>` : ''}${unit.finalNo ? `<span class="tag g">Final ${esc(unit.finalNo)}</span>` : ''}
        ${unit.model ? `<span class="tag">${esc(unit.model)}</span>` : ''}${unit.line ? `<span class="tag">${esc(unit.line)}</span>` : ''}<span style="flex:1"></span>
        <button class="btn btn-ghost btn-sm" data-final>${unit.finalNo ? 'Change final ID' : 'Assign final product ID'}</button>${unit.status === 'done' ? '' : '<button class="btn btn-ghost btn-sm" data-done>Mark completed</button>'}</div>
      <h2 class="gh">Sheets for this product</h2>
      ${forms.length ? forms.map((f) => { const r = recs.find((x) => x.formId === f.id); const d = f.roundMin ? dueState(unit, f.roundMin) : { k: 'none', text: '' };
        return `<button class="rowc" data-f="${esc(f.id)}"><span class="m"><b>${esc(f.title)}</b><small>${r ? `${Object.keys(r.stages || {}).length} of ${f.sections.length} stages done · ${esc(ago(r.updatedMs))}` : 'Not started'}</small></span><span class="r">${r ? tagOf(r.status) : ''}${d.text ? `<span class="tag ${d.k === 'over' ? 'r' : d.k === 'soon' ? 'a' : 'g'}">${esc(d.text)}</span>` : ''}</span></button>`; }).join('') : '<div class="empty">No sheet is set up for this kind of product.</div>'}
      <h2 class="gh">History <small>${entries.length} records</small></h2>
      ${entries.length ? `<div class="tl">${entries.slice().reverse().map((e) => `<div class="ev ${e.verdict}"><b>${esc(e.sectionTitle)}</b> <small>· ${esc(e.formTitle)}</small><br>${verdictBadge(e.verdict)} ${(e.defects || []).length ? `<span class="tag r">${esc(e.defects.join(', '))}</span>` : ''}${e.welder ? ` <span class="tag">${esc(e.welder)}</span>` : ''}${e.ngCount ? ` <span class="tag r">${e.ngCount} out of tolerance</span>` : ''}<br><small>${esc(e.byName || '')} · ${esc(fmtDT(e.atMs))}${e.round > 1 ? ' · round ' + e.round : ''}</small></div>`).join('')}</div>` : '<div class="empty">Nothing recorded yet.</div>'}`;
    view.querySelector('[data-back]').onclick = backToTab;
    view.querySelectorAll('[data-f]').forEach((b) => { b.onclick = () => startUnit(formById(b.dataset.f), unit); });
    view.querySelector('[data-final]').onclick = () => assignFinal(unit);
    view.querySelector('[data-done]')?.addEventListener('click', async () => { if (await confirmBox({ title: 'Mark completed?', message: 'The product leaves the in-progress list. Its history is kept.', okLabel: 'Mark completed' })) { await saveInspUnit(unit.id, { status: 'done', doneMs: Date.now() }); st.units = null; toast('Marked completed.'); backToTab(); } });
  }
  function assignFinal(unit) {
    openModal({
      title: 'Final product ID', html: `<p>Currently: <b>${esc(unitTitle(unit))}</b>${unit.tempNo ? ` (temporary ${esc(unit.tempNo)})` : ''}</p><label class="l" for="fid">Final product ID (serial no.)</label><input id="fid" value="${esc(unit.finalNo || '')}" autocomplete="off">
      <p class="hint">Everything recorded so far stays with this product. You can still find it by the temporary number.</p>`,
      actions: [{ label: 'Cancel', onClick: (m) => m.close() }, { label: 'Save', kind: 'primary', onClick: async (m, btn) => {
        const v = clean(m.body.querySelector('#fid').value); if (!v) { toast('Enter the final product ID.'); return; }
        btn.disabled = true;
        try {
          const aliases = [...new Set([...(unit.aliases || []), v])];
          const idLog = [...(unit.idLog || []), { atMs: Date.now(), by: ctx.name, from: unitTitle(unit), to: v }];
          await saveInspUnit(unit.id, { finalNo: v, unitNo: v, aliases, idLog }); Object.assign(unit, { finalNo: v, unitNo: v, aliases, idLog }); st.units = null;
          m.close(); toast('Final ID saved.'); unitDetail(unit);
        } catch (e) { toast(friendlyError(e)); btn.disabled = false; }
      } }]
    });
  }

  /* =====================================================================
     TAB: PRODUCTS
     ===================================================================== */
  async function tabUnits() {
    view.innerHTML = '<div class="empty">Loading products…</div>';
    const all = await loadUnits(true); let q = '', kind = 'All', only = 'wip';
    const kinds = [...new Set(st.forms.filter((f) => f.mode === 'unit').map((f) => f.unitKind))];
    const roundOf = (u) => Math.max(0, ...st.forms.filter((f) => f.mode === 'unit' && f.unitKind === u.kind).map((f) => Number(f.roundMin) || 0));
    const draw = () => {
      const list = all.filter((u) => (kind === 'All' || u.kind === kind) && (only === 'all' || (only === 'wip' ? u.status !== 'done' : u.status === 'done')) && unitMatches(u, q) && (q || !sel.line || !u.line || u.line === sel.line))
        .map((u) => ({ u, d: dueState(u, roundOf(u)) })).sort((a, b) => (a.d.k === 'over' ? -1 : 0) - (b.d.k === 'over' ? -1 : 0) || (a.d.left ?? 9e9) - (b.d.left ?? 9e9) || (b.u.lastAtMs || 0) - (a.u.lastAtMs || 0));
      const over = list.filter((x) => x.d.k === 'over').length;
      view.innerHTML = `<div class="tools"><input type="search" id="uq" placeholder="Find by serial, temporary or final number" value="${esc(q)}" aria-label="Find product"><button class="btn btn-primary" id="addu">${icon('plus')} New product</button></div>
        <div class="gchips"><button class="gchip" data-k="All" aria-pressed="${kind === 'All'}">All kinds</button>${kinds.map((k) => `<button class="gchip" data-k="${esc(k)}" aria-pressed="${kind === k}">${esc(k)}</button>`).join('')}
          <span style="flex:1"></span><button class="gchip" data-o="wip" aria-pressed="${only === 'wip'}">In progress</button><button class="gchip" data-o="done" aria-pressed="${only === 'done'}">Completed</button></div>
        ${over ? `<div class="strip" style="background:#fef2f2;border-color:#fecaca"><b>${over} product${over === 1 ? ' is' : 's are'} overdue for a line-audit round.</b></div>` : ''}
        ${list.length ? list.map((x) => unitRow(x.u, { roundMin: roundOf(x.u) })).join('') : '<div class="empty"><b>No products here.</b><p>Products appear when someone starts a sheet that follows a serial or temporary number.</p></div>'}`;
      const inp = view.querySelector('#uq'); inp.oninput = (e) => { q = e.target.value; const p = e.target.selectionStart; draw(); const n = view.querySelector('#uq'); n.focus(); n.setSelectionRange(p, p); };
      view.querySelectorAll('[data-k]').forEach((b) => { b.onclick = () => { kind = b.dataset.k; draw(); }; });
      view.querySelectorAll('[data-o]').forEach((b) => { b.onclick = () => { only = only === b.dataset.o ? 'all' : b.dataset.o; draw(); }; });
      view.querySelectorAll('[data-u]').forEach((b) => { b.onclick = () => unitDetail(all.find((u) => u.id === b.dataset.u)); });
      view.querySelector('#addu').onclick = () => {
        const fs = st.forms.filter((f) => f.mode === 'unit' && canFillForm(f, P));
        if (!fs.length) { toast('No per-product sheet is available to you.'); return; }
        const f = kind !== 'All' ? fs.find((x) => x.unitKind === kind) || fs[0] : fs[0];
        unitPicker(f);
      };
    };
    draw();
  }

  /* =====================================================================
     TAB: TO VERIFY
     ===================================================================== */
  async function tabVerify() {
    view.innerHTML = '<div class="empty">Loading…</div>';
    await refreshBadge();
    const list = st.pend || [];
    view.innerHTML = list.length ? `<h2 class="gh">Waiting for your sign-off <small>${list.length}</small></h2>${list.map((r) => `<button class="rowc" data-r="${esc(r.id)}"><span class="m"><b>${esc(r.formTitle)}${r.unitNo ? ' · ' + esc(r.unitNo) : ''}</b><small>${esc([r.byName, r.line, r.shift ? 'Shift ' + r.shift : '', r.dateKey].filter(Boolean).join(' · '))}</small></span><span class="r">${r.ngCount ? `<span class="tag r">${r.ngCount} NOT OK</span>` : '<span class="tag g">All OK</span>'}<span class="tag">${esc(ago(r.submittedMs || r.updatedMs))}</span></span></button>`).join('')}`
      : '<div class="empty"><div style="font-size:42px">🎉</div><b>Nothing is waiting for you.</b><p>Sheets sent to you by your team appear here.</p></div>';
    view.querySelectorAll('[data-r]').forEach((b) => { b.onclick = async () => { const rec = list.find((r) => r.id === b.dataset.r); recordView(rec, await formFor(rec)); }; });
  }

  /* =====================================================================
     RECORD VIEW + VERIFICATION
     ===================================================================== */
  async function recordView(rec, form, unit = null) {
    flow(true);
    if (!form) { view.innerHTML = '<div class="empty">This sheet is no longer available.</div>'; return; }
    const users = await getUsers().catch(() => []);
    const nameOf = (u) => (users.find((x) => x.uid === u) || {}).name || '';
    const mine = pendingFor(rec, ctx.uid);
    const isAdmin = ctx.isAdmin;
    view.innerHTML = `<div class="topbar"><button class="btn btn-ghost" data-back>← Back</button><h2>${esc(rec.formTitle || form.title)}${rec.unitNo ? ' · ' + esc(rec.unitNo) : ''}</h2>${tagOf(rec.status)}${rec.ngCount ? `<span class="tag r">${rec.ngCount} NOT OK</span>` : ''}</div>
      <div class="panel" style="margin-bottom:14px"><dl class="kv">
        <dt>Document</dt><dd>${esc(form.docNo || '')} Rev ${esc(rec.formRev ?? form.rev ?? 0)}${form.rev !== rec.formRev ? ` <span class="tag a">sheet is now Rev ${esc(form.rev)}</span>` : ''}</dd>
        <dt>Filled by</dt><dd>${esc(rec.byName)} (${esc(rec.empId || '')})</dd>
        <dt>Date</dt><dd>${esc(rec.dateKey || '')} · ${esc(fmtDT(rec.submittedMs || rec.updatedMs))}</dd>
        <dt>Department / line</dt><dd>${esc([rec.dept, rec.line].filter(Boolean).join(' › ') || '–')}</dd>
        ${rec.model ? `<dt>Model</dt><dd>${esc(rec.model)}</dd>` : ''}${rec.shift ? `<dt>Shift</dt><dd>${esc(rec.shift)}</dd>` : ''}</dl></div>
      ${form.sections.map((s) => { const v = rec.stages ? rec.stages[s.id]?.verdict : sectionVerdict(s, rec.sections?.[s.id]); return `<section class="sc"><h3>${esc(s.title)}<span class="badge-wrap" style="margin-left:auto">${verdictBadge(v)}</span></h3>${rec.sections?.[s.id] ? viewSection(s, rec.sections[s.id]) : '<p class="hint">Not filled.</p>'}</section>`; }).join('')}
      ${(rec.verifiers || []).length ? `<div class="panel"><h3>Sign-off</h3>${rec.verifiers.map((v) => `<div class="vstep"><span class="dot ${v.signed ? (v.signed.result === 'return' ? 'ret' : 'done') : ''}"></span><div><b>${esc(v.label)}</b>${v.required === false ? ' <small>(optional)</small>' : ''}<br><small>${v.signed ? `${v.signed.result === 'return' ? 'Returned' : 'Signed'} by ${esc(v.signed.name)} · ${esc(fmtDT(v.signed.atMs))}${v.signed.note ? ' · ' + esc(v.signed.note) : ''}` : `Waiting for ${esc((v.uids || []).map(nameOf).filter(Boolean).join(', ') || 'no one found')}`}</small></div></div>`).join('')}</div>` : ''}
      ${mine ? `<div class="panel" style="margin-top:14px"><label class="l" for="vn">Remark (optional)</label><textarea id="vn" rows="2" placeholder="Anything the person should know"></textarea></div>` : ''}
      <div class="actbar"><button class="btn btn-ghost" data-back>Close</button>${isAdmin && rec.status !== 'draft' ? '<button class="btn btn-ghost" data-csv>Download</button>' : ''}${mine ? '<button class="btn btn-danger" data-ret>Return for correction</button><button class="btn btn-primary" data-sign>Sign off</button>' : ''}</div>`;
    view.querySelectorAll('[data-back]').forEach((b) => { b.onclick = backToTab; });
    view.querySelector('[data-csv]')?.addEventListener('click', () => downloadCsv([rec], `${slug(rec.formTitle)}-${rec.dateKey}.csv`, new Map([[form.id, form]])));
    const act = async (result) => {
      const fresh = await getInspRecord(rec.id); if (!fresh) return;
      const note = clean(view.querySelector('#vn')?.value);
      if (result === 'return' && !note) { toast('Write what needs to be corrected.'); return; }
      let did = false;
      fresh.verifiers = (fresh.verifiers || []).map((v) => { if (!v.signed && (v.uids || []).includes(ctx.uid) && !did) { did = true; return { ...v, signed: { uid: ctx.uid, name: ctx.name, atMs: Date.now(), result, note } }; } return v; });
      if (!did) { toast('Already signed.'); return; }
      fresh.status = result === 'return' ? 'returned' : afterSign(fresh);
      try { await saveInspRecord(rec.id, { verifiers: fresh.verifiers, status: fresh.status, verifiedMs: fresh.status === 'verified' ? Date.now() : null }); toast(result === 'return' ? 'Returned to the filler.' : 'Signed off.'); st.mine = null; await refreshBadge(); showTab('verify'); }
      catch (e) { toast(friendlyError(e)); }
    };
    view.querySelector('[data-sign]')?.addEventListener('click', () => act('ok'));
    view.querySelector('[data-ret]')?.addEventListener('click', () => act('return'));
  }

  /* =====================================================================
     TAB: RECORDS
     ===================================================================== */
  async function tabRecords() {
    view.innerHTML = '<div class="empty">Loading records…</div>';
    const seeAll = ctx.isAdmin || lvOf(P.level) >= 1;
    let recs;
    try { recs = seeAll ? await listInspRecords({ max: 300 }) : await listInspRecords({ byUid: ctx.uid }); } catch (e) { view.innerHTML = `<div class="empty">${esc(friendlyError(e))}</div>`; return; }
    const visible = recs.filter((r) => formById(r.formId) || ctx.isAdmin);
    let q = '', status = 'all', fid = 'all', who = seeAll ? 'all' : 'mine';
    const draw = () => {
      const list = visible.filter((r) => (status === 'all' || r.status === status) && (fid === 'all' || r.formId === fid) && (who === 'all' || r.byUid === ctx.uid)
        && (!q || [r.formTitle, r.byName, r.unitNo, r.line, r.dateKey].join(' ').toLowerCase().includes(q.toLowerCase())));
      view.innerHTML = `<div class="tools"><input type="search" id="rq" placeholder="Search by sheet, person, product, line or date" value="${esc(q)}">
        <select id="rs" style="max-width:190px"><option value="all">Any status</option>${Object.entries(STATUS).map(([k, v]) => `<option value="${k}"${status === k ? ' selected' : ''}>${v[0]}</option>`).join('')}</select>
        <select id="rf" style="max-width:260px"><option value="all">All sheets</option>${st.forms.map((f) => `<option value="${esc(f.id)}"${fid === f.id ? ' selected' : ''}>${esc(f.title)}</option>`).join('')}</select>
        ${seeAll ? `<select id="rw" style="max-width:150px"><option value="all">Everyone</option><option value="mine"${who === 'mine' ? ' selected' : ''}>Mine</option></select>` : ''}
        <button class="btn btn-ghost" id="rx">Download</button></div>
        ${list.length ? list.slice(0, 120).map((r) => `<button class="rowc" data-r="${esc(r.id)}"><span class="m"><b>${esc(r.formTitle)}${r.unitNo ? ' · ' + esc(r.unitNo) : ''}</b><small>${esc([r.byName, r.line, r.shift ? 'Shift ' + r.shift : '', r.dateKey, 'Rev ' + (r.formRev ?? 0)].filter(Boolean).join(' · '))}</small></span><span class="r">${r.ngCount ? `<span class="tag r">${r.ngCount} NOT OK</span>` : ''}${tagOf(r.status)}</span></button>`).join('') : '<div class="empty">No records match.</div>'}
        ${list.length > 120 ? `<p class="hint">Showing the latest 120 of ${list.length}. Use the filters or Download.</p>` : ''}`;
      const inp = view.querySelector('#rq'); inp.oninput = (e) => { q = e.target.value; const p = e.target.selectionStart; draw(); const n = view.querySelector('#rq'); n.focus(); n.setSelectionRange(p, p); };
      view.querySelector('#rs').onchange = (e) => { status = e.target.value; draw(); };
      view.querySelector('#rf').onchange = (e) => { fid = e.target.value; draw(); };
      view.querySelector('#rw')?.addEventListener('change', (e) => { who = e.target.value; draw(); });
      view.querySelector('#rx').onclick = () => downloadCsv(list, 'inspection-records.csv', new Map(st.forms.map((f) => [f.id, f])));
      view.querySelectorAll('[data-r]').forEach((b) => { b.onclick = async () => { const r = list.find((x) => x.id === b.dataset.r); if (r.mode === 'unit') { const u = await getInspUnit(r.unitId); if (u) return unitDetail(u); } openRecord(r); }; });
    };
    draw();
  }
  function downloadCsv(recs, name, forms) {
    const rows = [['Sheet', 'Rev', 'Date', 'Shift', 'Department', 'Line', 'Model', 'Product', 'Filled by', 'Status', 'Section', 'Item', 'Side / row', 'Value', 'Result']];
    recs.forEach((r) => {
      const f = forms.get(r.formId); if (!f) return;
      const head = [r.formTitle, r.formRev, r.dateKey, r.shift, r.dept, r.line, r.model, r.unitNo || '', r.byName, r.status];
      f.sections.forEach((s) => {
        const d = r.sections?.[s.id]; if (d == null) return;
        if (s.kind === 'table') (d || []).forEach((row, i) => s.fields.forEach((fl) => rows.push([...head, s.title, fl.label, 'row ' + (i + 1), Array.isArray(row[fl.id]) ? row[fl.id].join(' ') : (row[fl.id] ?? ''), cellsOf({ ...s, fields: [fl] }, [row])[0]?.verdict || ''])));
        else cellsOf(s, d).forEach((c) => rows.push([...head, s.title, c.f.label, c.side, Array.isArray(c.v) ? c.v.join(' ') : (c.v ?? ''), c.verdict]));
      });
    });
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([toCsv(rows)], { type: 'text/csv' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  /* =====================================================================
     TAB: INSIGHTS (replaces the Excel analysis sheet)
     ===================================================================== */
  async function tabInsights() {
    if (lvOf(P.level) < 1 && !ctx.isAdmin) { view.innerHTML = '<div class="empty"><b>Insights are for supervisors and above.</b></div>'; return; }
    const f = st.ins || (st.ins = { month: dateKey().slice(0, 7), group: 'All', line: '' });
    view.innerHTML = '<div class="empty">Analysing…</div>';
    const [y, m] = f.month.split('-').map(Number);
    const from = new Date(y, m - 1, 1).getTime(), to = new Date(y, m, 1).getTime();
    let ent;
    try { ent = (await listInspEntries({ sinceMs: from })).filter((e) => e.atMs < to); } catch (e) { view.innerHTML = `<div class="empty">${esc(friendlyError(e))}</div>`; return; }
    ent = ent.filter((e) => formById(e.formId) || ctx.isAdmin);
    const groups = [...new Set(ent.map((e) => e.group).filter(Boolean))], lines = [...new Set(ent.map((e) => e.line).filter(Boolean))];
    const use = ent.filter((e) => (f.group === 'All' || e.group === f.group) && (!f.line || e.line === f.line));
    const a = analyse(use), max = (arr) => Math.max(1, ...arr);
    const pct = (x) => (x * 100).toFixed(1) + '%';
    view.innerHTML = `<div class="tools"><label style="display:flex;gap:8px;align-items:center;font-weight:650">Month <input type="month" id="im" value="${esc(f.month)}" style="width:auto"></label>
      <select id="ig" style="max-width:220px"><option>All</option>${groups.map((g) => `<option${f.group === g ? ' selected' : ''}>${esc(g)}</option>`).join('')}</select>
      <select id="il" style="max-width:200px"><option value="">All lines</option>${lines.map((g) => `<option${f.line === g ? ' selected' : ''}>${esc(g)}</option>`).join('')}</select>
      <button class="btn btn-ghost" id="ix">Download</button></div>
      <div class="kpis"><div class="kpi"><b>${a.units}</b><span>Products checked</span></div><div class="kpi"><b>${a.entries}</b><span>Stage checks</span></div>
        <div class="kpi"><b style="color:${a.ngRate > .1 ? '#dc2626' : '#0b1220'}">${pct(a.ngRate)}</b><span>Checks found NOT OK</span></div><div class="kpi"><b>${a.defects}</b><span>Defects recorded</span></div><div class="kpi"><b>${a.dpu.toFixed(2)}</b><span>Defects per product (DPU)</span></div></div>
      ${a.entries ? `<div class="cols2">
        <div class="panel"><h3>Defect Pareto</h3><div class="bars">${a.pareto.slice(0, 12).map(([c, n]) => `<div class="bar"><span title="${esc((st.setup.defects.find((d) => d.code === c) || {}).name || '')}">${esc(c)}</span><i style="width:${Math.round(n / max(a.pareto.map((x) => x[1])) * 100)}%"></i><span>${n}</span></div>`).join('') || '<p class="hint">No defect codes recorded.</p>'}</div></div>
        <div class="panel"><h3>Checks per day</h3><div class="bars blue">${a.days.map(([d, v]) => `<div class="bar"><span>${esc(d.slice(8))}</span><i style="width:${Math.round(v.entries / max(a.days.map((x) => x[1].entries)) * 100)}%"></i><span>${v.entries}</span></div>`).join('')}</div></div>
        <div class="panel" style="grid-column:1/-1"><h3>Welder / operator analysis</h3><div class="tw" style="overflow-x:auto"><table class="dt"><thead><tr><th>Name</th><th class="n">Checks</th><th class="n">Defects</th><th class="n">DPU</th><th class="n">NOT OK checks</th><th>Most frequent defect</th></tr></thead><tbody>${a.welders.map((w) => `<tr><td>${esc(w.name)}</td><td class="n">${w.checks}</td><td class="n">${w.defects}</td><td class="n"><b>${w.dpu.toFixed(2)}</b></td><td class="n">${w.ng}</td><td>${esc(w.top || '–')}</td></tr>`).join('') || '<tr><td colspan="6" class="hint">No welder names recorded.</td></tr>'}</tbody></table></div></div>
        <div class="panel"><h3>Stages with most problems</h3><table class="dt"><thead><tr><th>Stage</th><th>Checks</th><th>NOT OK</th><th>Defects</th></tr></thead><tbody>${a.stages.slice(0, 10).map((s) => `<tr><td>${esc(s.name)}</td><td class="n">${s.entries}</td><td class="n">${s.ng}</td><td class="n">${s.defects}</td></tr>`).join('')}</tbody></table></div>
        <div class="panel"><h3>Dimensions out of tolerance</h3><table class="dt"><thead><tr><th>Sheet</th><th>Dimension</th><th>Times</th></tr></thead><tbody>${a.dims.slice(0, 10).map((d) => `<tr><td>${esc(d.form)}</td><td>${esc(d.label)}</td><td class="n">${d.ng}</td></tr>`).join('') || '<tr><td colspan="3" class="hint">None.</td></tr>'}</tbody></table></div></div>`
      : '<div class="empty"><b>No inspections recorded in this month.</b></div>'}`;
    view.querySelector('#im').onchange = (e) => { f.month = e.target.value || f.month; tabInsights(); };
    view.querySelector('#ig').onchange = (e) => { f.group = e.target.value; tabInsights(); };
    view.querySelector('#il').onchange = (e) => { f.line = e.target.value; tabInsights(); };
    view.querySelector('#ix').onclick = () => {
      const rows = [['Date', 'Time', 'Sheet', 'Stage', 'Product', 'Model', 'Line', 'Shift', 'Round', 'Result', 'Defects', 'Welder / operator', 'Out of tolerance', 'By']];
      use.forEach((e) => rows.push([e.dateKey, new Date(e.atMs).toLocaleTimeString('en-IN'), e.formTitle, e.sectionTitle, e.unitNo, e.model, e.line, e.shift, e.round, e.verdict === 'ng' ? 'NOT OK' : 'OK', (e.defects || []).join(' '), e.welder, e.ngCount || 0, e.byName]));
      const el = document.createElement('a'); el.href = URL.createObjectURL(new Blob([toCsv(rows)], { type: 'text/csv' })); el.download = `inspection-${f.month}.csv`; el.click(); setTimeout(() => URL.revokeObjectURL(el.href), 4000);
    };
  }

  drawCtx();
  const h0 = location.hash.replace('#', '');
  showTab(TABS.includes(h0) ? h0 : 'fill');
  refreshBadge();
}
