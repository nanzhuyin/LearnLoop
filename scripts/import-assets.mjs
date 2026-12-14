import { cp, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';

const files = [
  ['tesseract.js/dist/worker.min.js', 'ocr/worker.min.js'],
  ['tesseract.js/LICENSE.md', 'licenses/tesseract-js.txt'],
  ['tesseract.js-core/LICENSE', 'licenses/tesseract-core.txt'],
  ['tesseract.js-core/tesseract-core-lstm.wasm.js', 'ocr/core/tesseract-core-lstm.wasm.js'],
  ['tesseract.js-core/tesseract-core-simd-lstm.wasm.js', 'ocr/core/tesseract-core-simd-lstm.wasm.js'],
  ['pdfjs-dist/LICENSE', 'licenses/pdfjs.txt'],
  ['pdfjs-dist/cmaps', 'pdf/cmaps'],
  ['pdfjs-dist/standard_fonts', 'pdf/standard_fonts'],
  ['pdfjs-dist/wasm', 'pdf/wasm'],
  ['pdfjs-dist/iccs', 'pdf/iccs'],
];
for (const language of ['eng', 'chi_sim', 'chi_tra']) {
  files.push([`@tesseract.js-data/${language}/4.0.0_best_int/${language}.traineddata.gz`, `ocr/lang/${language}.traineddata.gz`]);
}
for (const [source, target] of files) {
  const destination = 'runtime/import/' + target;
  await mkdir(dirname(destination), { recursive: true });
  await cp('node_modules/' + source, destination, { recursive: true });
}
