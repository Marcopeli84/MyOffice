// Caratteri di Windows/Office che il motore di pagina non trova da solo
const PESI = { Light: 300, SemiLight: 350, '': 400, SemiBold: 600 };
const LARGHEZZE = { '': 100, SemiCondensed: 87.5, Condensed: 75 };
const famiglie = {};
for (const [p, wght] of Object.entries(PESI)) for (const [l, wdth] of Object.entries(LARGHEZZE))
  famiglie[['Bahnschrift', p, l].filter(Boolean).join(' ')] = { wght, wdth };
exports.BAHNSCHRIFT = famiglie;
exports.STRETTO = 'Arial Narrow';
