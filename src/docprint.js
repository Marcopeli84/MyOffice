// Stampa: fa disegnare tutte le pagine, le copia in un contenitore di sola stampa e le manda a Windows.
const sleep = ms => new Promise(r => setTimeout(r, ms));
let busy = false;
export async function printDoc(toPdf, name) {
  if (busy) return; busy = true;
  const host = document.querySelector('.editor-host');
  let root, style;
  try {
    document.activeElement?.blur?.();
    const pages = () => [...host.querySelectorAll('.docx-pages > .docx-page')];
    const total = host.querySelector('.docx-pages').scrollHeight;
    document.body.classList.add('printing');
    host.style.cssText = `flex:none;height:${total * 2 + 2000}px`;
    window.dispatchEvent(new Event('resize'));
    const sc = host.querySelector('.docx-editor__scroll-container');
    for (let i = 0; i < 100 && pages().some(p => p.dataset.materialized !== 'true'); i++) { sc?.dispatchEvent(new Event('scroll')); await sleep(100); }
    if (pages().some(p => p.dataset.materialized !== 'true')) throw new Error('Non riesco a preparare tutte le pagine.');
    await document.fonts.ready; await sleep(200);
    const src = host.querySelector('.docx-pages');
    let node = src.cloneNode(true);
    node.removeAttribute('contenteditable');
    for (let a = src.parentElement; a && a !== host; a = a.parentElement) { const w = a.cloneNode(false); w.removeAttribute('id'); w.classList.add('print-wrap'); w.append(node); node = w; }
    root = document.createElement('div'); root.id = 'print-root'; root.append(node);
    root.querySelectorAll('.docx-hf--placeholder, [class*="caret"], [class*="selection"], [class*="overlay"]').forEach(e => e.remove());
    let css = '', first;
    root.querySelectorAll('.docx-page').forEach((p, i) => {
      const w = parseFloat(p.style.width), h = parseFloat(p.style.height);
      first ||= { w, h };
      p.style.page = 'p' + i; css += `@page p${i}{size:${w}px ${h}px;margin:0}`;
    });
    style = document.createElement('style'); style.textContent = css; document.head.append(style);
    document.body.append(root);
    host.style.cssText = ''; window.dispatchEvent(new Event('resize'));
    await Promise.all([...root.querySelectorAll('img')].map(i => i.decode().catch(() => {})));
    if (toPdf) await window.mo.pdf({ suggested: name });
    else {
      const um = px => Math.round(px * 25400 / 96);
      const err = await window.mo.print({ pageSize: { width: um(first.w), height: um(first.h) }, margins: { marginType: 'none' } });
      if (err) throw new Error(err);
    }
  } catch (e) { window.mo.error('Stampa non riuscita: ' + e.message); }
  finally { root?.remove(); style?.remove(); host.style.cssText = ''; document.body.classList.remove('printing'); window.dispatchEvent(new Event('resize')); busy = false; }
}
