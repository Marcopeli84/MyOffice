// Prova l'app installata: apre i file di esempio e crea un PDF
const { _electron } = require('playwright-core');
const path = require('path'), fs = require('fs');
const exe = process.argv[2] || path.join(process.env.LOCALAPPDATA, 'Programs', 'MyOffice', 'MyOffice.exe');
const out = path.resolve('prova'); fs.mkdirSync(out, { recursive: true });
const casi = [
  ['avvio', null, () => document.body.innerText.includes('Cosa vuoi fare?')],
  ['documento', 'preventivo.docx', () => !!document.querySelector('.docx-page img')],
  ['vecchio-doc', 'lettera.doc', () => document.body.innerText.includes('Preventivo')],
  ['openoffice', 'lettera.odt', () => document.body.innerText.includes('Preventivo')],
  ['caratteri', 'caratteri.docx', () => document.body.innerText.includes('Bahnschrift')],
  ['foglio', 'ordine.xlsx', () => window.__api?.getActiveWorkbook()?.getActiveSheet()?.getRange('E6').getDisplayValue() === '214,00 €'],
];
(async () => {
  for (const [nome, file, pronto] of casi) {
    const app = await _electron.launch({ executablePath: exe, args: file ? [path.resolve('test/esempi', file)] : [] });
    const p = await app.firstWindow();
    const errori = []; p.on('pageerror', e => errori.push(e.message));
    await app.evaluate(({ dialog }, pdf) => { dialog.showMessageBoxSync = () => 1; dialog.showSaveDialog = async () => ({ canceled: false, filePath: pdf }); }, path.join(out, nome + '.pdf'));
    let ok = false;
    for (let i = 0; i < 120 && !ok; i++) { ok = await p.evaluate(pronto); if (!ok) await p.waitForTimeout(500); }
    await p.waitForTimeout(2000);
    await p.screenshot({ path: path.join(out, nome + '.png') });
    // l'avviso "caratteri sostituiti" non deve comparire
    if (ok && nome === 'caratteri') { await p.waitForTimeout(4000); ok = !(await p.evaluate(() => document.body.innerText.includes('non sono disponibili'))); }
    console.log(nome, '|', await p.title(), '|', ok ? 'OK' : 'NON CARICATO', errori.join('; '));
    if (ok && nome === 'documento') {
      await p.getByRole('button', { name: 'Crea PDF' }).first().click();
      const pdf = path.join(out, nome + '.pdf');
      for (let i = 0; i < 60 && !fs.existsSync(pdf); i++) await p.waitForTimeout(500);
      ok = fs.existsSync(pdf) && fs.statSync(pdf).size > 5000;
      console.log('PDF', ok ? 'OK' : 'MANCANTE');
    }
    await app.close();
    if (!ok || errori.length) process.exitCode = 1;
  }
})().catch(e => { console.error(e); process.exit(1); });
