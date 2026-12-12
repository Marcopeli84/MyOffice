// All'avvio controlla su GitHub se c'è una versione nuova e propone di installarla
const { app, dialog, net, BrowserWindow } = require('electron');
const { spawn } = require('child_process');
const path = require('path'), fs = require('fs'), crypto = require('crypto');
const { piuNuova, scegli } = require('./versioni');
const API = 'https://api.github.com/repos/Marcopeli84/MyOffice/releases/latest';

const finestra = () => BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];
const chiedi = o => finestra() ? dialog.showMessageBox(finestra(), o) : dialog.showMessageBox(o);
const barra = v => BrowserWindow.getAllWindows().forEach(w => w.setProgressBar(v));

async function scarica(asset, file) {
  const r = await net.fetch(asset.browser_download_url);
  if (!r.ok) throw new Error('Scaricamento non riuscito (' + r.status + ')');
  const hash = crypto.createHash('sha256'), fd = fs.openSync(file, 'w');
  let fatti = 0;
  try {
    for await (const pezzo of r.body) { fs.writeSync(fd, pezzo); hash.update(pezzo); barra((fatti += pezzo.length) / asset.size); }
  } finally { fs.closeSync(fd); barra(-1); }
  if ('sha256:' + hash.digest('hex') !== asset.digest) { fs.rmSync(file, { force: true }); throw new Error('Il file scaricato non è integro, riprova più tardi.'); }
}

async function controlla() {
  if (!app.isPackaged || process.platform !== 'win32') return;
  let rel, asset;
  try {
    const r = await net.fetch(API, { headers: { accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(15000) });
    if (!r.ok) return;
    rel = await r.json();
    if (!piuNuova(rel.tag_name, app.getVersion())) return;
    asset = scegli(rel, fs.existsSync(path.join(process.resourcesPath, '..', 'convertitore', 'program', 'soffice.exe')));
  } catch { return; } // senza rete si parte normalmente
  if (!asset) return;
  const v = rel.tag_name.replace(/^v/, '');
  const si = await chiedi({ type: 'info', title: 'MyOffice', message: 'È disponibile MyOffice ' + v + '. Aggiornare?',
    detail: 'Scarico ' + Math.round(asset.size / 1048576) + ' MB e lo installo. Intanto puoi continuare a lavorare.', buttons: ['Aggiorna', 'Più tardi'], cancelId: 1 });
  if (si.response !== 0) return;
  const file = path.join(app.getPath('temp'), asset.name);
  try { await scarica(asset, file); }
  catch (err) { await chiedi({ type: 'error', title: 'MyOffice', message: 'Aggiornamento non riuscito', detail: err.message }); return; }
  // l'installazione parte quando MyOffice è chiuso, così nessun documento va perso
  app.once('will-quit', () => spawn(file, ['/S', '/RIAVVIA'], { detached: true, stdio: 'ignore' }).unref());
  const ora = await chiedi({ type: 'info', title: 'MyOffice', message: 'Aggiornamento pronto', detail: 'Si installa chiudendo MyOffice.', buttons: ['Chiudi e installa', 'Alla chiusura'], cancelId: 1 });
  if (ora.response === 0) BrowserWindow.getAllWindows().forEach(w => w.close()); // chiede di salvare se serve
}
exports.controlla = controlla;
