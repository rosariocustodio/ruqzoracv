// Copia as bibliotecas do navegador (PDF, Word, criação de PDF) para public/vendor.
// Corre automaticamente no Netlify antes de publicar (ver netlify.toml).
import { cpSync, mkdirSync } from 'node:fs';

const destino = 'public/vendor';
mkdirSync(destino, { recursive: true });
const ficheiros = {
  'html2canvas/dist/html2canvas.min.js': 'html2canvas.min.js',
  'jspdf/dist/jspdf.umd.min.js': 'jspdf.umd.min.js',
  'mammoth/mammoth.browser.min.js': 'mammoth.browser.min.js',
  // versão "legacy" do pdf.js: funciona em telemóveis Android mais antigos
  'pdfjs-dist/legacy/build/pdf.min.mjs': 'pdf.min.mjs',
  'pdfjs-dist/legacy/build/pdf.worker.min.mjs': 'pdf.worker.min.mjs',
};
for (const [origem, nome] of Object.entries(ficheiros)) {
  cpSync(`node_modules/${origem}`, `${destino}/${nome}`);
}
console.log('Bibliotecas copiadas para', destino);
