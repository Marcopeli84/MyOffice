const assert = require('assert');
const { sposta } = require('../src/iconcine');
const a = (wrap, cx, x) => `<wp:anchor distR="100"><wp:positionH relativeFrom="column"><wp:posOffset>${x}</wp:posOffset></wp:positionH><wp:extent cx="${cx}" cy="${cx > 1e6 ? 1500000 : cx}"/><${wrap}/></wp:anchor>`;
const logo = a('wp:wrapSquare', 4000000, 0), icona = a('wp:wrapNone', 170000, -50);
const su = sposta(`<w:p>${logo}</w:p><w:p>${icona}</w:p>`);
assert(su.includes('relativeFrom="margin"><wp:posOffset>4000050<'));
// senza logo, o molto più in basso, l'icona resta dov'è
assert.strictEqual(sposta(`<w:p>${icona}</w:p>`), `<w:p>${icona}</w:p>`);
const lontano = `<w:p>${logo}</w:p>` + '<w:p></w:p>'.repeat(20) + `<w:p>${icona}</w:p>`;
assert.strictEqual(sposta(lontano), lontano);
console.log('iconcine OK');
