import * as esbuild from 'esbuild';
import fs from 'fs';
fs.mkdirSync('src/out', { recursive: true });
const html = (n, css) => `<!doctype html><html lang="it"><head><meta charset="utf-8"><title>MyOffice</title>
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'wasm-unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data: blob:; connect-src 'self' data: blob:; worker-src 'self' blob:; frame-src blob:">
${css ? `<link rel="stylesheet" href="${n}.css">` : ''}</head><body><div id="root"></div><script type="module" src="${n}.js"></script></body></html>`;
const entries = process.argv.slice(2);
for (const n of entries) {
  const src = ['jsx', 'js'].map(x => `src/${n}.${x}`).find(fs.existsSync);
  await esbuild.build({ entryPoints: [src], bundle: true, format: 'esm', splitting: true, outdir: 'src/out', minify: true, logLevel: 'warning',
    jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' }, chunkNames: n + '-[name]-[hash]', assetNames: '[name]-[hash]',
    loader: { '.ttf': 'file', '.otf': 'file', '.woff': 'file', '.woff2': 'file', '.wasm': 'file', '.svg': 'dataurl', '.png': 'dataurl' } });
  fs.writeFileSync(`src/out/${n}.html`, html(n, fs.existsSync(`src/out/${n}.css`)));
}
