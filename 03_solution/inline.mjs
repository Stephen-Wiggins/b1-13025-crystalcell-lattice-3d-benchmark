/* Inline Vite dist assets into one offline HTML at the package root. */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const dist = join(here, 'dist');
let html = readFileSync(join(dist, 'index.html'), 'utf8');
for (const file of readdirSync(join(dist, 'assets'))) {
  const content = readFileSync(join(dist, 'assets', file), 'utf8');
  if (file.endsWith('.js')) {
    const safe = content.replaceAll('</script', '<\\/script');
    html = html.replace(new RegExp(`<script[^>]*src="[^"]*${file}"[^>]*></script>`),
      () => `<script type="module">\n${safe}\n</script>`);
  } else if (file.endsWith('.css')) {
    html = html.replace(new RegExp(`<link[^>]*href="[^"]*${file}"[^>]*>`),
      () => `<style>\n${content}\n</style>`);
  }
}
if (/(src|href)="(?!data:|#)[^"]*\.(js|css)"/.test(html))
  throw new Error('external asset reference remains after inlining');
writeFileSync(join(here, '..', 'CrystalCell-04014.html'), html); // root only, no duplicate copy
console.log('inlined single-file HTML:', html.length, 'bytes');
