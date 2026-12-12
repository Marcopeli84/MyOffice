// Lettura e scrittura dei file <-> struttura del foglio di Univer
import ExcelJS from 'exceljs';
import * as XLSX from 'xlsx';
import { unzipSync, strFromU8 } from 'fflate';
import { parseNumber, showNumber } from './italian.js';

const BORDERS = { thin:1, hair:2, dotted:3, dashed:4, dashDot:5, dashDotDot:6, double:7, medium:8, mediumDashed:9, mediumDashDot:10, mediumDashDotDot:11, slantDashDot:12, thick:13 };
const BORDER_NAMES = Object.fromEntries(Object.entries(BORDERS).map(([k, v]) => [v, k]));
const THEME = ['FFFFFF','000000','E7E6E6','44546A','4472C4','ED7D31','A5A5A5','FFC000','5B9BD5','70AD47'];
const rgb = c => {
  if (!c) return null;
  let h = c.argb ? c.argb.slice(-6) : c.theme != null ? THEME[c.theme] : null;
  if (!h) return null;
  if (c.tint) h = [0, 2, 4].map(i => { let n = parseInt(h.substr(i, 2), 16); n = c.tint > 0 ? n + (255 - n) * c.tint : n * (1 + c.tint); return Math.round(n).toString(16).padStart(2, '0'); }).join('');
  return '#' + h.toUpperCase();
};
const argb = s => { const m = String(s || '').match(/^rgb\((\d+),\s*(\d+),\s*(\d+)/); const h = m ? m.slice(1).map(n => (+n).toString(16).padStart(2, '0')).join('') : String(s || '').replace('#', ''); return h.length === 6 ? { argb: 'FF' + h.toUpperCase() } : undefined; };
const serial = d => d.getTime() / 86400000 + 25569;
const colNum = s => [...s].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
const a1 = ref => { const [a, b] = ref.split(':').map(x => x.match(/([A-Z]+)(\d+)/)); return { startColumn: colNum(a[1]), startRow: +a[2] - 1, endColumn: colNum((b || a)[1]), endRow: +(b || a)[2] - 1 }; };

function toStyle(c) {
  const s = {}, f = c.font, a = c.alignment, fill = c.fill, b = c.border;
  if (f) { if (f.name) s.ff = f.name; if (f.size) s.fs = f.size; if (f.bold) s.bl = 1; if (f.italic) s.it = 1; if (f.underline) s.ul = { s: 1 }; if (f.strike) s.st = { s: 1 }; const cl = rgb(f.color); if (cl) s.cl = { rgb: cl }; }
  if (fill?.type === 'pattern' && fill.pattern !== 'none') { const bg = rgb(fill.fgColor); if (bg) s.bg = { rgb: bg }; }
  if (a) { const h = { left: 1, center: 2, right: 3, justify: 4, centerContinuous: 2 }[a.horizontal]; if (h) s.ht = h; const v = { top: 1, middle: 2, bottom: 3 }[a.vertical]; if (v) s.vt = v; if (a.wrapText) s.tb = 3; if (typeof a.textRotation === 'number' && a.textRotation) s.tr = { a: -a.textRotation }; }
  if (b) { const bd = {}; for (const [k, n] of [['top','t'],['bottom','b'],['left','l'],['right','r']]) if (b[k]?.style) bd[n] = { s: BORDERS[b[k].style] || 1, cl: { rgb: rgb(b[k].color) || '#000000' } }; if (Object.keys(bd).length) s.bd = bd; }
  if (c.numFmt && c.numFmt !== 'General') s.n = { pattern: c.numFmt };
  return Object.keys(s).length ? s : null;
}
const emptySheet = (id, name) => ({ id, name, cellData: {}, rowData: {}, columnData: {}, mergeData: [], rowCount: 1000, columnCount: 26, showGridlines: 1 });
const workbook = sheets => ({ id: 'wb-' + Date.now(), name: 'MyOffice', locale: 'itIT', styles: {}, sheetOrder: sheets.map(s => s.id), sheets: Object.fromEntries(sheets.map(s => [s.id, s])) });
const grow = (sh, r, c) => { if (r + 100 > sh.rowCount) sh.rowCount = r + 100; if (c + 5 > sh.columnCount) sh.columnCount = c + 5; };

function findLosses(buf) {
  const z = unzipSync(buf), names = Object.keys(z), losses = [];
  const has = re => names.some(n => re.test(n));
  const sheetXml = names.filter(n => /^xl\/worksheets\/[^/]+\.xml$/.test(n)).map(n => strFromU8(z[n])).join('');
  if (has(/^xl\/charts?\//) || has(/^xl\/chartsheets\//)) losses.push('grafici');
  if (has(/^xl\/media\//) || has(/^xl\/drawings\/drawing/)) losses.push('immagini e disegni');
  if (has(/^xl\/pivot/)) losses.push('tabelle pivot');
  if (has(/vbaProject/)) losses.push('macro');
  if (has(/^xl\/comments|^xl\/threadedComments/)) losses.push('commenti');
  if (has(/^xl\/tables\//)) losses.push('formato "tabella" di Excel');
  if (has(/^xl\/externalLinks\//)) losses.push('collegamenti ad altri file');
  if (sheetXml.includes('<dataValidation')) losses.push('elenchi a discesa e controlli sui dati');
  if (sheetXml.includes('<conditionalFormatting')) losses.push('formattazione condizionale');
  if (sheetXml.includes('<hyperlink')) losses.push('collegamenti web');
  if (sheetXml.includes('<autoFilter')) losses.push('filtri');
  return losses;
}

async function readXlsx(buf) {
  const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buf);
  const losses = findLosses(buf);
  const sheets = wb.worksheets.map((ws, i) => {
    const sh = emptySheet('s' + i, ws.name);
    ws.eachRow({ includeEmpty: true }, (row, rn) => {
      const r = rn - 1;
      if (row.height) sh.rowData[r] = { h: Math.round(row.height * 96 / 72), ia: 0 };
      if (row.hidden) sh.rowData[r] = { ...sh.rowData[r], hd: 1 };
      row.eachCell({ includeEmpty: true }, (cell, cn) => {
        const c = cn - 1, out = {}, style = toStyle(cell);
        if (style) out.s = style;
        let v = cell.value;
        if (cell.isMerged && cell.master !== cell) v = null;
        if (v && typeof v === 'object' && (v.formula || v.sharedFormula)) { out.f = '=' + cell.formula; v = v.result; if (cell.value.shareType === 'array') losses.includes('formule di matrice') || losses.push('formule di matrice'); }
        if (v instanceof Date) { out.v = serial(v); out.t = 2; if (!style?.n) out.s = { ...style, n: { pattern: 'dd/mm/yyyy' } }; }
        else if (typeof v === 'number') { out.v = v; out.t = 2; }
        else if (typeof v === 'boolean') { out.v = v ? 1 : 0; out.t = 3; }
        else if (typeof v === 'string') { out.v = v; out.t = 1; }
        else if (v?.richText) { out.v = v.richText.map(x => x.text).join(''); out.t = 1; }
        else if (v?.hyperlink) { out.v = String(v.text?.richText ? v.text.richText.map(x => x.text).join('') : v.text); out.t = 1; }
        else if (v?.error) { out.v = v.error; out.t = 1; }
        if (Object.keys(out).length) { (sh.cellData[r] ||= {})[c] = out; grow(sh, r, c); }
      });
    });
    (ws.columns || []).forEach((col, c) => { if (col.width) sh.columnData[c] = { w: Math.round(col.width * 7 + 5) }; if (col.hidden) sh.columnData[c] = { ...sh.columnData[c], hd: 1 }; });
    sh.mergeData = (ws.model.merges || []).map(a1);
    const view = ws.views?.[0];
    if (view?.state === 'frozen') sh.freeze = { xSplit: view.xSplit || 0, ySplit: view.ySplit || 0, startColumn: view.xSplit || 0, startRow: view.ySplit || 0 };
    if (view?.showGridLines === false) sh.showGridlines = 0;
    if (ws.state && ws.state !== 'visible') sh.hidden = 1;
    return sh;
  });
  const names = (wb.definedNames.model || []).filter(n => !n.name.startsWith('_xlnm') && n.ranges?.length === 1).map(n => ({ name: n.name, ref: n.ranges[0] }));
  return { data: workbook(sheets), names, losses, setup: Object.fromEntries(wb.worksheets.map(w => [w.name, { pageSetup: w.pageSetup, headerFooter: w.headerFooter }])) };
}

function readLegacy(buf) { // .xls e .ods
  const wb = XLSX.read(buf, { type: 'array', cellFormula: true, cellNF: true, cellStyles: true });
  const sheets = wb.SheetNames.map((name, i) => {
    const ws = wb.Sheets[name], sh = emptySheet('s' + i, name);
    for (const ref of Object.keys(ws)) {
      if (ref[0] === '!') continue;
      const x = ws[ref], { r, c } = XLSX.utils.decode_cell(ref), out = {};
      if (x.f) out.f = '=' + x.f.replace(/^=/, '');
      if (x.t === 'n') { out.v = x.v; out.t = 2; } else if (x.t === 'b') { out.v = x.v ? 1 : 0; out.t = 3; } else if (x.t === 's') { out.v = x.v; out.t = 1; }
      if (x.z && x.z !== 'General') out.s = { n: { pattern: x.z } };
      (sh.cellData[r] ||= {})[c] = out; grow(sh, r, c);
    }
    (ws['!cols'] || []).forEach((col, c) => { if (col?.wpx) sh.columnData[c] = { w: Math.round(col.wpx) }; });
    sh.mergeData = (ws['!merges'] || []).map(m => ({ startRow: m.s.r, startColumn: m.s.c, endRow: m.e.r, endColumn: m.e.c }));
    return sh;
  });
  return { data: workbook(sheets), names: [], losses: ['colori, bordi e caratteri del file originale'], setup: {} };
}

const decodeText = buf => { try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { return new TextDecoder('windows-1252').decode(buf); } };
function readCsv(buf, name) {
  const text = decodeText(buf).replace(/^﻿/, '');
  const first = text.split(/\r?\n/)[0] || '';
  const sep = [';', '\t', ','].find(s => first.includes(s)) || ';';
  const rows = [[]]; let cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"' && !cur) q = true;
    else if (c === sep) { rows.at(-1).push(cur); cur = ''; }
    else if (c === '\n') { rows.at(-1).push(cur.replace(/\r$/, '')); cur = ''; rows.push([]); }
    else cur += c;
  }
  if (cur) rows.at(-1).push(cur);
  const sh = emptySheet('s0', name.slice(0, 31) || 'Foglio1');
  rows.forEach((row, r) => row.forEach((val, c) => {
    if (val === '') return;
    const n = parseNumber(val);
    const out = n ? { v: n.v, t: 2, ...(n.pattern && { s: { n: { pattern: n.pattern } } }) } : /^-?(0|[1-9]\d{0,14})(\.\d+)?$/.test(val) && !(sep === ';' && val.includes('.')) ? { v: Number(val), t: 2 } : { v: val, t: 1 };
    (sh.cellData[r] ||= {})[c] = out; grow(sh, r, c);
  }));
  return { data: workbook([sh]), names: [], losses: [], setup: {} };
}

export async function readFile(bytes, fileName) {
  const ext = fileName.split('.').pop().toLowerCase(), base = fileName.replace(/\.[^.]+$/, '');
  if (ext === 'csv') return readCsv(bytes, base);
  if (ext === 'xls' || ext === 'ods') return readLegacy(bytes);
  return readXlsx(bytes);
}

// snap: workbook.save(); formulas(sheetId, rows, cols) restituisce le formule (anche quelle condivise)
export const usedRange = sh => { let rows = 0, cols = 0; for (const [r, line] of Object.entries(sh.cellData || {})) for (const [c, x] of Object.entries(line)) if (x && (x.v != null && x.v !== '' || x.f || x.si || x.p)) { rows = Math.max(rows, +r + 1); cols = Math.max(cols, +c + 1); } return { rows, cols }; };
export const styleOf = (snap, cell) => (typeof cell?.s === 'string' ? snap.styles[cell.s] : cell?.s) || null;
const textOf = x => x.p?.body?.dataStream?.replace(/\r\n$/, '').replace(/\r/g, '\n') ?? x.v;

export async function writeXlsx(snap, formulas, names, setup) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'MyOffice'; wb.calcProperties.fullCalcOnLoad = true;
  for (const id of snap.sheetOrder) {
    const sh = snap.sheets[id];
    const view = sh.freeze?.xSplit > 0 || sh.freeze?.ySplit > 0 ? { state: 'frozen', xSplit: sh.freeze.xSplit, ySplit: sh.freeze.ySplit } : { state: 'normal' };
    const ws = wb.addWorksheet(sh.name, { views: [{ ...view, showGridLines: sh.showGridlines !== 0 && sh.showGridlines !== false }] });
    if (sh.hidden) ws.state = 'hidden';
    const keep = setup[sh.name]; if (keep?.pageSetup) Object.assign(ws.pageSetup, keep.pageSetup); if (keep?.headerFooter) ws.headerFooter = keep.headerFooter;
    for (const [c, col] of Object.entries(sh.columnData || {})) { const x = ws.getColumn(+c + 1); if (col.w) x.width = Math.max(0, (col.w - 5) / 7); if (col.hd) x.hidden = true; }
    for (const [r, row] of Object.entries(sh.rowData || {})) { const x = ws.getRow(+r + 1); const h = row.ia === 0 || !row.ah ? row.h : row.ah; if (h) x.height = h * 72 / 96; if (row.hd) x.hidden = true; }
    const { rows, cols } = usedRange(sh);
    const fx = rows ? formulas(id, rows, cols) : [];
    for (const [r, line] of Object.entries(sh.cellData || {})) for (const [c, x] of Object.entries(line)) {
      if (!x) continue;
      const cell = ws.getCell(+r + 1, +c + 1), s = styleOf(snap, x), f = fx[+r]?.[+c] || x.f;
      let v = textOf(x);
      if (x.t === 3) v = !!Number(v);
      if (f) cell.value = { formula: f.replace(/^=/, ''), result: typeof v === 'string' && v.startsWith('#') ? { error: v } : v ?? undefined };
      else if (v != null && v !== '') cell.value = x.t === 2 ? Number(v) : v;
      if (s) {
        const font = {};
        if (s.ff) font.name = s.ff; if (s.fs) font.size = s.fs; if (s.bl) font.bold = true; if (s.it) font.italic = true; if (s.ul?.s) font.underline = true; if (s.st?.s) font.strike = true; if (s.cl?.rgb) font.color = argb(s.cl.rgb);
        if (Object.keys(font).length) cell.font = { name: 'Arial', size: 11, ...font };
        if (s.bg?.rgb) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: argb(s.bg.rgb) };
        const al = {};
        if (s.ht) al.horizontal = { 1: 'left', 2: 'center', 3: 'right', 4: 'justify', 5: 'justify', 6: 'distributed' }[s.ht];
        if (s.vt) al.vertical = { 1: 'top', 2: 'middle', 3: 'bottom' }[s.vt];
        if (s.tb === 3) al.wrapText = true; if (s.tr?.a) al.textRotation = -s.tr.a;
        if (Object.keys(al).length) cell.alignment = al;
        if (s.bd) { const b = {}; for (const [k, n] of [['top','t'],['bottom','b'],['left','l'],['right','r']]) if (s.bd[n]?.s) b[k] = { style: BORDER_NAMES[s.bd[n].s] || 'thin', color: argb(s.bd[n].cl?.rgb) }; cell.border = b; }
        if (s.n?.pattern && s.n.pattern !== 'General') cell.numFmt = s.n.pattern;
      }
    }
    for (const m of sh.mergeData || []) ws.mergeCells(m.startRow + 1, m.startColumn + 1, m.endRow + 1, m.endColumn + 1);
  }
  for (const n of names) try { wb.definedNames.add(n.ref, n.name); } catch {}
  return new Uint8Array(await wb.xlsx.writeBuffer());
}

export function writeCsv(sh, formulasResult) {
  const { rows, cols } = usedRange(sh), lines = [];
  for (let r = 0; r < rows; r++) {
    const line = [];
    for (let c = 0; c < cols; c++) {
      const x = sh.cellData[r]?.[c];
      let v = x ? textOf(x) : '';
      v = v == null ? '' : x.t === 2 ? showNumber(Number(v)) : String(v);
      line.push(/[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v);
    }
    lines.push(line.join(';'));
  }
  return new TextEncoder().encode('﻿' + lines.join('\r\n') + '\r\n');
}
