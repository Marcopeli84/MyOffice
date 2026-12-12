import './home.css';
const root = document.getElementById('root');
root.innerHTML = `<main><h1>MyOffice</h1><p>Cosa vuoi fare?</p><div class="cards">
<button data-a="docs"><b>Nuovo documento</b><span>Lettere e preventivi (.docx)</span></button>
<button data-a="sheets"><b>Nuovo foglio di calcolo</b><span>Tabelle, ordini, formule (.xlsx)</span></button>
<button data-a="open"><b>Apri un file</b><span>.docx · .doc · .odt · .rtf · .xlsx · .xls · .ods · .csv</span></button></div></main>`;
root.addEventListener('click', e => { const a = e.target.closest('button')?.dataset.a; if (a === 'open') mo.openDialog(); else if (a) mo.newDoc(a); });
