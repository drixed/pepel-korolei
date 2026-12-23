// Сборка в один автономный HTML-файл: node build.mjs
import { build } from 'esbuild'; import fs from 'node:fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2022', write: false, loader: { '.css': 'empty' }, logLevel: 'info' });
const font = (fam, w, f, u) => `@font-face{font-family:'${fam}';font-weight:${w};src:url(data:font/woff2;base64,${fs.readFileSync(`node_modules/@fontsource/${f}`).toString('base64')}) format('woff2');unicode-range:${u}}`;
const CY = 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116', LA = 'U+0000-00FF,U+2000-206F,U+2212'; let ff = '';
for (const [s, u] of [['cyrillic', CY], ['latin', LA]]) { for (const w of [400, 700]) ff += font('Alegreya SC', w, `alegreya-sc/files/alegreya-sc-${s}-${w}-normal.woff2`, u); ff += font('Cormorant SC', 700, `cormorant-sc/files/cormorant-sc-${s}-700-normal.woff2`, u); }
const js = r.outputFiles[0].text.replaceAll('</script', '<\\/script');
const h = fs.readFileSync('src/index.html', 'utf8').replace('/*CSS*/', () => ff + fs.readFileSync('src/style.css', 'utf8')).replace('/*JS*/', () => js);
fs.writeFileSync('pepel-korolei.html', h); fs.mkdirSync('docs', { recursive: true }); fs.writeFileSync('docs/index.html', h); console.log('pepel-korolei.html', (h.length / 1e6).toFixed(2), 'МБ');
