// copia nell'output i file che il codice carica a parte (font, motore di impaginazione, documento vuoto)
const fs = require('fs'), path = require('path');
const d = 'node_modules/@docx-editor.dev/';
fs.copyFileSync(d + 'core/dist/harfbuzz.wasm', 'src/out/harfbuzz.wasm');
fs.copyFileSync('src/vuoto.docx', 'src/out/vuoto.docx');
fs.mkdirSync('src/out/assets', { recursive: true });
for (const f of fs.readdirSync(d + 'fonts/assets')) if (/\.(ttf|otf|woff2?)$/.test(f)) fs.copyFileSync(path.join(d + 'fonts/assets', f), path.join('src/out/assets', f));
fs.copyFileSync('LICENZE-TERZE-PARTI.txt', 'src/out/licenze.txt');
fs.writeFileSync('installer/versione.nsh', `!define VERSIONE "${require('./package.json').version}"\n`);
