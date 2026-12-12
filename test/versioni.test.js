const assert = require('assert');
const { piuNuova, scegli } = require('../src/versioni');
assert(piuNuova('v0.3.0', '0.2.0')); assert(piuNuova('v0.10.0', '0.9.9')); assert(!piuNuova('v0.2.0', '0.2.0')); assert(!piuNuova('v0.1.0', '0.2.0'));
const a = name => ({ name, digest: 'sha256:' + 'a'.repeat(64), browser_download_url: 'https://github.com/Marcopeli84/MyOffice/releases/download/v1/' + name });
const rel = { assets: [a('MyOffice-Installa.exe'), a('MyOffice-Aggiorna.exe')] };
assert.strictEqual(scegli(rel, true).name, 'MyOffice-Aggiorna.exe');
assert.strictEqual(scegli(rel, false).name, 'MyOffice-Installa.exe');
assert.strictEqual(scegli({ assets: [{ ...a('MyOffice-Installa.exe'), digest: null }] }, false), null);
console.log('versioni OK');
