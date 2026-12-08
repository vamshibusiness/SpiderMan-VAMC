// Rebuild: node tools/build.mjs   (needs `npm install` once; Lively itself needs none of this)
//  1. js/*.js (ES modules + three.js)  ->  dist/spiderman.bundle.js   (one classic script, works on file://)
//  2. assets/spider-model/spider.glb   ->  js/spider-model-data.js     (base64, no fetch needed)
//  3. assets/@vamshi_krishna_v7.png   ->  js/poster-data.js           (data URI, untainted WebGL texture)
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const p = (...a) => resolve(root, ...a);

writeFileSync(p('js/spider-model-data.js'),
  `window.__SPIDER_GLB_B64="${readFileSync(p('assets/spider-model/spider.glb')).toString('base64')}";\n`);
writeFileSync(p('js/poster-data.js'),
  `window.__POSTER_DATA_URI="data:image/png;base64,${readFileSync(p('assets/@vamshi_krishna_v7.png')).toString('base64')}";\n`);

await build({
  entryPoints: [p('js/main.js')], bundle: true, minify: true, format: 'iife',
  target: ['chrome100'], outfile: p('dist/spiderman.bundle.js'), legalComments: 'none', logLevel: 'info',
});
