import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { DocxEditor, useFonts } from '@docx-editor.dev/react';
import { packagedFonts } from '@docx-editor.dev/fonts';
import { customFonts } from '@docx-editor.dev/core';
import { BAHNSCHRIFT, STRETTO } from './elencofont';

const sistema = customFonts({ onFailure: () => {}, sources: [...Object.keys(BAHNSCHRIFT), STRETTO].flatMap(family => [0, 1, 2, 3].map(n => ({
  family, weight: n & 1 ? 700 : 400, style: n & 2 ? 'italic' : 'normal', url: `app://app/font/${encodeURIComponent(family)}/${n & 1}${n >> 1}.ttf` }))) });
import it from '@docx-editor.dev/i18n/it';
import '@docx-editor.dev/core/styles/editor.css';
import './common.css';
import { SizeBox } from './sizebox.jsx';

function App() {
  const fonts = useFonts(packagedFonts(), sistema);
  const ref = useRef(null);
  const [file, setFile] = useState(null);
  const name = useRef('Senza nome');
  const [title, setTitle] = useState('Senza nome');
  const dirty = useRef(false);
  const touched = useRef(false); // finché non si tocca nulla, il documento non è "modificato"
  const setDirty = d => { if (dirty.current !== d) { dirty.current = d; mo.dirty(d); document.title = (d ? '• ' : '') + name.current + ' - MyOffice'; } };
  const setName = n => { name.current = n; setTitle(n); document.title = n + ' - MyOffice'; };

  useEffect(() => { document.title = 'Apro... - MyOffice'; mo.init().then(f => {
    if (f.path) setName(f.name.replace(/\.(docx|doc|odt|rtf)$/i, ''));
    else document.title = 'Senza nome - MyOffice';
    if (f.path) setFile({ doc: new Uint8Array(f.data) });
    else fetch('vuoto.docx').then(r => r.ok ? r.arrayBuffer().then(b => setFile({ doc: new Uint8Array(b) })) : setFile({ doc: 'blank' })).catch(() => setFile({ doc: 'blank' }));
  }); }, []);

  const save = async saveAs => {
    try {
      const target = await mo.saveTarget({ saveAs, exts: ['docx'] });
      if (!target) return false;
      const buf = await ref.current.save();
      if (!buf) throw new Error('Il documento non è stato salvato.');
      const n = await mo.write({ file: target, data: new Uint8Array(buf), adopt: true });
      dirty.current = true; setName(n.replace(/\.docx$/i, '')); setDirty(false);
      return true;
    } catch (e) { mo.error('Salvataggio non riuscito: ' + e.message); return false; }
  };
  const act = useRef({}); act.current.save = save;

  useEffect(() => {
    mo.onSaveAndClose(async () => { if (await act.current.save(false)) mo.closeNow(); });
    const key = e => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const k = e.key.toLowerCase();
      const f = k === 's' ? () => act.current.save(e.shiftKey) : k === 'p' ? () => printDoc(false) : k === 'o' ? () => mo.openDialog() : k === 'n' ? () => mo.newDoc('docs') : null;
      if (f) { e.preventDefault(); e.stopImmediatePropagation(); f(); }
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, []);

  useEffect(() => {
    const on = () => { touched.current = true; };
    const ev = ['keydown', 'pointerdown', 'paste', 'drop'];
    ev.forEach(n => window.addEventListener(n, on, true));
    return () => ev.forEach(n => window.removeEventListener(n, on, true));
  }, []);

  if (!file) return null;
  return <div className="doc-app">
    <div className="topbar">
      <button onClick={() => mo.newDoc('docs')} title="Ctrl+N">Nuovo</button>
      <button onClick={() => mo.openDialog()} title="Ctrl+O">Apri</button>
      <button onClick={() => save(false)} title="Ctrl+S">Salva</button>
      <button onClick={() => save(true)} title="Ctrl+Maiusc+S">Salva con nome</button>
      <button onClick={() => printDoc(false)} title="Ctrl+P">Stampa</button>
      <button onClick={() => printDoc(true, name.current)}>Crea PDF</button>
      <SizeBox editorRef={ref} onDone={() => setDirty(true)} />
      <span className="grow" />
      <span className="fname">{title}.docx</span>
    </div>
    <div className="editor-host">
      <DocxEditor ref={ref} document={file.doc} fonts={fonts} mode="edit" i18n={it} locale="it" measurementUnit="cm"
        localFonts="detect" rulers colorMode="light" title={title} onTitleChange={setName}
        onSave={() => act.current.save(false)} onOpen={() => mo.openDialog()} onChange={c => { if (!c?.source && touched.current) setDirty(true); }}
        menu={{ onSave: () => act.current.save(false), onOpen: () => mo.openDialog(), reportIssue: false, exporters: { pdf: async () => { printDoc(false); throw new Error('Si apre la stampa di MyOffice'); } } }} />
    </div>
  </div>;
}
createRoot(document.getElementById('root')).render(<App />);
import { printDoc } from './docprint.js';
