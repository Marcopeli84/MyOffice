// Nei .doc convertiti le iconcine ancorate accanto a un'immagine grande (es. il logo dell'intestazione)
// vanno contate dal margine, a destra di quell'immagine: altrimenti il motore di pagina le mette sotto il logo.
const { unzipSync, zipSync, strFromU8, strToU8 } = require('fflate');
const CM = 360000;
const misura = a => (a.match(/<wp:extent cx="(\d+)" cy="(\d+)"/) || []).slice(1).map(Number);
const POS = /<wp:positionH relativeFrom="column">\s*<wp:posOffset>(-?\d+)<\/wp:posOffset>/;

function sposta(xml) {
  const paragrafi = xml.split('</w:p>');
  let logo = null; // { fine: spostamento orizzontale, ultimo: ultimo paragrafo affiancato }
  return paragrafi.map((p, i) => p.replace(/<wp:anchor [^>]*>[\s\S]*?<\/wp:anchor>/g, a => {
    const [cx, cy] = misura(a), x = a.match(POS);
    if (!x) return a;
    if (a.includes('<wp:wrapSquare') && cx > 4 * CM && Math.abs(+x[1]) < CM) {
      const dist = +(a.match(/distR="(\d+)"/) || [0, 0])[1];
      logo = { fine: +x[1] + cx + dist, ultimo: i + Math.floor(cy / (0.5 * CM)) };
      return a;
    }
    if (!logo || i > logo.ultimo || !a.includes('<wp:wrapNone') || cx > 0.8 * CM || cy > 0.8 * CM || Math.abs(+x[1]) >= CM) return a;
    return a.replace(POS, '<wp:positionH relativeFrom="margin"><wp:posOffset>' + (logo.fine + +x[1]) + '</wp:posOffset>');
  })).join('</w:p>');
}

exports.sposta = sposta;
exports.sistema = docx => {
  const f = unzipSync(new Uint8Array(docx)), nome = 'word/document.xml';
  const prima = strFromU8(f[nome]), dopo = sposta(prima);
  if (dopo === prima) return docx;
  f[nome] = strToU8(dopo);
  return Buffer.from(zipSync(f));
};
