/* =====================================================================
   js/insp-admin.js
   Admin Control > Inspection. Design inspection sheets and DPR forms, who sees / signs them, revisions,
   and the lists they use (defect codes, welder roster, models, shifts). Loaded only when the tab is opened.
   ===================================================================== */
import {
  icon, esc, toast, openModal, confirmBox, friendlyError, getMaster, allMasterDepts, masterLines,
  listInspForms, saveInspForm, deleteInspForm, getInspSetup, saveInspSetup, listInspRevs
} from './wip-core.js';
import { MODES, FIELD_TYPES, SIGN_ROLES, nid, clean } from './insp-core.js';
import { INSP_CSS, mountSection } from './insp-fill.js';

const CSS = INSP_CSS + `
.iad .toolbar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;padding:14px 16px}
.iad .box{background:#fff;border:1px solid var(--line);border-radius:12px;padding:14px 16px;margin:0 16px 14px}
.iad .box h3{margin:0 0 10px;font-size:15.5px}
.iad .g2{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}
.iad .tabsb{display:flex;gap:6px;padding:0 16px;border-bottom:1px solid var(--line);margin-bottom:14px;overflow-x:auto}
.iad .tabsb button{border:0;background:none;padding:11px 14px;font-weight:700;color:#64748b;border-bottom:3px solid transparent;cursor:pointer;white-space:nowrap}
.iad .tabsb button[aria-selected=true]{color:#0b1220;border-color:#16a34a}
.iad .frow{display:grid;grid-template-columns:minmax(160px,3fr) minmax(130px,2fr) auto auto auto auto auto;gap:8px;align-items:center;padding:8px 0;border-bottom:1px solid #eef1f5}
.iad .fdet{background:#f8fafc;border:1px dashed #cbd5e1;border-radius:10px;padding:10px 12px;margin:4px 0 8px}
.iad .mini{padding:4px 9px;min-height:34px}
.iad .scl{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}
.iad .scl button{border:1px solid #cbd5e1;background:#fff;border-radius:10px;padding:7px 12px;font-weight:650;cursor:pointer}
.iad .scl button[aria-pressed=true]{background:#0b1220;color:#fff;border-color:#0b1220}
.iad .chk{display:flex;gap:6px;align-items:center;font-size:14px}.iad .chk input{width:auto}
.iad textarea.big{min-height:150px;font-family:ui-monospace,Consolas,monospace;font-size:13px}
.iad .pill.g{background:#dcfce7;color:#166534}
@media(max-width:700px){.iad .frow{grid-template-columns:1fr 1fr}}`;

const LEVELS = [[0, 'Everyone (operators and above)'], [1, 'Level 1 and above'], [2, 'Level 2 and above'], [3, 'Level 3 and above']];
const blankForm = () => ({
  title: '', docNo: '', rev: 0, mode: 'once', group: '', dept: '', lines: [], models: [], active: true, desc: '', unitKind: 'Boom', unitLabel: 'Serial no.', roundMin: 0,
  header: { model: true, line: true, shift: true },
  sections: [{ id: nid('s'), title: 'Section 1', kind: 'fields', fields: [] }],
  signoffs: [{ id: 'op', label: 'Filled by', role: 'self' }, { id: 'sup', label: 'Supervisor sign', role: 'supervisor', required: true }],
  access: { minFillLevel: 0, viewDepts: [], qualitySeesAll: true }, notify: { supervisor: true, quality: false }
});
const lines2 = (t) => String(t || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean);

export async function renderInspectionAdmin(panel, ctx) {
  if (!document.getElementById('iadCss')) { const s = document.createElement('style'); s.id = 'iadCss'; s.textContent = CSS; document.head.appendChild(s); }
  let forms = [], setup = {}, master = { stations: [] };
  const fail = (e) => toast(friendlyError(e));
  const load = async () => { [forms, setup, master] = await Promise.all([listInspForms(), getInspSetup(), getMaster().catch(() => ({ stations: [] }))]); };
  try { await load(); } catch (e) { panel.innerHTML = `<div class="empty"><b>Could not load.</b><p>${esc(friendlyError(e))}</p></div>`; return; }
  const depts = () => allMasterDepts(master);

  /* ---------- list ---------- */
  function drawList() {
    panel.innerHTML = `<div class="iad ix"><div class="toolbar"><span class="hint">Sheets you make here appear on the Inspection &amp; DPR page for the right people.</span><span style="flex:1"></span>
      <button type="button" class="btn btn-ghost" id="bSetup">Lists (defects, welders, models)</button>
      <button type="button" class="btn btn-ghost" id="bSeed">Load starter sheets</button>
      <button type="button" class="btn btn-ghost" id="bImp">Import</button>
      <button type="button" class="btn btn-primary" id="bNew">${icon('plus')}<span>New sheet</span></button></div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Sheet</th><th>Group</th><th>Kind</th><th>Department / line</th><th>Rev</th><th>Status</th><th></th></tr></thead><tbody>
      ${forms.map((f) => `<tr><td data-label="Sheet"><b>${esc(f.title)}</b><br><small style="color:var(--muted)">${esc(f.docNo || '')}</small></td><td data-label="Group">${esc(f.group || '')}</td><td data-label="Kind">${esc(MODES[f.mode]?.short || '')}</td>
        <td data-label="Department / line">${esc([f.dept, (f.lines || []).join(', ')].filter(Boolean).join(' › '))}</td><td data-label="Rev">${esc(f.rev ?? 0)}</td>
        <td data-label="Status"><span class="pill ${f.active === false ? '' : 'g'}">${f.active === false ? 'Hidden' : 'Shown'}</span></td>
        <td class="acts-td"><div class="acts"><button type="button" class="btn btn-ghost btn-sm" data-e="${esc(f.id)}">${icon('edit')}<span>Edit</span></button>
          <button type="button" class="btn btn-ghost btn-sm" data-c="${esc(f.id)}">Duplicate</button><button type="button" class="btn btn-ghost btn-sm" data-t="${esc(f.id)}">${f.active === false ? 'Show' : 'Hide'}</button>
          <button type="button" class="btn btn-danger btn-sm" data-d="${esc(f.id)}" aria-label="Delete">${icon('trash')}</button></div></td></tr>`).join('')
        || '<tr><td colspan="7"><div class="empty">No sheet yet. Select “Load starter sheets” to add the ones built from your check sheets, or “New sheet”.</div></td></tr>'}
      </tbody></table></div></div>`;
    const find = (id) => forms.find((f) => f.id === id);
    panel.querySelector('#bNew').onclick = () => edit(null);
    panel.querySelector('#bSetup').onclick = openSetup;
    panel.querySelector('#bSeed').onclick = loadSeed;
    panel.querySelector('#bImp').onclick = () => edit(null, false, 'import');
    panel.querySelectorAll('[data-e]').forEach((b) => { b.onclick = () => edit(find(b.dataset.e)); });
    panel.querySelectorAll('[data-c]').forEach((b) => { b.onclick = () => { const f = JSON.parse(JSON.stringify(find(b.dataset.c))); delete f.id; delete f.revLog; f.title += ' (copy)'; f.rev = 0; edit(f, true); }; });
    panel.querySelectorAll('[data-t]').forEach((b) => { b.onclick = async () => { const f = find(b.dataset.t); try { await saveInspForm(f.id, { ...f, active: f.active === false }, { by: ctx.name }); await load(); drawList(); } catch (e) { fail(e); } }; });
    panel.querySelectorAll('[data-d]').forEach((b) => { b.onclick = async () => {
      const f = find(b.dataset.d);
      if (!(await confirmBox({ title: 'Delete this sheet?', message: `“${f.title}” will be removed. Records already filled stay in the database.`, okLabel: 'Delete', danger: true }))) return;
      try { await deleteInspForm(f.id); await load(); drawList(); toast('Deleted.'); } catch (e) { fail(e); } }; });
  }

  async function loadSeed() {
    const { SEED_FORMS, SEED_SETUP } = await import('./insp-seed.js');
    const have = new Set(forms.map((f) => f.id)), fresh = SEED_FORMS.filter((f) => !have.has(f.id));
    if (!(await confirmBox({ title: 'Load starter sheets', message: `${fresh.length} sheets will be added (${SEED_FORMS.length - fresh.length} already exist and are left alone): machining self inspection, cutting shop DPRs, line audit, NDT, welding parameter audit and slips. Defect codes and the welder list are added if empty. You can edit every sheet afterwards.`, okLabel: 'Add them' }))) return;
    try {
      for (const f of fresh) { const { id, ...rest } = f; await saveInspForm(id, { ...rest, active: true }, { by: ctx.name, change: 'Loaded from starter sheets' }); }
      const patch = {};
      if (!(setup.defects || []).length) patch.defects = SEED_SETUP.defects;
      if (!(setup.workers || []).length) patch.workers = SEED_SETUP.workers;
      if (!(setup.models || []).length) patch.models = SEED_SETUP.models;
      if (!(setup.shifts || []).length) patch.shifts = SEED_SETUP.shifts;
      if (Object.keys(patch).length) await saveInspSetup(patch);
      await load(); drawList(); toast(`${fresh.length} sheets added.`);
    } catch (e) { fail(e); }
  }

  /* ---------- lists ---------- */
  function openSetup() {
    const d = (setup.defects || []).map((x) => `${x.code} | ${x.name} | ${x.cat}`).join('\n');
    const w = (setup.workers || []).map((x) => `${x.name} | ${x.code || ''} | ${x.line || ''}`).join('\n');
    openModal({
      title: 'Lists used by the sheets', wide: true,
      html: `<div class="iad ix"><label class="l" for="sd">Defect codes (one per line: CODE | Name | Category)</label><textarea id="sd" class="big">${esc(d)}</textarea>
        <label class="l" for="sw" style="margin-top:12px">Welders / operators (one per line: Name | Code | Line)</label><textarea id="sw" class="big">${esc(w)}</textarea>
        <div class="g2" style="margin-top:12px"><div><label class="l" for="sm">Models (comma separated)</label><input id="sm" value="${esc((setup.models || []).join(', '))}"></div>
        <div><label class="l" for="ss">Shifts (comma separated)</label><input id="ss" value="${esc((setup.shifts || ['A', 'B', 'C']).join(', '))}"></div></div>
        <p class="hint">Paste straight from Excel: columns separated by a tab also work.</p></div>`,
      actions: [{ label: 'Cancel', onClick: (m) => m.close() }, { label: 'Save lists', kind: 'primary', onClick: async (m, btn) => {
        const cut = (l) => l.split(/\s*\|\s*|\t/).map((x) => x.trim());
        const defects = lines2(m.body.querySelector('#sd').value).map(cut).filter((r) => r[0]).map((r) => ({ code: r[0].toUpperCase(), name: r[1] || r[0], cat: r[2] || 'Welding' }));
        const workers = lines2(m.body.querySelector('#sw').value).map(cut).filter((r) => r[0]).map((r) => ({ name: r[0], code: r[1] || '', line: r[2] || '' }));
        const csv = (id) => m.body.querySelector(id).value.split(',').map((x) => x.trim()).filter(Boolean);
        btn.disabled = true;
        try { await saveInspSetup({ defects, workers, models: csv('#sm'), shifts: csv('#ss') }); await load(); m.close(); toast('Lists saved.'); } catch (e) { fail(e); btn.disabled = false; }
      } }]
    });
  }

  /* ---------- editor ---------- */
  function edit(src, asNew = false, startTab = 'basics') {
    const isNew = !src || asNew;
    const F = JSON.parse(JSON.stringify(src || blankForm()));
    F.access = { minFillLevel: 0, viewDepts: [], qualitySeesAll: true, ...(F.access || {}) };
    F.notify = { supervisor: true, quality: false, ...(F.notify || {}) };
    F.header = { model: true, line: true, shift: true, ...(F.header || {}) };
    F.lines = F.lines || []; F.models = F.models || []; F.signoffs = F.signoffs || [];
    let tab = startTab, secId = F.sections[0]?.id, open = new Set(), revise = !isNew, change = '';
    const groups = [...new Set(forms.map((f) => f.group).filter(Boolean))];
    const sec = () => F.sections.find((s) => s.id === secId) || F.sections[0];

    function draw() {
      panel.innerHTML = `<div class="iad ix"><div class="toolbar"><button type="button" class="btn btn-ghost" id="eBack">← Sheets</button><h3 style="margin:0">${isNew ? 'New sheet' : esc(src.title)}</h3><span style="flex:1"></span>
        <button type="button" class="btn btn-ghost" id="ePrev">Preview</button><button type="button" class="btn btn-primary" id="eSave">Save</button></div>
        <div class="tabsb" role="tablist">${[['basics', 'Basics'], ['fields', 'Sections & fields'], ['people', 'Sign-off & who sees it'], ['import', 'Import'], ['rev', 'Revisions']].map(([k, l]) => `<button role="tab" data-tab="${k}" aria-selected="${tab === k}">${l}</button>`).join('')}</div>
        <div id="ebody"></div></div>`;
      panel.querySelector('#eBack').onclick = async () => { if (await confirmBox({ title: 'Leave without saving?', message: 'Changes on this page are not saved yet.', okLabel: 'Leave', danger: true })) drawList(); };
      panel.querySelector('#eSave').onclick = save;
      panel.querySelector('#ePrev').onclick = preview;
      panel.querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => { tab = b.dataset.tab; draw(); }; });
      ({ basics, fields, people, rev, import: importTab })[tab](panel.querySelector('#ebody'));
    }
    const bindInputs = (host) => {
      host.querySelectorAll('[data-m]').forEach((el) => {
        const path = el.dataset.m.split('.');
        const set = () => { let o = F; path.slice(0, -1).forEach((k) => { o = o[k]; }); const k = path[path.length - 1]; o[k] = el.type === 'checkbox' ? el.checked : (el.dataset.num ? Number(el.value) || 0 : el.value); };
        el.addEventListener(el.tagName === 'SELECT' || el.type === 'checkbox' ? 'change' : 'input', () => { set(); if (el.dataset.redraw) draw(); });
      });
    };

    /* import */
    async function importTab(h) {
      const { renderImport } = await import('./insp-import.js');
      renderImport(h, { F, onAdded: (n) => { secId = F.sections[F.sections.length - 1].id; tab = 'fields'; draw(); toast(`${n} section${n === 1 ? '' : 's'} added. Check them below, then Save.`); } });
    }

    /* basics */
    function basics(h) {
      const lines = F.dept ? masterLines(master, F.dept).filter(Boolean) : [];
      h.innerHTML = `<div class="box"><h3>Sheet</h3><div class="g2">
        <div><label class="l">Sheet name</label><input data-m="title" value="${esc(F.title)}" placeholder="e.g. Boom machining – R210X"></div>
        <div><label class="l">Document no.</label><input data-m="docNo" value="${esc(F.docNo)}" placeholder="HDIN/FAB/F/023"></div>
        <div><label class="l">Group (shows as a heading on the page)</label><input data-m="group" list="gl" value="${esc(F.group)}" placeholder="Machining, Line audit…"><datalist id="gl">${groups.map((g) => `<option value="${esc(g)}">`).join('')}</datalist></div>
        <div><label class="l">Kind of sheet</label><select data-m="mode" data-redraw="1">${Object.entries(MODES).map(([k, v]) => `<option value="${k}"${F.mode === k ? ' selected' : ''}>${esc(v.label)}</option>`).join('')}</select><div class="hint">${esc(MODES[F.mode].hint)}</div></div></div></div>
        ${F.mode === 'unit' ? `<div class="box"><h3>Product tracking</h3><div class="g2">
          <div><label class="l">Kind of product</label><input data-m="unitKind" list="uk" value="${esc(F.unitKind)}"><datalist id="uk"><option>Boom</option><option>Arm</option><option>Upper</option><option>Lower</option></datalist><div class="hint">Sheets with the same kind share one product history.</div></div>
          <div><label class="l">Number label shown to the operator</label><input data-m="unitLabel" value="${esc(F.unitLabel)}" placeholder="Boom No. / Structure no."></div>
          <div><label class="l">Audit round every (minutes, 0 = none)</label><input type="number" min="0" step="10" data-m="roundMin" data-num="1" value="${esc(F.roundMin)}"><div class="hint">Line audit: products show “due” when this time has passed since the last round.</div></div></div></div>` : ''}
        <div class="box"><h3>Where it is used</h3><div class="g2">
          <div><label class="l">Department</label><select data-m="dept" data-redraw="1"><option value="">Select…</option>${[...new Set([...depts(), F.dept].filter(Boolean))].map((d) => `<option${d === F.dept ? ' selected' : ''}>${esc(d)}</option>`).join('')}</select></div>
          <div><label class="l">Models (empty = all)</label><input id="eMod" value="${esc(F.models.join(', '))}" placeholder="R210X, R220LSDX"></div></div>
          <label class="l" style="margin-top:10px">Lines (none ticked = every line of the department)</label>
          <div class="chips">${(lines.length ? lines : F.lines).map((l) => `<button type="button" class="cp" data-line="${esc(l)}" aria-pressed="${F.lines.includes(l)}">${esc(l)}</button>`).join('') || '<span class="hint">Pick the department first.</span>'}</div></div>
        <div class="box"><h3>Asked at the start</h3><div style="display:flex;gap:18px;flex-wrap:wrap"><label class="chk"><input type="checkbox" data-m="header.line"${F.header.line !== false ? ' checked' : ''}> Line</label><label class="chk"><input type="checkbox" data-m="header.model"${F.header.model ? ' checked' : ''}> Model</label><label class="chk"><input type="checkbox" data-m="header.shift"${F.header.shift !== false ? ' checked' : ''}> Shift</label></div>
          <p class="hint">The person’s name, date and time are always recorded automatically. Department, line, model and shift start from the person’s own defaults.</p>
          <label class="chk" style="margin-top:8px"><input type="checkbox" data-m="active"${F.active !== false ? ' checked' : ''}> Show this sheet to users</label></div>`;
      bindInputs(h);
      h.querySelector('#eMod').oninput = (e) => { F.models = e.target.value.split(',').map((x) => x.trim()).filter(Boolean); };
      h.querySelectorAll('[data-line]').forEach((b) => { b.onclick = () => { const l = b.dataset.line; F.lines = F.lines.includes(l) ? F.lines.filter((x) => x !== l) : [...F.lines, l]; b.setAttribute('aria-pressed', String(F.lines.includes(l))); }; });
    }

    /* sections and fields */
    function fields(h) {
      const s = sec();
      h.innerHTML = `<div class="box"><h3>Sections</h3><p class="hint">A section is a block of the sheet. For a per-product sheet each section is a <b>stage</b> that is filled when the product reaches it.</p>
        <div class="scl">${F.sections.map((x) => `<button type="button" data-sec="${esc(x.id)}" aria-pressed="${x.id === s.id}">${esc(x.title || 'Untitled')}</button>`).join('')}<button type="button" id="addSec">+ Add section</button></div>
        <div class="g2"><div><label class="l">Section name</label><input id="sTitle" value="${esc(s.title)}"></div>
          <div><label class="l">Layout</label><select id="sKind"><option value="fields"${s.kind !== 'table' ? ' selected' : ''}>Questions, one after another</option><option value="table"${s.kind === 'table' ? ' selected' : ''}>Table (rows of the same columns)</option></select></div></div>
        ${s.kind === 'table' ? `<div class="g2" style="margin-top:10px"><label class="chk"><input type="checkbox" id="sAdd"${s.addRows ? ' checked' : ''}> Operator can add rows</label><div><label class="l">Minimum rows to fill</label><input type="number" min="0" id="sMin" value="${esc(s.minRows || 0)}"></div></div>` : ''}
        <div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn btn-ghost btn-sm" id="secUp">Move up</button><button type="button" class="btn btn-ghost btn-sm" id="secDn">Move down</button><button type="button" class="btn btn-danger btn-sm" id="secDel">Delete section</button></div></div>
        <div class="box"><h3>${s.kind === 'table' ? 'Columns' : 'Fields'} in “${esc(s.title)}”</h3>
          ${s.fields.map((f, i) => fieldRow(f, i, s)).join('') || '<p class="hint">No fields yet.</p>'}
          <button type="button" class="btn btn-ghost" id="addF" style="margin-top:10px">${icon('plus')}<span>Add ${s.kind === 'table' ? 'column' : 'field'}</span></button></div>
        ${s.kind === 'table' ? `<div class="box"><h3>Ready-made rows (optional)</h3><p class="hint">Rows that already exist on the sheet, for example every welding machine. Paste from Excel, one row per line, columns in the same order as above. Columns marked “locked” cannot be changed by the operator.</p>
          <textarea id="sRows" class="big" placeholder="${esc(s.fields.map((f) => f.label).join('\t'))}">${esc((s.rows || []).map((r) => s.fields.map((f) => r[f.id] ?? '').join('\t')).join('\n'))}</textarea></div>` : ''}`;
      h.querySelectorAll('[data-sec]').forEach((b) => { b.onclick = () => { secId = b.dataset.sec; draw(); }; });
      h.querySelector('#addSec').onclick = () => { const n = { id: nid('s'), title: 'Section ' + (F.sections.length + 1), kind: 'fields', fields: [] }; F.sections.push(n); secId = n.id; draw(); };
      h.querySelector('#sTitle').oninput = (e) => { s.title = e.target.value; };
      h.querySelector('#sKind').onchange = (e) => { s.kind = e.target.value; if (s.kind === 'table') s.addRows = true; draw(); };
      h.querySelector('#sAdd')?.addEventListener('change', (e) => { s.addRows = e.target.checked; });
      h.querySelector('#sMin')?.addEventListener('input', (e) => { s.minRows = Number(e.target.value) || 0; });
      const mv = (arr, i, d) => { const j = i + d; if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; };
      h.querySelector('#secUp').onclick = () => { mv(F.sections, F.sections.indexOf(s), -1); draw(); };
      h.querySelector('#secDn').onclick = () => { mv(F.sections, F.sections.indexOf(s), 1); draw(); };
      h.querySelector('#secDel').onclick = () => { if (F.sections.length < 2) { toast('A sheet needs at least one section.'); return; } F.sections = F.sections.filter((x) => x !== s); secId = F.sections[0].id; draw(); };
      h.querySelector('#addF').onclick = () => { const f = { id: nid('f'), label: '', type: 'okng', req: true }; s.fields.push(f); open.add(f.id); draw(); h.querySelector(`[data-fl="${f.id}"]`)?.focus(); };
      h.querySelectorAll('[data-fi]').forEach((row) => {
        const f = s.fields.find((x) => x.id === row.dataset.fi), i = s.fields.indexOf(f);
        row.querySelector('[data-fl]').oninput = (e) => { f.label = e.target.value; };
        row.querySelector('[data-ft]').onchange = (e) => { f.type = e.target.value; open.add(f.id); draw(); };
        row.querySelector('[data-fr]').onchange = (e) => { f.req = e.target.checked; };
        row.querySelector('[data-fo]').onclick = () => { open.has(f.id) ? open.delete(f.id) : open.add(f.id); draw(); };
        row.querySelector('[data-fu]').onclick = () => { mv(s.fields, i, -1); draw(); };
        row.querySelector('[data-fd]').onclick = () => { mv(s.fields, i, 1); draw(); };
        row.querySelector('[data-fx]').onclick = () => { s.fields.splice(i, 1); draw(); };
        const det = row.querySelector('.fdet');
        if (det) det.querySelectorAll('[data-p]').forEach((el) => {
          el.oninput = el.onchange = () => {
            const p = el.dataset.p;
            if (p === 'opts') f.opts = lines2(el.value);
            else if (p === 'sides') f.sides = el.value.split(',').map((x) => x.trim()).filter(Boolean);
            else if (el.type === 'checkbox') f[p] = el.checked;
            else if (el.type === 'number' && p !== 'x') f[p] = el.value === '' ? undefined : Number(el.value);
            else f[p] = el.value;
          };
        });
      });
      h.querySelector('#sRows')?.addEventListener('input', (e) => {
        s.rows = lines2(e.target.value.replace(/\r/g, '')).map((line) => { const c = line.split('\t'); const r = {}; s.fields.forEach((f, k) => { if (clean(c[k])) r[f.id] = clean(c[k]); }); return r; });
      });
    }
    function fieldRow(f, i, s) {
      const isOpen = open.has(f.id);
      const det = !isOpen ? '' : `<div class="fdet"><div class="g2">
        ${f.type === 'measure' ? `<div><label class="l">Spec shown to operator</label><input data-p="spec" value="${esc(f.spec || '')}" placeholder="Ø90"></div>
          <div><label class="l">Lowest OK value</label><input type="number" step="any" data-p="min" value="${esc(f.min ?? '')}"></div>
          <div><label class="l">Highest OK value</label><input type="number" step="any" data-p="max" value="${esc(f.max ?? '')}"></div><div><label class="l">Unit</label><input data-p="unit" value="${esc(f.unit || '')}" placeholder="mm"></div>` : ''}
        ${f.type === 'okng' ? `<div><label class="l">Standard / spec shown</label><input data-p="spec" value="${esc(f.spec || '')}"></div>` : ''}
        ${['dropdown', 'radio', 'multi'].includes(f.type) ? `<div style="grid-column:1/-1"><label class="l">Choices (one per line)</label><textarea data-p="opts" rows="4">${esc((f.opts || []).join('\n'))}</textarea></div>` : ''}
        ${f.type === 'defects' ? `<div><label class="l">Defect group shown first</label><select data-p="dcat">${['Welding', 'Cutting', 'Painting'].map((c) => `<option${(f.dcat || 'Welding') === c ? ' selected' : ''}>${c}</option>`).join('')}</select></div>` : ''}
        ${s.kind !== 'table' && ['okng', 'measure'].includes(f.type) ? `<div><label class="l">Sides (e.g. LH, RH)</label><input data-p="sides" value="${esc((f.sides || []).join(', '))}" placeholder="leave empty for one value"></div>
          <div><label class="l">Group heading</label><input data-p="group" value="${esc(f.group || '')}" placeholder="Front Casting"></div>` : ''}
        ${s.kind !== 'table' && !['okng', 'measure'].includes(f.type) ? `<div><label class="l">Group heading</label><input data-p="group" value="${esc(f.group || '')}"></div>` : ''}
        <div><label class="l">Checking method / gauge</label><input data-p="method" value="${esc(f.method || '')}" placeholder="Bore gauge, V.C."></div>
        <div><label class="l">Help text</label><input data-p="hint" value="${esc(f.hint || '')}"></div>
        ${s.kind === 'table' ? `<label class="chk"><input type="checkbox" data-p="preset"${f.preset ? ' checked' : ''}> Locked column (filled by the ready-made rows)</label>
          ${['number', 'measure'].includes(f.type) ? `<label class="chk"><input type="checkbox" data-p="sum"${f.sum ? ' checked' : ''}> Show total of this column</label>` : ''}` : ''}</div></div>`;
      return `<div data-fi="${esc(f.id)}"><div class="frow"><input data-fl="${esc(f.id)}" value="${esc(f.label)}" placeholder="Question / column name" aria-label="Field name">
        <select data-ft aria-label="Type">${FIELD_TYPES.map(([v, l]) => `<option value="${v}"${f.type === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>
        <label class="chk"><input type="checkbox" data-fr${f.req ? ' checked' : ''}> Required</label>
        <button type="button" class="btn btn-ghost btn-sm mini" data-fo>${isOpen ? 'Hide details' : 'Details'}</button>
        <button type="button" class="btn btn-ghost btn-sm mini" data-fu aria-label="Move up">↑</button><button type="button" class="btn btn-ghost btn-sm mini" data-fd aria-label="Move down">↓</button>
        <button type="button" class="btn btn-danger btn-sm mini" data-fx aria-label="Delete">✕</button></div>${det}</div>`;
    }

    /* sign-off and access */
    function people(h) {
      h.innerHTML = `<div class="box"><h3>Sign-off after the sheet is sent</h3><p class="hint">The page finds the right person automatically from “Reports to”, level and department set for each user. “Immediate supervisor” is the next person above the one who filled the sheet.</p>
        ${F.signoffs.map((x, i) => `<div class="frow" data-so="${i}" style="grid-template-columns:minmax(160px,3fr) minmax(150px,2fr) minmax(120px,1.5fr) auto auto"><input data-sl value="${esc(x.label)}" aria-label="Sign-off name"><select data-sr>${SIGN_ROLES.map(([v, l]) => `<option value="${v}"${x.role === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>
          ${x.role === 'dept' ? `<select data-sd><option value="">Department…</option>${[...new Set([...depts(), x.dept].filter(Boolean))].map((d) => `<option${d === x.dept ? ' selected' : ''}>${esc(d)}</option>`).join('')}</select>` : '<span></span>'}
          <label class="chk"><input type="checkbox" data-sq${x.required !== false && x.role !== 'self' ? ' checked' : ''}${x.role === 'self' ? ' disabled' : ''}> Must sign</label><button type="button" class="btn btn-danger btn-sm mini" data-sx>✕</button></div>`).join('')}
        <button type="button" class="btn btn-ghost" id="addSo" style="margin-top:10px">${icon('plus')}<span>Add sign-off</span></button></div>
        <div class="box"><h3>Who sees and fills it</h3><div class="g2"><div><label class="l">Who can fill</label><select data-m="access.minFillLevel" data-num="1">${LEVELS.map(([v, l]) => `<option value="${v}"${Number(F.access.minFillLevel) === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></div></div>
          <p class="hint">People of the sheet’s department${F.lines.length ? ' (and, for line users, the lines ticked)' : ''} see it. Add other departments that must also see it:</p>
          <div class="chips">${[...new Set([...depts(), ...(F.access.viewDepts || [])])].map((d) => `<button type="button" class="cp" data-vd="${esc(d)}" aria-pressed="${(F.access.viewDepts || []).includes(d)}">${esc(d)}</button>`).join('')}</div>
          <label class="chk" style="margin-top:10px"><input type="checkbox" data-m="access.qualitySeesAll"${F.access.qualitySeesAll !== false ? ' checked' : ''}> Quality department can see this sheet</label>
          <p class="hint">Administrators always see everything. Users only see the sheets that match their access departments and line.</p></div>`;
      bindInputs(h);
      const so = (el) => F.signoffs[Number(el.closest('[data-so]').dataset.so)];
      h.querySelectorAll('[data-sl]').forEach((el) => { el.oninput = () => { so(el).label = el.value; }; });
      h.querySelectorAll('[data-sr]').forEach((el) => { el.onchange = () => { const x = so(el); x.role = el.value; if (x.role === 'self') x.required = false; draw(); }; });
      h.querySelectorAll('[data-sd]').forEach((el) => { el.onchange = () => { so(el).dept = el.value; }; });
      h.querySelectorAll('[data-sq]').forEach((el) => { el.onchange = () => { so(el).required = el.checked; }; });
      h.querySelectorAll('[data-sx]').forEach((el) => { el.onclick = () => { F.signoffs.splice(Number(el.closest('[data-so]').dataset.so), 1); draw(); }; });
      h.querySelector('#addSo').onclick = () => { F.signoffs.push({ id: nid('g'), label: 'Verified by', role: 'supervisor', required: true }); draw(); };
      h.querySelectorAll('[data-vd]').forEach((b) => { b.onclick = () => { const d = b.dataset.vd, a = F.access.viewDepts || []; F.access.viewDepts = a.includes(d) ? a.filter((x) => x !== d) : [...a, d]; b.setAttribute('aria-pressed', String(F.access.viewDepts.includes(d))); }; });
    }

    /* revisions */
    async function rev(h) {
      h.innerHTML = '<div class="box">Loading…</div>';
      const log = isNew ? [] : (src.revLog || []).slice().reverse();
      h.innerHTML = `<div class="box"><h3>Revision record</h3>${isNew ? '<p class="hint">This will be issued as revision ' + esc(F.rev ?? 0) + '.</p>' : `
        <label class="chk"><input type="checkbox" id="rvOn"${revise ? ' checked' : ''}> This change is a new revision (Rev ${esc(src.rev ?? 0)} → Rev ${esc((src.rev ?? 0) + 1)})</label>
        <p class="hint">Records filled earlier keep opening with the sheet exactly as it was in their revision. Untick only to fix a spelling mistake.</p>
        <label class="l" for="rvTx" style="margin-top:8px">What changed? ${revise ? '(required)' : ''}</label><textarea id="rvTx" rows="3" placeholder="e.g. Bore tolerance of Front Casting changed to +0.12 / +0.07">${esc(change)}</textarea>`}
        <h3 style="margin-top:16px">History</h3>${log.length ? `<table class="tbl"><thead><tr><th>Rev</th><th>Date</th><th>By</th><th>Change</th></tr></thead><tbody>${log.map((r) => `<tr><td>${esc(r.rev)}</td><td>${esc(new Date(r.atMs).toLocaleDateString('en-IN'))}</td><td>${esc(r.by || '')}</td><td>${esc(r.change || '')}</td></tr>`).join('')}</tbody></table>` : '<p class="hint">No revision yet.</p>'}</div>`;
      h.querySelector('#rvOn')?.addEventListener('change', (e) => { revise = e.target.checked; rev(h); });
      h.querySelector('#rvTx')?.addEventListener('input', (e) => { change = e.target.value; });
    }

    function preview() {
      if (!F.sections.length) return;
      openModal({
        title: 'Preview: ' + (F.title || 'Sheet'), wide: true,
        html: `<div class="ix">${F.sections.map((s) => `<section class="sc" style="background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px;margin-bottom:14px"><h3 style="margin:0 0 10px">${esc(s.title)}</h3><div data-pv="${esc(s.id)}"></div></section>`).join('')}<p class="hint">Nothing entered here is saved.</p></div>`,
        onOpen: (m) => F.sections.forEach((s) => mountSection(m.body.querySelector(`[data-pv="${s.id}"]`), s, s.kind === 'table' ? (s.rows || []).map((r) => ({ ...r })) : {}, { setup }))
      });
    }
    function problems() {
      const p = [];
      if (!clean(F.title)) p.push('Give the sheet a name.');
      if (!F.dept) p.push('Select the department.');
      if (F.mode === 'unit' && !clean(F.unitKind)) p.push('Enter the kind of product (Boom, Arm…).');
      F.sections.forEach((s) => {
        if (!clean(s.title)) p.push('A section has no name.');
        if (!s.fields.length) p.push(`Section “${s.title}” has no fields.`);
        s.fields.forEach((f) => {
          if (!clean(f.label)) p.push(`A field in “${s.title}” has no name.`);
          if (['dropdown', 'radio', 'multi'].includes(f.type) && !(f.opts || []).length) p.push(`“${f.label}” needs choices.`);
          if (f.type === 'measure' && f.min == null && f.max == null) p.push(`“${f.label}” needs a lowest or highest OK value (or change it to OK / NOT OK).`);
        });
      });
      if (!isNew && revise && !clean(change)) p.push('Write what changed (Revisions tab).');
      return p;
    }
    async function save() {
      const p = problems();
      if (p.length) { toast(p[0]); return; }
      const btn = panel.querySelector('#eSave'); btn.disabled = true;
      F.sections.forEach((s) => s.fields.forEach((f) => { Object.keys(f).forEach((k) => { if (f[k] === undefined || f[k] === '' || (Array.isArray(f[k]) && !f[k].length)) delete f[k]; }); }));
      try {
        const data = { ...F }; delete data.id;
        await saveInspForm(isNew ? null : src.id, data, { by: ctx.name, revise: !isNew && revise, change: clean(change) || (isNew ? 'First issue' : '') });
        await load(); toast('Saved.'); drawList();
      } catch (e) { fail(e); btn.disabled = false; }
    }
    draw();
  }
  drawList();
}
