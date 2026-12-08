// Na publicação (Vercel), junta o código do site num só ficheiro, comprimido e baralhado:
// carrega mais depressa em 3G e é muito mais difícil de copiar e perceber.
// Só corre na Vercel (VERCEL=1) ou com MINIFICAR=1, para nunca estragar os ficheiros originais no teu computador.
import { build } from 'esbuild';

if (!process.env.VERCEL && !process.env.MINIFICAR && !process.env.WORKERS_CI) {
  console.log('Minificação saltada (só corre na publicação).');
  process.exit(0);
}
const comum = { minify: true, allowOverwrite: true, legalComments: 'none', logLevel: 'warning' };
await build({
  ...comum,
  entryPoints: ['public/app.js'],
  outfile: 'public/app.js',
  bundle: true,
  format: 'esm',
  external: ['/vendor/*'],
  target: 'es2020',
});
await build({ ...comum, entryPoints: ['public/estilo.css'], outfile: 'public/estilo.css', target: ['chrome80', 'safari14'] });
console.log('Código do site comprimido e baralhado.');
