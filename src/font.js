// Fornisce alla pagina i caratteri di elencofont.js (processo principale)
const path = require('path'), fs = require('fs');
const { BAHNSCHRIFT, STRETTO } = require('./elencofont');
const windows = () => path.join(process.env.WINDIR || 'C:\\Windows', 'Fonts');
const libre = [path.join(process.resourcesPath || '', '..', 'convertitore', 'share', 'fonts', 'truetype'),
  'C:\\Program Files\\LibreOffice\\share\\fonts\\truetype', '/usr/share/fonts/truetype/liberation'];
const trova = lista => lista.find(f => fs.existsSync(f));

// tutti i segni latini più la punteggiatura e i simboli usati nei preventivi
let segni = '';
for (let c = 32; c < 0x250; c++) segni += String.fromCharCode(c);
segni += '€‘’‚“”„–—•…‰′″™←→↑↓−≤≥√∞≈≠';

const pronti = new Map();
async function crea(famiglia, grassetto, corsivo) {
  if (famiglia === STRETTO) {
    const w = ['ARIALN.TTF', 'ARIALNB.TTF', 'ARIALNI.TTF', 'ARIALNBI.TTF'][grassetto + 2 * corsivo];
    const l = 'LiberationSansNarrow-' + ['Regular', 'Bold', 'Italic', 'BoldItalic'][grassetto + 2 * corsivo] + '.ttf';
    const f = trova([path.join(windows(), w), ...libre.map(d => path.join(d, l))]);
    return f ? fs.readFileSync(f) : null;
  }
  const assi = BAHNSCHRIFT[famiglia], file = path.join(windows(), 'bahnschrift.ttf');
  if (!assi || !fs.existsSync(file)) return null;
  // Bahnschrift è un carattere variabile: si ricava la versione fissa con spessore e larghezza richiesti
  const subset = require('subset-font');
  return subset(fs.readFileSync(file), segni, { targetFormat: 'sfnt', variationAxes: { wght: grassetto ? 700 : assi.wght, wdth: assi.wdth } });
}

// indirizzo: /font/<famiglia>/<grassetto 0|1><corsivo 0|1>.ttf
exports.rispondi = async pathname => {
  const [, , famiglia, stile] = pathname.split('/').map(decodeURIComponent);
  const chiave = famiglia + '/' + stile;
  if (!pronti.has(chiave)) pronti.set(chiave, crea(famiglia, +stile[0], +stile[1]).catch(() => null));
  const dati = await pronti.get(chiave);
  return dati ? new Response(dati, { headers: { 'content-type': 'font/ttf' } }) : new Response('', { status: 404 });
};
