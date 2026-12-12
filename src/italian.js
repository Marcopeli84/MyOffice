// Scrittura all'italiana: nomi delle funzioni, ';' tra gli argomenti, virgola decimale.
export const FUNCS = { 'SOMMA':'SUM','SE':'IF','CERCA.VERT':'VLOOKUP','CERCA.ORIZZ':'HLOOKUP','CERCA.X':'XLOOKUP','CERCA':'LOOKUP','MEDIA':'AVERAGE','MEDIANA':'MEDIAN','CONTA.NUMERI':'COUNT','CONTA.VALORI':'COUNTA','CONTA.VUOTE':'COUNTBLANK','CONTA.SE':'COUNTIF','CONTA.PIÙ.SE':'COUNTIFS','SOMMA.SE':'SUMIF','SOMMA.PIÙ.SE':'SUMIFS','MEDIA.SE':'AVERAGEIF','MEDIA.PIÙ.SE':'AVERAGEIFS','ARROTONDA':'ROUND','ARROTONDA.PER.ECC':'ROUNDUP','ARROTONDA.PER.DIF':'ROUNDDOWN','ARROTONDA.MULTIPLO':'MROUND','ARROTONDA.ECCESSO':'CEILING','ARROTONDA.DIFETTO':'FLOOR','ASS':'ABS','RESTO':'MOD','RADQ':'SQRT','POTENZA':'POWER','PRODOTTO':'PRODUCT','MATR.SOMMA.PRODOTTO':'SUMPRODUCT','SUBTOTALE':'SUBTOTAL','SE.ERRORE':'IFERROR','PIÙ.SE':'IFS','E':'AND','O':'OR','NON':'NOT','INDICE':'INDEX','CONFRONTA':'MATCH','SCARTO':'OFFSET','INDIRETTO':'INDIRECT','SCEGLI':'CHOOSE','OGGI':'TODAY','ADESSO':'NOW','ANNO':'YEAR','MESE':'MONTH','GIORNO':'DAY','DATA':'DATE','DATA.DIFF':'DATEDIF','GIORNI':'DAYS','GIORNO.SETTIMANA':'WEEKDAY','FINE.MESE':'EOMONTH','GIORNI.LAVORATIVI.TOT':'NETWORKDAYS','CONCATENA':'CONCATENATE','SINISTRA':'LEFT','DESTRA':'RIGHT','STRINGA.ESTRAI':'MID','LUNGHEZZA':'LEN','TROVA':'FIND','RICERCA':'SEARCH','SOSTITUISCI':'SUBSTITUTE','RIMPIAZZA':'REPLACE','ANNULLA.SPAZI':'TRIM','MAIUSC':'UPPER','MINUSC':'LOWER','MAIUSC.INIZ':'PROPER','TESTO':'TEXT','VALORE':'VALUE','TESTO.UNISCI':'TEXTJOIN','PI.GRECO':'PI','VAL.VUOTO':'ISBLANK','VAL.NUMERO':'ISNUMBER','VAL.TESTO':'ISTEXT','VAL.ERRORE':'ISERROR','VAL.NON.DISP':'ISNA','GRANDE':'LARGE','PICCOLO':'SMALL','RANGO':'RANK','FILTRO':'FILTER','UNICI':'UNIQUE','DATI.ORDINATI':'SORT','VERO':'TRUE','FALSO':'FALSE' };

export function translateFormula(f) {
  // divide in pezzi tra virgolette (da non toccare) e resto
  const parts = f.split(/("(?:[^"]|"")*"|'(?:[^']|'')*')/);
  const plain = parts.filter((_, i) => !(i % 2)).join(' ');
  const hasName = [...plain.matchAll(/([A-ZÀ-Ù][A-ZÀ-Ù0-9.]*)\(/gi)].some(m => FUNCS[m[1].toUpperCase()]);
  const italian = plain.includes(';') || hasName;
  const stack = []; // true = dentro gli argomenti di una funzione
  return parts.map((p, i) => {
    if (i % 2) return p;
    p = p.replace(/(?<![A-ZÀ-Ù0-9._!$])([A-ZÀ-Ù][A-ZÀ-Ù0-9.]*)(\s*\()/gi, (m, n, b) => (FUNCS[n.toUpperCase()] || n.toUpperCase()) + b)
      .replace(/(?<![A-ZÀ-Ù0-9._!$])(VERO|FALSO)(?![A-ZÀ-Ù0-9._(!:])/gi, m => FUNCS[m.toUpperCase()]);
    let out = '';
    for (let k = 0; k < p.length; k++) {
      const c = p[k];
      if (c === '(') stack.push(/[A-ZÀ-Ù0-9.]\s*$/i.test(out));
      if (c === ')') stack.pop();
      if (c === ',' && /\d/.test(p[k - 1] || '') && /\d/.test(p[k + 1] || '') && (italian || !stack.includes(true))) out += '.';
      else if (c === ';' && !stack.includes('{')) out += ',';
      else out += c;
    }
    return out;
  }).join('');
}

// "1.200,50" o "€ 3" -> {v, pattern}; null se non è un numero scritto all'italiana
export function parseNumber(text) {
  const s = text.trim();
  const m = s.match(/^(€\s*)?(-)?(\d{1,3}(?:\.\d{3})+|\d+)(,\d+)?(\s*€)?$/);
  if (!m) return null;
  const [, e1, neg, int, dec, e2] = m;
  const euro = e1 || e2, thousands = int.includes('.');
  if (!euro && !thousands && !dec) return null;
  if (!euro && /^0\d/.test(int)) return null;
  const v = Number((neg || '') + int.replace(/\./g, '') + (dec ? dec.replace(',', '.') : ''));
  const d = dec ? '.' + '0'.repeat(dec.length - 1) : '';
  return { v, pattern: euro ? '#,##0.00 "€"' : thousands ? '#,##0' + d : null };
}
export const showNumber = v => String(+v.toPrecision(12)).replace('.', ',');
