/* =====================================================================
   js/insp-core.js
   Inspection & DPR: rules that do not touch the screen (tolerance checks, who can see a form,
   who verifies, due times for rounds, analysis). Used by inspection.html and Admin Control.
   ===================================================================== */
import { orgChain, lvOf } from './wip-core.js';

export const MODES = {
  once:  { label: 'One-time sheet', short: 'Once',      hint: 'Filled once, then sent for verification' },
  shift: { label: 'Shift report (DPR)', short: 'DPR',   hint: 'One report per shift. Rows are added through the shift, then it is closed' },
  unit:  { label: 'Per product (serial / temporary no.)', short: 'Per unit', hint: 'Follows one product through the line. Stages are filled when the product reaches them' }
};
export const FIELD_TYPES = [
  ['okng', 'OK / NOT OK'], ['measure', 'Measurement (checked against tolerance)'], ['number', 'Number'], ['text', 'Text'], ['textarea', 'Long text'],
  ['dropdown', 'Drop-down list'], ['radio', 'Choose one'], ['multi', 'Choose many'], ['defects', 'Defect codes (from defect master)'],
  ['worker', 'Welder / operator (from roster)'], ['date', 'Date'], ['time', 'Time']
];
export const SIGN_ROLES = [
  ['self', 'Person filling the sheet'], ['supervisor', "Immediate supervisor"], ['manager', 'Manager (level 2 or above)'],
  ['quality', 'Quality supervisor'], ['dept', 'A named department']
];
export const SHIFTS = ['A', 'B', 'C'];

export const clean = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();
export const nid = (p = 'x') => p + Math.random().toString(36).slice(2, 8);
export const isNum = (v) => v !== '' && v != null && Number.isFinite(Number(v));
export const fmtNum = (n) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 10000) / 10000));
export const dateKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const ago = (ms, now = Date.now()) => {
  if (!ms) return 'never';
  const m = Math.max(0, Math.round((now - ms) / 60000));
  if (m < 1) return 'just now';
  if (m < 60) return m + ' min ago';
  const h = Math.floor(m / 60), r = m % 60;
  if (h < 24) return r ? `${h} h ${r} m ago` : `${h} h ago`;
  return Math.floor(h / 24) + ' d ago';
};

/* ---------- field helpers ---------- */
export const hasSides = (f) => Array.isArray(f.sides) && f.sides.length > 0;
export const sidesOf = (f) => (hasSides(f) ? f.sides : ['']);
export const rangeText = (f) => {
  const lo = isNum(f.min), hi = isNum(f.max);
  if (lo && hi) return `${fmtNum(Number(f.min))} – ${fmtNum(Number(f.max))}`;
  if (lo) return `${fmtNum(Number(f.min))} min`;
  if (hi) return `${fmtNum(Number(f.max))} max`;
  return '';
};
// 'ok' | 'ng' | '' (not answered or not judged)
export function judge(f, v) {
  if (v == null || v === '') return '';
  if (f.type === 'okng') return v === 'OK' ? 'ok' : v === 'NG' ? 'ng' : '';
  if (f.type === 'measure') {
    if (!isNum(v)) return '';
    const n = Number(v);
    if (isNum(f.min) && n < Number(f.min) - 1e-9) return 'ng';
    if (isNum(f.max) && n > Number(f.max) + 1e-9) return 'ng';
    return 'ok';
  }
  if (f.type === 'defects') {
    const a = Array.isArray(v) ? v : [];
    if (!a.length) return '';
    return a.includes('OK') && a.length === 1 ? 'ok' : 'ng';
  }
  return '';
}
const valueAt = (vals, f, side) => (hasSides(f) ? (vals?.[f.id] || {})[side] : vals?.[f.id]);
// All judged cells of one section: [{f, side, row, v, verdict}]
export function cellsOf(section, data) {
  const out = [];
  if (section.kind === 'table') {
    (Array.isArray(data) ? data : []).forEach((row, ri) => section.fields.forEach((f) => out.push({ f, side: '', row: ri, v: row?.[f.id], verdict: judge(f, row?.[f.id]) })));
  } else {
    section.fields.forEach((f) => sidesOf(f).forEach((s) => { const v = valueAt(data, f, s); out.push({ f, side: s, row: -1, v, verdict: judge(f, v) }); }));
  }
  return out;
}
export const isFilled = (f, v) => (f.type === 'multi' || f.type === 'defects' ? Array.isArray(v) && v.length > 0 : v != null && String(v).trim() !== '');
// 'ng' if any cell is out; 'ok' if every required cell is answered; 'part' otherwise; '' if nothing
export function sectionVerdict(section, data) {
  const cells = cellsOf(section, data);
  if (cells.some((c) => c.verdict === 'ng')) return 'ng';
  const req = cells.filter((c) => c.f.req);
  const answered = cells.filter((c) => isFilled(c.f, c.v));
  if (!answered.length) return '';
  if (req.length && req.some((c) => !isFilled(c.f, c.v))) return 'part';
  return 'ok';
}
export function missingIn(section, data) {
  const out = [];
  if (section.kind === 'table') {
    const rows = Array.isArray(data) ? data : [];
    const min = Number(section.minRows) || 0;
    const used = rows.filter((r) => section.fields.some((f) => !f.preset && isFilled(f, r?.[f.id])));
    if (used.length < min) out.push(`${section.title}: add at least ${min} row${min === 1 ? '' : 's'}`);
    rows.forEach((r, i) => {
      const touched = section.fields.some((f) => !f.preset && isFilled(f, r?.[f.id]));
      if (!touched && !section.rowsRequired) return;
      section.fields.forEach((f) => { if (f.req && !f.preset && !isFilled(f, r?.[f.id])) out.push(`${section.title} row ${i + 1}: ${f.label}`); });
    });
  } else {
    section.fields.forEach((f) => { if (f.req) sidesOf(f).forEach((s) => { if (!isFilled(f, valueAt(data, f, s))) out.push(`${f.label}${s ? ' (' + s + ')' : ''}`); }); });
  }
  return out;
}
export const sumOf = (section, rows, f) => (Array.isArray(rows) ? rows : []).reduce((t, r) => t + (isNum(r?.[f.id]) ? Number(r[f.id]) : 0), 0);

// A fresh data object for a section (preset rows, default values)
export function blankSection(section) {
  if (section.kind === 'table') return (section.rows || []).map((r) => ({ ...r }));
  return {};
}
// What was found in one saved section: counts used by the dashboard
export function summariseSection(section, data) {
  const cells = cellsOf(section, data);
  const judged = cells.filter((c) => c.verdict);
  const ngCells = cells.filter((c) => c.verdict === 'ng' && c.f.type !== 'defects');
  const defects = [];
  cells.forEach((c) => { if (c.f.type === 'defects' && Array.isArray(c.v)) c.v.forEach((d) => { if (d !== 'OK') defects.push(d); }); });
  // welder = first worker cell of the same section (or the same row of a table)
  const wf = section.fields.find((f) => f.type === 'worker');
  let welder = '';
  if (wf) welder = clean(section.kind === 'table' ? (data || []).map((r) => r?.[wf.id]).find(Boolean) : data?.[wf.id]);
  const meas = ngCells.map((c) => ({ f: c.f.id, l: c.f.label, s: c.side, v: c.v }));
  const verdict = cells.some((c) => c.verdict === 'ng') ? 'ng' : judged.length ? 'ok' : '';
  return { verdict, checks: judged.length, ngCount: ngCells.length, defects, welder, meas };
}

/* ---------- who may see / fill a form ---------- */
export const userDepts = (p) => [...new Set([...(Array.isArray(p?.departments) ? p.departments : []), p?.scopeDept].filter(Boolean))];
export function canSeeForm(form, p) {
  if (!form || form.active === false) return false;
  if (p?.role === 'admin') return true;
  const ds = userDepts(p), acc = form.access || {};
  const extra = Array.isArray(acc.viewDepts) ? acc.viewDepts : [];
  const seesAll = ds.includes('All') || (acc.qualitySeesAll !== false && ds.includes('Quality'));
  if (!(seesAll || ds.includes(form.dept) || extra.some((d) => ds.includes(d)))) return false;
  // line level users (scope line set, level 0-2) only see their own line's forms
  const lines = Array.isArray(form.lines) ? form.lines : [];
  if (lines.length && p?.scopeLine && lvOf(p.level) <= 2 && !seesAll && !extra.some((d) => ds.includes(d))) return lines.includes(p.scopeLine);
  return true;
}
export const canFillForm = (form, p) => canSeeForm(form, p) && lvOf(p?.level) >= (Number(form.access?.minFillLevel) || 0);
export const groupOf = (f) => clean(f.group) || 'Other';

/* ---------- who verifies ---------- */
// Returns [{ id, label, role, uids: [...] }] for every sign-off except the filler's own.
export function routeVerifiers(users, filler, form) {
  const act = users.filter((u) => u.active !== false);
  const me = act.find((u) => u.uid === filler.uid) || { uid: filler.uid, level: filler.level, scopeDept: filler.scopeDept, scopeLine: filler.scopeLine, reportsTo: filler.reportsTo };
  const chain = orgChain(users, me.uid).filter((u) => u.active !== false);
  const inDept = (u, d) => u.scopeDept === d || (Array.isArray(u.departments) && u.departments.includes(d));
  const out = [];
  (form.signoffs || []).forEach((s) => {
    if (!s.role || s.role === 'self') return;
    let uids = [];
    if (s.role === 'supervisor') {
      const first = chain.find((u) => lvOf(u.level) > lvOf(me.level) && lvOf(u.level) >= 1);
      if (first) uids = [first.uid];
      else {
        const peers = act.filter((u) => u.uid !== me.uid && lvOf(u.level) >= 1 && lvOf(u.level) <= 2 && inDept(u, form.dept) && (!me.scopeLine || !u.scopeLine || u.scopeLine === me.scopeLine));
        const best = Math.min(...peers.map((u) => lvOf(u.level)));
        uids = peers.filter((u) => lvOf(u.level) === best).map((u) => u.uid);
      }
    } else if (s.role === 'manager') {
      const m = chain.find((u) => lvOf(u.level) >= 2);
      if (m) uids = [m.uid];
      else uids = act.filter((u) => u.uid !== me.uid && lvOf(u.level) >= 2 && lvOf(u.level) <= 3 && inDept(u, form.dept)).map((u) => u.uid);
    } else if (s.role === 'quality') {
      uids = act.filter((u) => u.uid !== me.uid && lvOf(u.level) >= 1 && lvOf(u.level) <= 3 && inDept(u, 'Quality')).map((u) => u.uid);
    } else if (s.role === 'dept') {
      uids = act.filter((u) => u.uid !== me.uid && lvOf(u.level) >= 1 && inDept(u, s.dept)).map((u) => u.uid);
    }
    out.push({ id: s.id, label: s.label, role: s.role, required: s.required !== false, uids: [...new Set(uids)], signed: null });
  });
  return out;
}
export const verifierUidsOf = (vs) => [...new Set((vs || []).flatMap((v) => v.uids || []))];
// Waiting for this person: unsigned sign-offs of a sent sheet. Optional ones (e.g. quality sample checks) stay open for 14 days after the sheet is verified.
export const pendingFor = (rec, uid, now = Date.now()) => (rec.verifiers || []).some((v) => !v.signed && (v.uids || []).includes(uid)
  && (rec.status === 'submitted' || (rec.status === 'verified' && v.required === false && now - (rec.verifiedMs || rec.updatedMs || 0) < 14 * 864e5)));
export function afterSign(rec) {
  const vs = rec.verifiers || [];
  return vs.filter((v) => v.required !== false).every((v) => v.signed) && !vs.some((v) => v.signed?.result === 'return') ? 'verified' : 'submitted';
}

/* ---------- rounds (line auditor visits every 1-2 hours) ---------- */
export function dueState(unit, roundMin, now = Date.now()) {
  if (!roundMin) return { k: 'none', text: '' };
  const last = unit.lastAuditMs || unit.createdMs || 0;
  const due = last + roundMin * 60000, left = Math.round((due - now) / 60000);
  if (left <= 0) return { k: 'over', text: `Overdue ${Math.abs(left)} min`, left };
  if (left <= roundMin * 0.25) return { k: 'soon', text: `Due in ${left} min`, left };
  return { k: 'ok', text: `Next in ${left >= 60 ? Math.floor(left / 60) + ' h ' + (left % 60) + ' m' : left + ' min'}`, left };
}
export const unitMatches = (u, q) => {
  q = clean(q).toLowerCase(); if (!q) return true;
  return [u.unitNo, u.tempNo, u.finalNo, u.serialNo, ...(u.aliases || [])].some((x) => clean(x).toLowerCase().includes(q));
};
export const unitTitle = (u) => u.finalNo || u.serialNo || u.tempNo || u.unitNo || u.id;

/* ---------- analysis (what the Excel "Analysis" sheet gave) ---------- */
export function analyse(entries) {
  const units = new Set(), pareto = {}, welders = {}, byDay = {}, dims = {}, byStage = {};
  let checks = 0, ngEntries = 0, defects = 0;
  entries.forEach((e) => {
    units.add(e.unitId || e.recordId || e.id);
    checks += e.checks || 0;
    if (e.verdict === 'ng') ngEntries++;
    const ds = e.defects || [];
    defects += ds.length;
    ds.forEach((d) => { pareto[d] = (pareto[d] || 0) + 1; });
    const day = e.dateKey || dateKey(new Date(e.atMs));
    byDay[day] = byDay[day] || { entries: 0, ng: 0, defects: 0 };
    byDay[day].entries++; if (e.verdict === 'ng') byDay[day].ng++; byDay[day].defects += ds.length;
    if (e.welder) {
      const w = (welders[e.welder] = welders[e.welder] || { name: e.welder, checks: 0, defects: 0, ng: 0, codes: {} });
      w.checks++; w.defects += ds.length; if (e.verdict === 'ng') w.ng++;
      ds.forEach((d) => { w.codes[d] = (w.codes[d] || 0) + 1; });
    }
    const st = (byStage[e.sectionTitle] = byStage[e.sectionTitle] || { name: e.sectionTitle, entries: 0, ng: 0, defects: 0 });
    st.entries++; if (e.verdict === 'ng') st.ng++; st.defects += ds.length;
    (e.meas || []).forEach((m) => { const k = e.formTitle + '|' + m.l; const d = (dims[k] = dims[k] || { form: e.formTitle, label: m.l, ng: 0 }); d.ng++; });
  });
  const top = (o) => Object.entries(o.codes).sort((a, b) => b[1] - a[1])[0]?.[0] || '';
  return {
    entries: entries.length, units: units.size, checks, ngEntries, defects,
    ngRate: entries.length ? ngEntries / entries.length : 0, dpu: units.size ? defects / units.size : 0,
    pareto: Object.entries(pareto).sort((a, b) => b[1] - a[1]),
    welders: Object.values(welders).map((w) => ({ ...w, dpu: w.checks ? w.defects / w.checks : 0, top: top(w) })).sort((a, b) => b.dpu - a.dpu || b.defects - a.defects),
    days: Object.entries(byDay).sort((a, b) => a[0].localeCompare(b[0])),
    stages: Object.values(byStage).sort((a, b) => b.defects + b.ng - (a.defects + a.ng)),
    dims: Object.values(dims).sort((a, b) => b.ng - a.ng)
  };
}
export const csvCell = (v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
export const toCsv = (rows) => '﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
