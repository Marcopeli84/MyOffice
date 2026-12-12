import { usedRange, styleOf } from './io.js';
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const WIDTHS = { 1: '1px solid', 2: '1px solid', 3: '1px dotted', 4: '1px dashed', 7: '3px double', 8: '2px solid', 9: '2px dashed', 13: '3px solid' };

function table(snap, sh, area, display, grid) {
  const covered = new Set(), span = {};
  for (const m of sh.mergeData || []) {
    span[m.startRow + ':' + m.startColumn] = [m.endRow - m.startRow + 1, m.endColumn - m.startColumn + 1];
    for (let r = m.startRow; r <= m.endRow; r++) for (let c = m.startColumn; c <= m.endColumn; c++) if (r !== m.startRow || c !== m.startColumn) covered.add(r + ':' + c);
  }
  let width = 0, cg = '', body = '';
  const cols = [];
  for (let c = area.c0; c <= area.c1; c++) { if (sh.columnData?.[c]?.hd) continue; const w = sh.columnData?.[c]?.w || sh.defaultColumnWidth || 88; cols.push(c); width += w; cg += `<col style="width:${w}px">`; }
  for (let r = area.r0; r <= area.r1; r++) {
    const row = sh.rowData?.[r]; if (row?.hd) continue;
    let tr = `<tr style="height:${(row?.ia === 0 || !row?.ah ? row?.h : row?.ah) || sh.defaultRowHeight || 24}px">`;
    for (const c of cols) {
      if (covered.has(r + ':' + c)) continue;
      const x = sh.cellData?.[r]?.[c], s = styleOf(snap, x) || {}, sp = span[r + ':' + c];
      let css = `font:${s.it ? 'italic ' : ''}${s.bl ? 'bold ' : ''}${s.fs || 11}pt ${JSON.stringify(s.ff || 'Arial').replace(/"/g, "'")},Arial,sans-serif;`;
      if (s.cl?.rgb) css += `color:${s.cl.rgb};`;
      if (s.bg?.rgb) css += `background:${s.bg.rgb};`;
      const deco = [s.ul?.s && 'underline', s.st?.s && 'line-through'].filter(Boolean).join(' '); if (deco) css += `text-decoration:${deco};`;
      css += `text-align:${{ 1: 'left', 2: 'center', 3: 'right', 4: 'justify' }[s.ht] || (x?.t === 2 ? 'right' : x?.t === 3 ? 'center' : 'left')};vertical-align:${{ 1: 'top', 2: 'middle' }[s.vt] || 'bottom'};`;
      css += s.tb === 3 ? 'white-space:pre-wrap;overflow-wrap:anywhere;' : 'white-space:pre;';
      for (const [k, n] of [['top','t'],['bottom','b'],['left','l'],['right','r']]) if (s.bd?.[n]?.s) css += `border-${k}:${WIDTHS[s.bd[n].s] || '1px solid'} ${s.bd[n].cl?.rgb || '#000'};`;
      tr += `<td${sp ? ` rowspan="${sp[0]}" colspan="${sp[1]}"` : ''} style="${css}">${esc(display(r, c))}</td>`;
    }
    body += tr + '</tr>';
  }
  return { width, html: `<table class="${grid ? 'grid' : ''}" style="width:${width}px"><colgroup>${cg}</colgroup>${body}</table>` };
}

// Finestra di anteprima: ctx = { snap, activeId, selection, display(sheetId,r,c), name }
export function openPrint(ctx) {
  if (document.getElementById('print-dialog')) return;
  const dlg = document.createElement('div'); dlg.id = 'print-dialog';
  dlg.innerHTML = `<div class="opts">
    <h2>Stampa</h2>
    <label>Cosa stampare<select id="p-what"><option value="sheet">Foglio attivo</option><option value="sel">Celle selezionate</option><option value="all">Tutti i fogli</option></select></label>
    <label>Orientamento<select id="p-or"><option value="portrait">Verticale</option><option value="landscape">Orizzontale</option></select></label>
    <label>Scala<select id="p-scale"><option value="fit">Adatta alla larghezza</option><option value="100">100%</option><option value="90">90%</option><option value="75">75%</option><option value="50">50%</option></select></label>
    <label>Margini<select id="p-mar"><option value="10">Normali (1 cm)</option><option value="20">Ampi (2 cm)</option><option value="5">Stretti (0,5 cm)</option></select></label>
    <label class="chk"><input type="checkbox" id="p-grid" checked> Stampa la griglia</label>
    <label class="chk"><input type="checkbox" id="p-rep"> Ripeti la prima riga su ogni pagina</label>
    <div class="btns"><button id="p-go" class="main">Stampa</button><button id="p-pdf">Crea PDF</button><button id="p-x">Chiudi</button></div>
  </div><div class="prev"></div>`;
  const root = document.createElement('div'); root.id = 'print-root';
  const style = document.createElement('style');
  document.body.append(dlg, root); document.head.append(style);
  const $ = id => dlg.querySelector('#' + id);
  const render = () => {
    const what = $('p-what').value, land = $('p-or').value === 'landscape', mar = +$('p-mar').value;
    const page = land ? { w: 297, h: 210 } : { w: 210, h: 297 };
    const usable = (page.w - 2 * mar) * 96 / 25.4;
    const ids = what === 'all' ? ctx.snap.sheetOrder.filter(i => !ctx.snap.sheets[i].hidden) : [ctx.activeId];
    let html = '';
    for (const id of ids) {
      const sh = ctx.snap.sheets[id];
      let area;
      if (what === 'sel' && ctx.selection) area = ctx.selection;
      else { const u = usedRange(sh); if (!u.rows) continue; area = { r0: 0, c0: 0, r1: u.rows - 1, c1: u.cols - 1 }; }
      const t = table(ctx.snap, sh, area, (r, c) => ctx.display(id, r, c), $('p-grid').checked);
      const zoom = $('p-scale').value === 'fit' ? Math.min(1, usable / (t.width + 2)) : +$('p-scale').value / 100;
      let h = t.html;
      if ($('p-rep').checked) h = h.replace(/(<\/colgroup>)(<tr[\s\S]*?<\/tr>)/, '$1<thead>$2</thead>');
      html += `<section style="zoom:${zoom}">${h}</section>`;
    }
    html ||= '<p>Il foglio è vuoto.</p>';
    root.innerHTML = html;
    style.textContent = `@page{size:A4 ${land ? 'landscape' : 'portrait'};margin:${mar}mm}`;
    const prev = dlg.querySelector('.prev');
    prev.innerHTML = `<div class="paper" style="width:${page.w}mm;min-height:${page.h}mm;padding:${mar}mm">${html}</div>`;
  };
  const close = () => { dlg.remove(); root.remove(); style.remove(); };
  dlg.addEventListener('change', render);
  $('p-x').onclick = close;
  $('p-pdf').onclick = async () => { await window.mo.pdf({ suggested: ctx.name }); };
  $('p-go').onclick = async () => { const err = await window.mo.print({}); if (err) window.mo.error('Stampa non riuscita: ' + err); };
  dlg.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  render(); $('p-go').focus();
}
