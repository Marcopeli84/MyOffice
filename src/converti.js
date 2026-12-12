// .doc, .odt e .rtf: conversione in .docx con il motore LibreOffice incluso (l'originale non viene toccato)
const { app } = require('electron');
const { execFile } = require('child_process');
const { sistema } = require('./iconcine');
const path = require('path'), fs = require('fs'), url = require('url');

const motore = () => [
  path.join(process.resourcesPath || '', '..', 'convertitore', 'program', 'soffice.exe'),
  'C:\\Program Files\\LibreOffice\\program\\soffice.exe',
  '/usr/bin/soffice',
].find(f => fs.existsSync(f));

async function converti(file) {
  const exe = motore();
  if (!exe) throw new Error('Convertitore non trovato: reinstalla MyOffice.');
  const dir = fs.mkdtempSync(path.join(app.getPath('temp'), 'myoffice-'));
  try {
    const profilo = url.pathToFileURL(path.join(app.getPath('userData'), 'convertitore')).href;
    await new Promise((ok, no) => execFile(exe, ['-env:UserInstallation=' + profilo, '--headless', '--norestore',
      '--convert-to', 'docx:MS Word 2007 XML', '--outdir', dir, file], { timeout: 120000, windowsHide: true }, e => e ? no(e) : ok()));
    const out = path.join(dir, path.basename(file, path.extname(file)) + '.docx');
    if (!fs.existsSync(out)) throw new Error('Non riesco a leggere questo file (protetto da password o danneggiato?).');
    return sistema(fs.readFileSync(out));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

// una conversione alla volta: il motore non accetta due avvii sullo stesso profilo
let coda = Promise.resolve();
exports.VECCHI = ['doc', 'odt', 'rtf'];
exports.inDocx = file => { const r = coda.then(() => converti(file)); coda = r.catch(() => {}); return r; };
