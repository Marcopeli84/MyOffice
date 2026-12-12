// Misure esatte in cm dell'oggetto selezionato (immagine, casella di testo, forma)
import React, { useEffect, useState } from 'react';
const EMU = 360000; // per centimetro
const show = emu => (emu / EMU).toFixed(2).replace('.', ',');
export function SizeBox({ editorRef, onDone }) {
  const [img, setImg] = useState(null);
  const [val, setVal] = useState({ w: '', h: '' });
  const [lock, setLock] = useState(true);
  useEffect(() => {
    let last = '';
    const t = setInterval(() => {
      const s = editorRef.current?.getEditor()?.getSelectedImage?.();
      const key = s ? `${s.id}:${s.widthEmu}:${s.heightEmu}` : '';
      if (key === last) return;
      if (!s && document.activeElement?.closest('.sizebox')) return;
      last = key; setImg(s || null); if (s) setVal({ w: show(s.widthEmu), h: show(s.heightEmu) });
    }, 250);
    return () => clearInterval(t);
  }, []);
  if (!img) return null;
  const apply = side => {
    const cm = parseFloat(val[side].replace(',', '.'));
    const old = side === 'w' ? img.widthEmu : img.heightEmu;
    if (!(cm > 0) || show(old) === val[side]) return;
    let w = img.widthEmu, h = img.heightEmu;
    if (side === 'w') { w = Math.round(cm * EMU); if (lock) h = Math.round(h * w / img.widthEmu); }
    else { h = Math.round(cm * EMU); if (lock) w = Math.round(w * h / img.heightEmu); }
    const r = editorRef.current.getEditor().exec({ type: 'setImageProperties', drawingNodeId: img.id, widthEmu: w, heightEmu: h });
    if (r && r.ok === false) window.mo.error('Misura non applicabile a questo oggetto.'); else onDone();
  };
  const field = (side, label) => <label>{label} <input value={val[side]} onChange={e => setVal({ ...val, [side]: e.target.value })}
    onKeyDown={e => { e.stopPropagation(); if (e.key === 'Enter') apply(side); }} onBlur={() => apply(side)} /> cm</label>;
  return <span className="sizebox">{field('w', 'Largh.')}{field('h', 'Alt.')}<label><input type="checkbox" checked={lock} onChange={e => setLock(e.target.checked)} /> Proporzioni</label></span>;
}
