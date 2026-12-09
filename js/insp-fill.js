/* =====================================================================
   js/insp-fill.js
   Draws one section of an inspection form (fields or a table) for filling, and the read-only view of a filled section.
   Big touch targets for the shop floor: OK / NOT OK buttons, live tolerance check, defect-code chips.
   ===================================================================== */
import { esc } from './wip-core.js';
import { judge, hasSides, sidesOf, rangeText, isNum, isFilled, sumOf, fmtNum, cellsOf, sectionVerdict } from './insp-core.js';

export const INSP_CSS = `
.ix [hidden]{display:none!important}
.ix .fld{background:#fff;border:1px solid var(--line);border-radius:12px;padding:12px 14px;margin:0 0 10px}
.ix .fld.bad{border-color:#dc2626;box-shadow:0 0 0 1px #dc2626}
.ix .fld.isng{border-left:6px solid #dc2626}.ix .fld.isok{border-left:6px solid #16a34a}
.ix .fl{font-weight:650;font-size:15.5px;line-height:1.3}.ix .fl i{color:#dc2626;font-style:normal}
.ix .fl small{display:block;font-weight:500;color:var(--muted);font-size:13px;margin-top:2px}
.ix .spec{display:inline-block;background:#eef2ff;color:#3730a3;border-radius:6px;padding:2px 8px;font-size:12.5px;font-weight:650;margin:4px 6px 0 0}
.ix .spec.m{background:#f1f5f9;color:#475569}
.ix .grp{font-size:13px;font-weight:700;color:#334155;margin:16px 2px 8px;text-transform:none;letter-spacing:.2px;border-bottom:2px solid #e2e8f0;padding-bottom:4px}
.ix .sides{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-top:8px}
.ix .sdc{display:flex;flex-direction:column;gap:6px}.ix .sdc b{font-size:12.5px;color:#475569}
.ix .ob{display:flex;gap:8px}
.ix .ob button{flex:1;min-height:46px;border-radius:10px;border:2px solid #cbd5e1;background:#fff;font-weight:750;font-size:15px;color:#475569;cursor:pointer}
.ix .ob button.okb[aria-pressed=true]{background:#dcfce7;border-color:#16a34a;color:#166534}
.ix .ob button.ngb[aria-pressed=true]{background:#fee2e2;border-color:#dc2626;color:#991b1b}
.ix .mrow{display:flex;gap:8px;align-items:center}.ix .mrow input{min-height:46px;font-size:17px;font-variant-numeric:tabular-nums}
.ix .vd{min-width:46px;text-align:center;border-radius:8px;padding:7px 8px;font-weight:750;font-size:13px;background:#f1f5f9;color:#94a3b8}
.ix .vd.ok{background:#dcfce7;color:#166534}.ix .vd.ng{background:#fee2e2;color:#991b1b}
.ix input.ng{border-color:#dc2626;background:#fef2f2}.ix input.ok{border-color:#16a34a}
.ix .chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
.ix .cp{min-height:40px;padding:6px 14px;border-radius:999px;border:2px solid #cbd5e1;background:#fff;font-weight:700;font-size:14px;color:#334155;cursor:pointer}
.ix .cp[aria-pressed=true]{background:#0b1220;border-color:#0b1220;color:#fff}
.ix .cp.okc[aria-pressed=true]{background:#16a34a;border-color:#16a34a}
.ix .cp.dc[aria-pressed=true]{background:#dc2626;border-color:#dc2626}
.ix .cp.more{border-style:dashed;color:#64748b}
.ix .tw{overflow-x:auto;border:1px solid var(--line);border-radius:12px;background:#fff}
.ix table.tb{border-collapse:collapse;width:100%;font-size:14px}
.ix table.tb th{background:#f1f5f9;text-align:left;padding:8px 8px;font-size:12.5px;color:#334155;border-bottom:1px solid var(--line);white-space:nowrap}
.ix table.tb td{padding:5px 6px;border-bottom:1px solid #eef1f5;vertical-align:middle}
.ix table.tb td input,.ix table.tb td select{min-height:40px;padding:6px 8px;font-size:14.5px;min-width:80px}
.ix table.tb td.pre{font-weight:600;color:#334155;padding:8px;min-width:90px}
.ix table.tb tfoot td{background:#f8fafc;font-weight:750;padding:8px}
.ix table.tb .rx{width:34px}.ix .rbtn{border:0;background:none;color:#94a3b8;font-size:20px;cursor:pointer;min-width:34px;min-height:34px}
.ix .addrow{margin-top:10px}
.ix td.ng input,.ix td.ng select{border-color:#dc2626;background:#fef2f2}
.ix .ro .v{font-weight:650}.ix .ro .v.ng{color:#b91c1c}.ix .ro .v.ok{color:#166534}
.ix table.vt{border-collapse:collapse;width:100%;font-size:14px}.ix table.vt th{background:#f1f5f9;text-align:left;padding:7px 8px;font-size:12.5px}
.ix table.vt td{padding:7px 8px;border-bottom:1px solid #eef1f5}.ix table.vt td.ng{background:#fef2f2;color:#991b1b;font-weight:700}.ix table.vt td.ok{color:#166534}
.ix .kv{display:grid;grid-template-columns:minmax(120px,38%) 1fr;gap:6px 12px;font-size:14.5px}.ix .kv dt{color:var(--muted)}.ix .kv dd{margin:0;font-weight:600}
@media(max-width:760px){
  .ix .tw{border:0;background:none;overflow:visible}
  .ix table.tb,.ix table.tb tbody,.ix table.tb tfoot,.ix table.tb tr,.ix table.tb td{display:block;width:100%}
  .ix table.tb thead{display:none}
  .ix table.tb tr{background:#fff;border:1px solid var(--line);border-radius:12px;padding:8px 10px;margin:0 0 10px;position:relative}
  .ix table.tb td{display:grid;grid-template-columns:40% 1fr;gap:8px;align-items:center;border:0;padding:4px 0}
  .ix table.tb td::before{content:attr(data-l);font-size:12.5px;font-weight:650;color:#64748b}
  .ix table.tb td.rx{position:absolute;top:2px;right:2px;width:auto;display:block}.ix table.tb td.rx::before{content:none}
  .ix table.tb tfoot tr{background:#f8fafc}
}`;

const dfl = (setup) => ({ defects: setup?.defects || [], workers: setup?.workers || [] });
const chip = (label, pressed, cls = '', data = '', title = '') => `<button type="button" class="cp ${cls}" aria-pressed="${pressed ? 'true' : 'false'}" ${data} title="${esc(title)}">${esc(label)}</button>`;

function specLine(f) {
  const bits = [];
  if (f.type === 'measure') {
    if (f.spec) bits.push(`<span class="spec">Spec ${esc(f.spec)}</span>`);
    const r = rangeText(f); if (r) bits.push(`<span class="spec">OK range ${esc(r)}</span>`);
  } else if (f.spec) bits.push(`<span class="spec">${esc(f.spec)}</span>`);
  if (f.method) bits.push(`<span class="spec m">${esc(f.method)}</span>`);
  if (f.unit && f.type === 'measure') bits.push(`<span class="spec m">${esc(f.unit)}</span>`);
  return bits.join('');
}

// One input for one field (and side). `at` is the data attributes that tell the handler where the value belongs.
function control(f, v, at, setup, tableCell = false) {
  const { defects, workers } = dfl(setup);
  const dis = '';
  switch (f.type) {
    case 'okng':
      return `<div class="ob" ${at}><button type="button" class="okb" data-v="OK" aria-pressed="${v === 'OK'}">OK</button><button type="button" class="ngb" data-v="NG" aria-pressed="${v === 'NG'}">NOT OK</button></div>`;
    case 'measure': case 'number': {
      const j = f.type === 'measure' ? judge(f, v) : '';
      return `<div class="mrow"><input type="number" inputmode="decimal" step="any" value="${esc(v ?? '')}" ${at} class="${j}" aria-label="${esc(f.label)}"${dis}>${f.type === 'measure' && !tableCell ? `<span class="vd ${j}" data-vd>${j === 'ok' ? 'OK' : j === 'ng' ? 'NOT OK' : '–'}</span>` : ''}</div>`;
    }
    case 'textarea': return `<textarea rows="2" ${at} aria-label="${esc(f.label)}">${esc(v ?? '')}</textarea>`;
    case 'date': return `<input type="date" value="${esc(v ?? '')}" ${at} aria-label="${esc(f.label)}">`;
    case 'time': return `<input type="time" value="${esc(v ?? '')}" ${at} aria-label="${esc(f.label)}">`;
    case 'dropdown':
      return `<select ${at} aria-label="${esc(f.label)}"><option value="">Select…</option>${(f.opts || []).map((o) => `<option${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
    case 'radio':
      return `<div class="chips" ${at} data-kind="one">${(f.opts || []).map((o) => chip(o, v === o, '', `data-v="${esc(o)}"`)).join('')}</div>`;
    case 'multi': {
      const a = Array.isArray(v) ? v : [];
      return `<div class="chips" ${at} data-kind="many">${(f.opts || []).map((o) => chip(o, a.includes(o), '', `data-v="${esc(o)}"`)).join('')}</div>`;
    }
    case 'defects': {
      const a = Array.isArray(v) ? v : [];
      const cat = f.dcat || 'Welding';
      const main = defects.filter((d) => d.cat === cat), rest = defects.filter((d) => d.cat !== cat);
      const extra = a.filter((c) => !main.some((d) => d.code === c) && c !== 'OK');
      return `<div class="chips" ${at} data-kind="defects">${chip('OK', a.includes('OK'), 'okc', 'data-v="OK"', 'No defect')}${main.map((d) => chip(d.code, a.includes(d.code), 'dc', `data-v="${esc(d.code)}"`, d.name)).join('')}`
        + (rest.length ? `<button type="button" class="cp more" data-more>More codes…</button><span data-rest hidden class="chips" style="margin:0">${rest.map((d) => chip(d.code, a.includes(d.code), 'dc', `data-v="${esc(d.code)}"`, d.cat + ': ' + d.name)).join('')}</span>` : '')
        + (extra.length && !rest.length ? extra.map((c) => chip(c, true, 'dc', `data-v="${esc(c)}"`)).join('') : '') + '</div>';
    }
    case 'worker': {
      const id = 'wl' + Math.random().toString(36).slice(2, 7);
      const list = workers.map((w) => w.name);
      return `<input type="text" list="${id}" value="${esc(v ?? '')}" ${at} placeholder="Select or type name" aria-label="${esc(f.label)}" autocomplete="off"><datalist id="${id}">${list.map((n) => `<option value="${esc(n)}">`).join('')}</datalist>`;
    }
    default: return `<input type="text" value="${esc(v ?? '')}" ${at} aria-label="${esc(f.label)}" autocomplete="off">`;
  }
}

/* ---------- fill ---------- */
// Draws `section` into `host`. Returns { get(), setRows(), verdict() }.
export function mountSection(host, section, initial, { setup = {}, onChange, readOnly = false, markMissing = false } = {}) {
  const table = section.kind === 'table';
  let data = table ? (Array.isArray(initial) ? initial.map((r) => ({ ...r })) : []) : { ...(initial || {}) };
  const byId = new Map(section.fields.map((f) => [f.id, f]));
  const changed = () => { paint(); onChange && onChange(data); };

  function draw() {
    host.classList.add('ix');
    host.innerHTML = table ? drawTable() : drawFields();
    paint();
  }
  function drawFields() {
    let last = null, out = '';
    section.fields.forEach((f) => {
      if (f.group && f.group !== last) { out += `<div class="grp">${esc(f.group)}</div>`; }
      last = f.group || last;
      const sides = sidesOf(f);
      const lbl = `<div class="fl">${esc(f.label)}${f.req ? ' <i title="Required">*</i>' : ''}${f.hint ? `<small>${esc(f.hint)}</small>` : ''}</div><div>${specLine(f)}</div>`;
      out += `<div class="fld" data-fld="${esc(f.id)}">${lbl}`;
      if (hasSides(f)) out += `<div class="sides">${sides.map((s) => `<div class="sdc"><b>${esc(s)}</b>${control(f, (data[f.id] || {})[s], `data-f="${esc(f.id)}" data-s="${esc(s)}"`, setup)}</div>`).join('')}</div>`;
      else out += `<div style="margin-top:8px">${control(f, data[f.id], `data-f="${esc(f.id)}"`, setup)}</div>`;
      out += '</div>';
    });
    return out || '<p class="hint">This section has no fields yet.</p>';
  }
  function drawTable() {
    const head = section.fields.map((f) => `<th>${esc(f.label)}${f.req ? ' *' : ''}${f.type === 'measure' && rangeText(f) ? `<br><small style="font-weight:500">${esc(rangeText(f))}</small>` : ''}</th>`).join('') + (section.addRows ? '<th class="rx"></th>' : '');
    const body = data.map((r, i) => rowHtml(r, i)).join('');
    const sums = section.fields.some((f) => f.sum);
    const foot = sums ? `<tfoot><tr>${section.fields.map((f, k) => `<td data-l="${esc(f.label)}" ${f.sum ? `data-sum="${esc(f.id)}"` : ''}>${f.sum ? '' : (k === 0 ? 'Total' : '')}</td>`).join('')}${section.addRows ? '<td class="rx"></td>' : ''}</tr></tfoot>` : '';
    return `<div class="tw"><table class="tb"><thead><tr>${head}</tr></thead><tbody>${body}</tbody>${foot}</table></div>`
      + (section.addRows ? `<button type="button" class="btn btn-ghost addrow" data-add>+ Add row</button>` : '');
  }
  function rowHtml(r, i) {
    return `<tr data-r="${i}">${section.fields.map((f) => {
      const v = r[f.id];
      if (f.preset) return `<td class="pre" data-l="${esc(f.label)}">${esc(v ?? '')}</td>`;
      return `<td data-l="${esc(f.label)}" data-c="${esc(f.id)}">${control(f, v, `data-f="${esc(f.id)}" data-r="${i}"`, setup, true)}</td>`;
    }).join('')}${section.addRows ? `<td class="rx"><button type="button" class="rbtn" data-del="${i}" aria-label="Remove row">×</button></td>` : ''}</tr>`;
  }
  function paint() {
    // verdict pills, card edges, row cell colours, totals
    if (!table) {
      section.fields.forEach((f) => {
        const el = host.querySelector(`[data-fld="${CSS.escape(f.id)}"]`); if (!el) return;
        const js = sidesOf(f).map((s) => judge(f, hasSides(f) ? (data[f.id] || {})[s] : data[f.id])).filter(Boolean);
        el.classList.toggle('isng', js.includes('ng')); el.classList.toggle('isok', !js.includes('ng') && js.length > 0 && js.length === sidesOf(f).length);
        if (f.type === 'measure') el.querySelectorAll('[data-f]').forEach((inp) => {
          const v = hasSides(f) ? (data[f.id] || {})[inp.dataset.s] : data[f.id]; const j = judge(f, v);
          inp.classList.toggle('ng', j === 'ng'); inp.classList.toggle('ok', j === 'ok');
          const pill = inp.closest('.mrow')?.querySelector('[data-vd]'); if (pill) { pill.className = 'vd ' + j; pill.textContent = j === 'ok' ? 'OK' : j === 'ng' ? 'NOT OK' : '–'; }
        });
      });
    } else {
      host.querySelectorAll('tbody tr').forEach((tr) => {
        const r = data[Number(tr.dataset.r)] || {};
        section.fields.forEach((f) => {
          const td = tr.querySelector(`td[data-c="${CSS.escape(f.id)}"]`); if (!td) return;
          td.classList.toggle('ng', judge(f, r[f.id]) === 'ng');
        });
      });
      host.querySelectorAll('[data-sum]').forEach((td) => {
        const f = byId.get(td.dataset.sum); td.textContent = fmtNum(sumOf(section, data, f));
      });
    }
  }
  const setVal = (el, val) => {
    const f = byId.get(el.dataset.f); if (!f) return;
    if (table) { const r = data[Number(el.dataset.r)]; if (r) r[f.id] = val; }
    else if (hasSides(f)) { data[f.id] = { ...(data[f.id] || {}), [el.dataset.s]: val }; }
    else data[f.id] = val;
  };
  const getVal = (el) => {
    const f = byId.get(el.dataset.f); if (!f) return undefined;
    if (table) return data[Number(el.dataset.r)]?.[f.id];
    return hasSides(f) ? (data[f.id] || {})[el.dataset.s] : data[f.id];
  };
  host.addEventListener('input', (e) => {
    const el = e.target.closest('input[data-f],textarea[data-f]'); if (!el || readOnly) return;
    setVal(el, el.value); changed();
  });
  host.addEventListener('change', (e) => {
    const el = e.target.closest('select[data-f]'); if (!el || readOnly) return;
    setVal(el, el.value); changed();
  });
  host.addEventListener('click', (e) => {
    if (readOnly) return;
    const add = e.target.closest('[data-add]');
    if (add) { const r = {}; (section.rows?.[0] ? Object.keys(section.rows[0]) : []).forEach(() => {}); data.push(r); draw(); onChange && onChange(data); const last = host.querySelector('tbody tr:last-child input,tbody tr:last-child select'); last && last.focus(); return; }
    const del = e.target.closest('[data-del]');
    if (del) { data.splice(Number(del.dataset.del), 1); draw(); onChange && onChange(data); return; }
    const more = e.target.closest('[data-more]');
    if (more) { more.hidden = true; more.parentElement.querySelector('[data-rest]').hidden = false; return; }
    const holder = e.target.closest('[data-f][data-kind],.ob[data-f]'); if (!holder) return;
    const btn = e.target.closest('button[data-v]'); if (!btn) return;
    const f = byId.get(holder.dataset.f); const v = btn.dataset.v;
    if (f.type === 'okng') {
      const cur = getVal(holder); const nv = cur === v ? '' : v; setVal(holder, nv);
      holder.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === nv)));
    } else if (f.type === 'radio') {
      const cur = getVal(holder); const nv = cur === v ? '' : v; setVal(holder, nv);
      holder.querySelectorAll('button[data-v]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === nv)));
    } else {   // multi, defects
      let a = Array.isArray(getVal(holder)) ? getVal(holder).slice() : [];
      if (a.includes(v)) a = a.filter((x) => x !== v);
      else if (f.type === 'defects') a = v === 'OK' ? ['OK'] : a.filter((x) => x !== 'OK').concat(v);
      else a.push(v);
      setVal(holder, a);
      holder.querySelectorAll('button[data-v]').forEach((b) => b.setAttribute('aria-pressed', String(a.includes(b.dataset.v))));
    }
    changed();
  });
  draw();
  return {
    get: () => (table ? data.map((r) => ({ ...r })) : JSON.parse(JSON.stringify(data))),
    verdict: () => sectionVerdict(section, data),
    redraw: draw,
    flagMissing(list) {   // red outline on fields that were skipped
      host.querySelectorAll('.fld.bad').forEach((x) => x.classList.remove('bad'));
      if (table) return;
      section.fields.forEach((f) => { if (f.req && sidesOf(f).some((s) => !isFilled(f, hasSides(f) ? (data[f.id] || {})[s] : data[f.id]))) host.querySelector(`[data-fld="${CSS.escape(f.id)}"]`)?.classList.add('bad'); });
    }
  };
}

/* ---------- read-only view of a filled section ---------- */
export function viewSection(section, data) {
  const out = [];
  const show = (f, v) => {
    if (f.type === 'defects' || f.type === 'multi') return (Array.isArray(v) ? v : []).join(', ');
    if (f.type === 'okng') return v === 'OK' ? 'OK' : v === 'NG' ? 'NOT OK' : '';
    return v ?? '';
  };
  const cls = (f, v) => judge(f, v);
  if (section.kind === 'table') {
    const rows = Array.isArray(data) ? data : [];
    if (!rows.length) return '<p class="hint">No rows.</p>';
    const sums = section.fields.some((f) => f.sum);
    return `<div class="tw"><table class="vt"><thead><tr>${section.fields.map((f) => `<th>${esc(f.label)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${section.fields.map((f) => `<td class="${cls(f, r[f.id])}">${esc(show(f, r[f.id]))}</td>`).join('')}</tr>`).join('')}</tbody>`
      + (sums ? `<tfoot><tr>${section.fields.map((f, k) => `<td><b>${f.sum ? fmtNum(sumOf(section, rows, f)) : (k === 0 ? 'Total' : '')}</b></td>`).join('')}</tr></tfoot>` : '') + '</table></div>';
  }
  let last = null;
  const rows = [];
  section.fields.forEach((f) => {
    const sides = sidesOf(f);
    const txt = sides.map((s) => { const v = hasSides(f) ? (data?.[f.id] || {})[s] : data?.[f.id]; const j = cls(f, v); const t = show(f, v); return t === '' ? '' : `${s ? `<small>${esc(s)}</small> ` : ''}<span class="v ${j}">${esc(t)}</span>`; }).filter(Boolean).join(' &nbsp; ');
    const head = f.group && f.group !== last ? `<dt style="grid-column:1/-1;margin-top:8px;font-weight:700;color:#334155">${esc(f.group)}</dt>` : '';
    last = f.group || last;
    rows.push(head + `<dt>${esc(f.label)}${rangeText(f) ? ` <small>(${esc(rangeText(f))})</small>` : ''}</dt><dd>${txt || '<span style="color:#94a3b8">–</span>'}</dd>`);
  });
  return `<dl class="kv ro">${rows.join('')}</dl>`;
}
export const verdictBadge = (v) => v === 'ng' ? '<span class="badge off">NOT OK</span>' : v === 'ok' ? '<span class="badge admin">OK</span>' : v === 'part' ? '<span class="badge">Partly filled</span>' : '<span class="badge">Not done</span>';
