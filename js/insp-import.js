// Import tab of the Inspection sheet builder.
// Two ways in: (1) an Excel file with yellow entry cells (same reader as the Audit import), (2) a table pasted from Excel.
import { esc, icon } from './wip-core.js';
import { clean, nid } from './insp-core.js';

const TYPES = [['fixed', 'Fixed text (printed on the sheet)'], ['okng', 'OK / NOT OK'], ['measure', 'Measurement'], ['number', 'Number'], ['text', 'Text'], ['textarea', 'Long text'], ['date', 'Date'], ['time', 'Time']];
const OKSET = new Set(['ok', 'not ok', 'nok', 'ng', 'na', 'n/a', 'yes', 'no']);
const OKNG_HEAD = /ok\s*\/?\s*(not\s*ok|nok|ng)|\bok\b|\bng\b|condition|status|result/i;

// ---- pasted text -> grid
export function parsePasted(txt) {
  const rows = String(txt || '').replace(/\r/g, '').split('\n').map((l) => l.split('\t').map((c) => clean(c.replace(/^"|"$/g, '')))).filter((r) => r.some(Boolean));
  if (rows.length < 2) return null;
  const w = Math.max(...rows.map((r) => r.length));
  const head = rows[0].concat(Array(w - rows[0].length).fill('')), body = rows.slice(1).map((r) => r.concat(Array(w - r.length).fill('')));
  const cols = head.map((label, i) => {
    const vals = body.map((r) => r[i]), filled = vals.filter(Boolean);
    let type = 'text';
    if (filled.length >= Math.max(1, Math.ceil(vals.length / 2))) type = 'fixed';
    else if (/date/i.test(label)) type = 'date';
    else if (/^time$|time of|\bat\b$/i.test(label)) type = 'time';
    else if (OKNG_HEAD.test(label) && !/remark|observation/i.test(label)) type = 'okng';
    else if (/remark|observation|comment|action/i.test(label)) type = 'text';
    else if (/qty|quantity|no\.? of|nos|count|temp|current|voltage|speed|thickness|dia|length|width|height|mm|kg|min\b/i.test(label)) type = 'number';
    if (type !== 'fixed' && filled.length && filled.every((v) => OKSET.has(v.toLowerCase()))) type = 'okng';
    return { label: label || `Column ${i + 1}`, type };
  });
  return { cols, body };
}

// ---- parsed yellow-cell worksheet (audit-import shape) -> same shape as pasted
function fromWorksheet(p) {
  const kind = (c) => (c.kind === 'fixed' ? 'fixed' : c.type === 'okng' ? 'okng' : c.type === 'date' ? 'date' : c.type === 'choice' ? 'number' : 'text');
  const real = (p.rows || []).filter((r) => !r.g);
  const hasGroup = (p.rows || []).some((r) => r.g);
  const cols = (p.columns || []).map((c) => ({ id: c.id, label: c.label, type: kind(c) }));
  if (hasGroup) cols.unshift({ id: '__g', label: 'Group', type: 'fixed' });
  let g = '';
  const body = [];
  (p.rows || []).forEach((r) => {
    if (r.g) { g = r.label; return; }
    body.push(cols.map((c) => (c.id === '__g' ? g : (r.f || {})[c.id] || '')));
  });
  return { cols, body, free: p.rowMode === 'free', startRows: p.startRows, header: p.headerFields || [], title: p.title, formNo: p.formNo, count: real.length };
}

// ---- grid -> inspection sections
export function toSections({ cols, body, free, startRows, header = [], title }, secTitle) {
  const out = [];
  if (header.length) out.push({ id: nid('s'), title: 'Details', kind: 'fields', fields: header.map((h) => ({ id: nid('f'), label: h.label, type: h.type === 'date' ? 'date' : 'text' })) });
  const fields = cols.map((c) => {
    const f = { id: nid('f'), label: c.label, type: c.type === 'fixed' ? 'text' : c.type };
    if (c.type === 'fixed') f.preset = true;
    return f;
  });
  const sec = { id: nid('s'), title: secTitle || title || 'Check points', kind: 'table', fields };
  if (free || !fields.some((f) => f.preset)) { sec.addRows = true; sec.minRows = Math.max(1, Math.min(startRows || body.length || 3, 10)); }
  else sec.rows = body.filter((r) => r.some(Boolean)).map((r) => { const o = {}; cols.forEach((c, i) => { if (c.type === 'fixed' && r[i]) o[fields[i].id] = r[i]; }); return o; });
  out.push(sec);
  return out;
}

export function renderImport(h, { F, onAdded }) {
  let src = null, mode = 'paste';
  h.innerHTML = `<div class="box"><h3>Import a check sheet</h3>
    <p class="hint">Bring a sheet from Excel instead of typing every field. The imported part is added as a new section of this sheet, and you can change anything afterwards in <b>Sections &amp; fields</b>.</p>
    <div class="scl" id="imMode"><button type="button" data-k="paste" aria-pressed="true">Paste from Excel</button><button type="button" data-k="file" aria-pressed="false">Excel file (yellow cells)</button></div>
    <div id="imBody" style="margin-top:12px"></div><div id="imPrev" style="margin-top:12px"></div></div>`;
  const body = h.querySelector('#imBody'), prev = h.querySelector('#imPrev');
  const setMode = (k) => { mode = k; src = null; prev.innerHTML = ''; h.querySelectorAll('#imMode button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === k)); k === 'paste' ? drawPaste() : drawFile(); };
  h.querySelectorAll('#imMode button').forEach((b) => { b.onclick = () => setMode(b.dataset.k); });

  function drawPaste() {
    body.innerHTML = `<p class="hint">In Excel, select the table <b>with its heading row</b> (first row = column headings), copy it, and paste here. Columns that already have text in the rows become fixed printed text; empty columns become boxes the operator fills.</p>
      <textarea class="big" id="imTx" placeholder="Sr no&#9;Check point&#9;Specification&#9;OK / NOT OK&#9;Remark" style="width:100%"></textarea>
      <div style="margin-top:8px"><button type="button" class="btn btn-ghost" id="imRead">Read the table</button></div>`;
    body.querySelector('#imRead').onclick = () => {
      const g = parsePasted(body.querySelector('#imTx').value);
      if (!g) { prev.innerHTML = '<p style="color:#b91c1c">Paste at least a heading row and one row of data.</p>'; return; }
      src = { ...g, title: '', header: [] }; drawPrev();
    };
  }
  function drawFile() {
    body.innerHTML = `<p class="hint">Choose your Excel file. Each worksheet with yellow cells becomes one table section: yellow cells are filled in by the operator, other cells stay as printed text.</p><input type="file" id="imF" accept=".xlsx"><div id="imE" style="color:#b91c1c;margin-top:8px"></div>`;
    body.querySelector('#imF').onchange = async (e) => {
      const file = e.target.files[0]; if (!file) return;
      const er = body.querySelector('#imE'); er.textContent = ''; prev.innerHTML = '<p class="hint">Reading the file…</p>';
      try {
        const { parseChecksheetWorkbook } = await import('./audit-import.js');
        const list = (await parseChecksheetWorkbook(await file.arrayBuffer())).filter((p) => !p.error);
        if (!list.length) { prev.innerHTML = ''; er.textContent = 'No check sheet found. A worksheet needs yellow cells under a heading row. Use “Paste from Excel” instead.'; return; }
        src = { sheets: list.map((p) => ({ ...fromWorksheet(p), pick: true })) }; drawPrev();
      } catch (ex) { prev.innerHTML = ''; er.textContent = ex.message || 'Could not read the file.'; }
    };
  }

  function table(g, key) {
    return `<div class="tw" style="overflow:auto"><table class="tbl"><thead><tr>${g.cols.map((c, i) => `<th><input data-l="${key}.${i}" value="${esc(c.label)}" aria-label="Column heading" style="min-width:110px"><br>
      <select data-t="${key}.${i}" aria-label="Column type">${TYPES.map(([k, l]) => `<option value="${k}" ${c.type === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></th>`).join('')}</tr></thead>
      <tbody>${g.body.slice(0, 6).map((r) => `<tr>${g.cols.map((c, i) => `<td>${c.type === 'fixed' ? esc(r[i] || '') : '<span style="color:#94a3b8">fill-in</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
      ${g.body.length > 6 ? `<p class="hint">…and ${g.body.length - 6} more rows.</p>` : ''}`;
  }
  function drawPrev() {
    const groups = src.sheets || [src];
    prev.innerHTML = `${groups.map((g, k) => `<div class="box" style="margin:0 0 10px">
        ${src.sheets ? `<label class="chk"><input type="checkbox" data-pick="${k}" ${g.pick ? 'checked' : ''}> <b>${esc(g.title || 'Worksheet ' + (k + 1))}</b> (${g.body.length} rows)</label>` : ''}
        <label class="l" style="display:block;margin:8px 0 2px">Section name</label><input data-sn="${k}" value="${esc(g.secTitle ?? g.title ?? '')}" placeholder="For example: Check points" style="max-width:360px">
        <div style="margin-top:8px">${table(g, k)}</div></div>`).join('')}
      <div class="chk" style="margin:8px 0"><label class="chk"><input type="checkbox" id="imRep" ${F.sections.length === 1 && !F.sections[0].fields.length ? 'checked' : ''}> Replace the empty first section</label></div>
      <button type="button" class="btn btn-primary" id="imAdd">${icon('plus')}<span>Add to this sheet</span></button><span id="imMsg" style="margin-left:10px"></span>`;
    prev.querySelectorAll('[data-l]').forEach((el) => { el.oninput = () => { const [k, i] = el.dataset.l.split('.'); groups[k].cols[i].label = el.value; }; });
    prev.querySelectorAll('[data-t]').forEach((el) => { el.onchange = () => { const [k, i] = el.dataset.t.split('.'); groups[k].cols[i].type = el.value; drawPrev(); }; });
    prev.querySelectorAll('[data-sn]').forEach((el) => { el.oninput = () => { groups[el.dataset.sn].secTitle = el.value; }; });
    prev.querySelectorAll('[data-pick]').forEach((el) => { el.onchange = () => { groups[el.dataset.pick].pick = el.checked; }; });
    prev.querySelector('#imAdd').onclick = () => {
      const chosen = groups.filter((g) => g.pick !== false), msg = prev.querySelector('#imMsg');
      if (!chosen.length) { msg.textContent = 'Select a worksheet.'; return; }
      if (prev.querySelector('#imRep').checked) F.sections = F.sections.filter((s) => s.fields.length);
      let n = 0;
      chosen.forEach((g) => { toSections(g, clean(g.secTitle ?? g.title)).forEach((s) => { F.sections.push(s); n++; }); });
      if (!clean(F.title) && chosen[0].title) F.title = chosen[0].title;
      if (!clean(F.docNo) && chosen[0].formNo) F.docNo = chosen[0].formNo;
      onAdded(n);
    };
  }
  drawPaste();
}
