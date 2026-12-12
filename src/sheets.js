import { createUniver, LocaleType, mergeLocales } from '@univerjs/presets';
import { UniverSheetsCorePreset } from '@univerjs/preset-sheets-core';
import { UniverSheetsSortPreset } from '@univerjs/preset-sheets-sort';
import { UniverSheetsFindReplacePreset } from '@univerjs/preset-sheets-find-replace';
import { SheetInterceptorService, INTERCEPTOR_POINT } from '@univerjs/sheets';
import { InterceptorEffectEnum } from '@univerjs/core';
import coreIT from '@univerjs/preset-sheets-core/locales/it-IT';
import sortIT from '@univerjs/preset-sheets-sort/locales/it-IT';
import findIT from '@univerjs/preset-sheets-find-replace/locales/it-IT';
import '@univerjs/preset-sheets-core/lib/index.css';
import '@univerjs/preset-sheets-sort/lib/index.css';
import '@univerjs/preset-sheets-find-replace/lib/index.css';
import './common.css';
import { readFile, writeXlsx, writeCsv, styleOf } from './io.js';
import { openPrint } from './sheetprint.js';
import { translateFormula, parseNumber, showNumber } from './italian.js';

const root = document.getElementById('root');
root.innerHTML = `<div class="sheet-app"><div class="topbar">
<button data-a="new" title="Ctrl+N">Nuovo</button><button data-a="open" title="Ctrl+O">Apri</button><button data-a="save" title="Ctrl+S">Salva</button><button data-a="saveas" title="Ctrl+Maiusc+S">Salva con nome</button><button data-a="print" title="Ctrl+P">Stampa / PDF</button><span class="grow"></span><span class="fname"></span></div>
<div id="grid" style="flex:1;min-height:0"></div></div>`;

const { univer, univerAPI } = createUniver({ locale: LocaleType.IT_IT, locales: { [LocaleType.IT_IT]: mergeLocales(coreIT, sortIT, findIT) },
  presets: [UniverSheetsCorePreset({ container: 'grid' }), UniverSheetsSortPreset(), UniverSheetsFindReplacePreset()] });

let fileName = 'Senza nome.xlsx', source = null, losses = [], setup = {}, dirty = false, ready = false;
const setDirty = d => { if (dirty !== d) { dirty = d; mo.dirty(d); } title(); };
const title = () => { document.title = (dirty ? '• ' : '') + fileName + ' - MyOffice'; root.querySelector('.fname').textContent = fileName; };
const book = () => univerAPI.getActiveWorkbook();
const settle = () => new Promise(r => setTimeout(r, 120));
const namesNow = () => { try { return book().getDefinedNames().map(n => ({ name: n.getName(), ref: n.getFormulaOrRefString().replace(/^=/, '') })); } catch { return []; } };
const formulas = (id, rows, cols) => book().getSheetBySheetId(id).getRange(0, 0, rows, cols).getFormulas();

async function load() {
  const f = await mo.init();
  if (!f.path) univerAPI.createWorkbook({ name: 'MyOffice', sheetOrder: ['s0'], sheets: { s0: { id: 's0', name: 'Foglio1', rowCount: 1000, columnCount: 26 } } });
  else {
    fileName = f.name; source = f.path;
    try {
      const r = await readFile(new Uint8Array(f.data), f.name);
      losses = r.losses; setup = r.setup;
      univerAPI.createWorkbook(r.data);
      for (const n of r.names) try { book().insertDefinedName(n.name, n.ref); } catch {}
    } catch (e) { await mo.error('Non riesco ad aprire il file: ' + e.message); mo.closeNow(); return; }
  }
  book().setNumfmtLocal('it_IT');
  title();
  setTimeout(() => { ready = true; }, 1500);
}

async function save(saveAs) {
  try {
    if (book().isCellEditing?.()) await book().endEditingAsync(true);
    await settle();
    const ext = fileName.split('.').pop().toLowerCase();
    const exts = ext === 'csv' ? ['csv', 'xlsx'] : ['xlsx', 'csv'];
    const lossy = losses.length > 0;
    const base = fileName.replace(/\.[^.]+$/, '');
    if (lossy && !saveAs) await mo.confirm({ message: 'Meglio salvare una copia', detail: 'Questo file contiene cose che MyOffice non conserva:\n• ' + losses.join('\n• ') + '\n\nSalva con un altro nome per non perdere l\'originale.', ok: 'Scegli il nome' }).then(ok => { if (!ok) throw null; });
    const target = await mo.saveTarget({ saveAs: saveAs || lossy, exts, suggested: lossy ? base + ' - copia' : base });
    if (!target) return false;
    if (lossy && source && target.toLowerCase() === source.toLowerCase() && !await mo.confirm({ message: 'Sovrascrivere l\'originale?', detail: 'Perderai: ' + losses.join(', ') + '.', ok: 'Sovrascrivi' })) return false;
    const snap = book().save();
    let data;
    if (target.toLowerCase().endsWith('.csv')) {
      if (snap.sheetOrder.length > 1 && !await mo.confirm({ message: 'Il CSV contiene un solo foglio', detail: 'Salvo solo il foglio attivo, senza formule né colori.', ok: 'Salva' })) return false;
      data = writeCsv(snap.sheets[book().getActiveSheet().getSheetId()]);
    } else data = await writeXlsx(snap, formulas, namesNow(), setup);
    fileName = await mo.write({ file: target, data, adopt: true });
    source = target; if (!target.toLowerCase().endsWith('.csv')) losses = [];
    dirty = true; setDirty(false);
    return true;
  } catch (e) { if (e) mo.error('Salvataggio non riuscito: ' + e.message); return false; }
}

function print() {
  const snap = book().save(), sheet = book().getActiveSheet();
  const rg = sheet.getSelection()?.getActiveRange()?.getRange();
  const cache = {};
  openPrint({ snap, activeId: sheet.getSheetId(), name: fileName.replace(/\.[^.]+$/, ''),
    selection: rg && { r0: rg.startRow, c0: rg.startColumn, r1: Math.min(rg.endRow, rg.startRow + 4999), c1: rg.endColumn },
    display(id, r, c) {
      const x = snap.sheets[id].cellData?.[r]?.[c];
      if (!x) return '';
      if (x.t === 2 && !styleOf(snap, x)?.n?.pattern) return showNumber(Number(x.v));
      return (cache[id + r + ':' + c] ??= book().getSheetBySheetId(id).getRange(r, c).getDisplayValue() ?? '');
    } });
}

// numeri con la virgola anche nelle celle senza formato
const injector = univer.__getInjector();
univerAPI.addEvent(univerAPI.Event.LifeCycleChanged, ({ stage }) => { if (stage === univerAPI.Enum.LifecycleStages.Rendered) hook(); });
let hooked = false;
function hook() {
  if (hooked) return; hooked = true;
  injector.get(SheetInterceptorService).intercept(INTERCEPTOR_POINT.CELL_CONTENT, { displayOnly: true, effect: InterceptorEffectEnum.Value, priority: 200, handler: (cell, loc, next) => {
    if (cell && cell.t === 2 && typeof cell.v === 'number' && !Number.isInteger(cell.v)) {
      const st = typeof cell.s === 'string' ? loc.workbook.getStyles().get(cell.s) : cell.s;
      if (!st?.n?.pattern) return next({ ...cell, v: showNumber(cell.v) });
    }
    return next(cell);
  } });
}

// ciò che si digita: formule in italiano, 1.200,50 e 3,00 €
let typed = null;
univerAPI.addEvent(univerAPI.Event.BeforeSheetEditEnd, p => { typed = p.isConfirm === false ? null : { text: p.value?.toPlainText?.().replace(/[\r\n]+$/, ''), row: p.row, column: p.column, sheet: p.worksheet }; });
univerAPI.addEvent(univerAPI.Event.SheetEditEnded, () => {
  const t = typed; typed = null;
  if (!t?.text) return;
  setTimeout(() => {
    const cell = t.sheet.getRange(t.row, t.column);
    if (t.text.startsWith('=')) { const f = translateFormula(t.text); if (f !== t.text) cell.setValue({ f, v: null, si: null }); return; }
    const n = parseNumber(t.text);
    if (n) { cell.setValue({ v: n.v, t: 2 }); if (n.pattern) cell.setNumberFormat(n.pattern); }
  }, 0);
});

univerAPI.addEvent(univerAPI.Event.CommandExecuted, c => { if (ready && c.id.startsWith('sheet.mutation.') && !c.options?.fromFormula) setDirty(true); });

const actions = { new: () => mo.newDoc('sheets'), open: () => mo.openDialog(), save: () => save(false), saveas: () => save(true), print };
root.querySelector('.topbar').addEventListener('click', e => actions[e.target.dataset.a]?.());
window.addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey)) return;
  const k = e.key.toLowerCase();
  const a = k === 's' ? (e.shiftKey ? 'saveas' : 'save') : k === 'p' ? 'print' : k === 'o' ? 'open' : k === 'n' ? 'new' : null;
  if (a) { e.preventDefault(); e.stopImmediatePropagation(); actions[a](); }
}, true);
mo.onSaveAndClose(async () => { if (await save(false)) mo.closeNow(); });
window.__api = univerAPI;
load();
