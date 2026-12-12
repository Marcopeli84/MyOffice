const { app, BrowserWindow, ipcMain, dialog, protocol, net, Menu, session, shell } = require('electron');
const path = require('path'), fs = require('fs'), url = require('url');
const { VECCHI, inDocx } = require('./converti');
const { controlla } = require('./aggiorna');
const { rispondi } = require('./font');
const OUT = path.join(__dirname, 'out');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

const SHEET = ['xlsx', 'xls', 'ods', 'csv', 'xlsm'];
const ext = p => path.extname(p).slice(1).toLowerCase();
const typeOf = p => ['docx', ...VECCHI].includes(ext(p)) ? 'docs' : SHEET.includes(ext(p)) ? 'sheets' : null;
const wins = new Map(); // webContents.id -> {win,type,path,dirty}

function open(type, file) {
  if (file) for (const s of wins.values()) if (s.path === file) { s.win.focus(); return s.win; }
  const home = type === 'home';
  const win = new BrowserWindow({
    width: home ? 760 : 1280, height: home ? 560 : 860, show: false, title: 'MyOffice',
    icon: path.join(__dirname, 'icon.png'), backgroundColor: '#ffffff',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, spellcheck: true }
  });
  const id = win.webContents.id;
  const s = { win, type, path: file || null, dirty: false };
  wins.set(id, s);
  win.once('ready-to-show', () => { if (!home) win.maximize(); win.show(); });
  win.on('close', e => {
    if (!s.dirty) return;
    e.preventDefault();
    const r = dialog.showMessageBoxSync(win, { type: 'warning', buttons: ['Salva', 'Non salvare', 'Annulla'], defaultId: 0, cancelId: 2,
      message: 'Vuoi salvare le modifiche?', detail: s.path ? path.basename(s.path) : 'Documento senza nome' });
    if (r === 1) { s.dirty = false; win.destroy(); }
    if (r === 0) win.webContents.send('save-and-close');
  });
  win.on('closed', () => wins.delete(id));
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:|^mailto:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.loadURL(`app://app/${type}.html`);
  return win;
}

function openFile(file) {
  const t = typeOf(file);
  if (!t) { dialog.showErrorBox('MyOffice', 'Formato non supportato:\n' + path.basename(file) + '\n\nSi aprono: .docx, .doc, .odt, .rtf, .xlsx, .xlsm, .xls, .ods, .csv'); return false; }
  if (!fs.existsSync(file)) { dialog.showErrorBox('MyOffice', 'File non trovato:\n' + file); return false; }
  open(t, path.resolve(file)); return true;
}
function closeHome() { for (const s of wins.values()) if (s.type === 'home') s.win.close(); }
const argFiles = (argv, cwd) => argv.slice(app.isPackaged ? 1 : 2).filter(a => !a.startsWith('-')).map(a => path.resolve(cwd, a)).filter(typeOf);

ipcMain.handle('init', async e => {
  const s = wins.get(e.sender.id);
  if (!s.path) return { path: null };
  try {
    const data = VECCHI.includes(ext(s.path)) ? await inDocx(s.path) : fs.readFileSync(s.path);
    return { path: s.path, name: path.basename(s.path), data };
  } catch (err) {
    await dialog.showMessageBox(s.win, { type: 'error', message: 'Non riesco ad aprire ' + path.basename(s.path), detail: err.message });
    s.win.destroy();
    return { path: null };
  }
});
ipcMain.on('dirty', (e, d) => { const s = wins.get(e.sender.id); if (s) { s.dirty = d; s.win.setDocumentEdited?.(d); } });
ipcMain.on('new', (e, type) => { open(type); if (wins.get(e.sender.id)?.type === 'home') closeHome(); });
ipcMain.handle('openDialog', async e => {
  const s = wins.get(e.sender.id);
  const r = await dialog.showOpenDialog(s.win, { properties: ['openFile', 'multiSelections'], filters: [
    { name: 'Documenti e fogli', extensions: ['docx', ...VECCHI, ...SHEET] }, { name: 'Tutti i file', extensions: ['*'] }] });
  if (r.canceled) return;
  if (r.filePaths.map(openFile).some(Boolean) && s.type === 'home') s.win.close();
});
// target: ask for a path when saveAs or no path; returns chosen path (not yet written)
ipcMain.handle('saveTarget', async (e, { saveAs, exts, suggested }) => {
  const s = wins.get(e.sender.id);
  if (!saveAs && s.path && exts.includes(ext(s.path))) return s.path;
  const names = { docx: 'Documento Word', xlsx: 'Cartella di lavoro Excel', csv: 'CSV (separato da punto e virgola)', pdf: 'PDF' };
  const base = suggested || (s.path ? path.basename(s.path, path.extname(s.path)) : 'Senza nome');
  const dir = s.path ? path.dirname(s.path) : app.getPath('documents');
  const r = await dialog.showSaveDialog(s.win, { defaultPath: path.join(dir, base + '.' + exts[0]), filters: exts.map(x => ({ name: names[x], extensions: [x] })) });
  return r.canceled ? null : r.filePath;
});
function writeSafe(file, data) {
  const tmp = file + '.tmp-myoffice';
  fs.writeFileSync(tmp, data);
  try { fs.renameSync(tmp, file); }
  catch (err) { try { fs.unlinkSync(tmp); } catch {} throw new Error(err.code === 'EPERM' || err.code === 'EBUSY' ? 'Il file è aperto in un altro programma: chiudilo e riprova.' : err.message); }
}
ipcMain.handle('write', (e, { file, data, adopt }) => {
  const s = wins.get(e.sender.id);
  writeSafe(file, Buffer.from(data));
  if (adopt) { s.path = file; s.dirty = false; }
  return path.basename(file);
});
ipcMain.on('close-now', e => { const s = wins.get(e.sender.id); if (s) { s.dirty = false; s.win.destroy(); } });
ipcMain.handle('pdf', async (e, { suggested }) => {
  const s = wins.get(e.sender.id);
  const base = suggested || (s.path ? path.basename(s.path, path.extname(s.path)) : 'Senza nome');
  const r = await dialog.showSaveDialog(s.win, { defaultPath: path.join(s.path ? path.dirname(s.path) : app.getPath('documents'), base + '.pdf'), filters: [{ name: 'PDF', extensions: ['pdf'] }] });
  if (r.canceled) return null;
  writeSafe(r.filePath, await e.sender.printToPDF({ preferCSSPageSize: true, printBackground: true }));
  return path.basename(r.filePath);
});
ipcMain.handle('print', (e, opts) => new Promise(res => e.sender.print({ printBackground: true, ...opts }, (ok, why) => res(ok || why === 'cancelled' || why === 'Print job canceled' ? null : why))));
ipcMain.handle('error', (e, msg) => dialog.showMessageBox(wins.get(e.sender.id).win, { type: 'error', message: msg }));
ipcMain.handle('confirm', (e, { message, detail, ok }) => dialog.showMessageBoxSync(wins.get(e.sender.id).win, { type: 'warning', message, detail, buttons: [ok, 'Annulla'], cancelId: 1 }) === 0);

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', (_e, argv, cwd) => {
    const files = argFiles(argv, cwd);
    if (files.length) { files.forEach(openFile); closeHome(); } else open('home');
  });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    protocol.handle('app', req => {
      const { pathname } = new URL(req.url);
      if (pathname.startsWith('/font/')) return rispondi(pathname);
      const p = path.normalize(path.join(OUT, decodeURIComponent(new URL(req.url).pathname)));
      if (!p.startsWith(OUT)) return new Response('', { status: 403 });
      return net.fetch(url.pathToFileURL(p).toString());
    });
    // solo font locali, ortografia e appunti
    const ok = ['local-fonts', 'clipboard-read', 'clipboard-sanitized-write'];
    session.defaultSession.setPermissionRequestHandler((_w, perm, cb) => cb(ok.includes(perm)));
    session.defaultSession.setPermissionCheckHandler((_w, perm) => ok.includes(perm));
    session.defaultSession.setSpellCheckerLanguages(['it-IT']);
    const files = argFiles(process.argv, process.cwd());
    if (!files.length || !files.map(openFile).some(Boolean)) open('home');
    setTimeout(controlla, 3000);
  });
  app.on('window-all-closed', () => app.quit());
}
