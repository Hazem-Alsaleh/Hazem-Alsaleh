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
  ['tesseract.js/LICENSE.md', 'vendor/ocr/LICENSE-tesseract.js.md'],
  ['../scripts/ocr-worker.js', 'vendor/ocr/ocr-worker.js'],
  ['pdfjs-dist/legacy/build/pdf.min.mjs', 'vendor/pdf/pdf.min.mjs'],
  ['pdfjs-dist/legacy/build/pdf.worker.min.mjs', 'vendor/pdf/pdf.worker.min.mjs'],
  ['pdfjs-dist/LICENSE', 'vendor/pdf/LICENSE']
];
for (const [from, to] of files) {
  fs.mkdirSync(path.dirname(web(to)), {recursive:true});
  fs.copyFileSync(nm(from), web(to));
  console.log(to, (fs.statSync(web(to)).size / 1048576).toFixed(2) + ' MB');
}
// The English OCR model as a script (base64 of the .gz): served like any .js file, read by web/ocr-worker.js.
{
  const to = 'vendor/ocr/lang/eng.traineddata.js';
  const gz = fs.readFileSync(nm('@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz'));
  fs.mkdirSync(path.dirname(web(to)), {recursive:true});
  fs.writeFileSync(web(to), '// Tesseract English model (4.0.0_best_int, Apache-2.0), gzip + base64\nself.SALATI_OCR_ENG="' + gz.toString('base64') + '";\n');
  fs.rmSync(web('vendor/ocr/lang/eng.traineddata.gz'), {force:true});
  console.log(to, (fs.statSync(web(to)).size / 1048576).toFixed(2) + ' MB');
}
