// confronto versioni e scelta del file da scaricare (senza Electron, così si prova con node)
const num = v => String(v).replace(/^v/, '').split('.').map(n => parseInt(n, 10) || 0);
exports.piuNuova = (a, b) => {
  const x = num(a), y = num(b);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
};
// col convertitore già installato basta il file piccolo di aggiornamento
exports.scegli = (release, haConvertitore) => {
  const nomi = haConvertitore ? ['MyOffice-Aggiorna.exe', 'MyOffice-Installa.exe'] : ['MyOffice-Installa.exe'];
  const a = nomi.map(n => release.assets.find(x => x.name === n)).find(Boolean);
  // si accetta solo un file con impronta di controllo, scaricato dal nostro repository
  return a && /^sha256:[0-9a-f]{64}$/.test(a.digest || '') && a.browser_download_url.startsWith('https://github.com/Marcopeli84/MyOffice/releases/download/') ? a : null;
};
