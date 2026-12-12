// Copies the browser files the app loads from node_modules into web/, so the app works offline.
// Run after changing these packages: npm run vendor
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), nm = p => path.join(root, 'node_modules', p), web = p => path.join(root, 'web', p);
const files = [
  ['@capacitor/core/dist/capacitor.js', 'capacitor.js'],
  ['tesseract.js/dist/tesseract.min.js', 'vendor/ocr/tesseract.min.js'],
  ['tesseract.js/dist/worker.min.js', 'vendor/ocr/worker.min.js'],
  ['tesseract.js-core/tesseract-core-simd-lstm.js', 'vendor/ocr/tesseract-core-simd-lstm.js'],
  ['tesseract.js-core/tesseract-core-simd-lstm.wasm', 'vendor/ocr/tesseract-core-simd-lstm.wasm'],
  ['@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', 'vendor/ocr/lang/eng.traineddata.gz'],
  ['tesseract.js/LICENSE.md', 'vendor/ocr/LICENSE-tesseract.js.md'],
  ['pdfjs-dist/legacy/build/pdf.min.mjs', 'vendor/pdf/pdf.min.mjs'],
  ['pdfjs-dist/legacy/build/pdf.worker.min.mjs', 'vendor/pdf/pdf.worker.min.mjs'],
  ['pdfjs-dist/LICENSE', 'vendor/pdf/LICENSE']
];
for (const [from, to] of files) {
  fs.mkdirSync(path.dirname(web(to)), {recursive:true});
  fs.copyFileSync(nm(from), web(to));
  console.log(to, (fs.statSync(web(to)).size / 1048576).toFixed(2) + ' MB');
}
