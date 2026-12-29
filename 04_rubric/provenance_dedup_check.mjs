/* Provenance + dedup check for CrystalCell #04014.
   - Whole-package duplicate scan: SHA-256 of every non-image file
     (excluding node_modules/ and dist/ at any depth); any duplicate
     hash group fails the check. Images are excluded because rubric
     screenshots may legitimately repeat; the deliverable HTML must
     exist exactly once (root copy only).
   - Input assets unique, deliverable HTML has no external refs,
     license/provenance docs present incl. the explicit AI-use clause.
   All paths in the report are package-relative. */
import { readFileSync, existsSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const rel = p => relative(root, p).split(sep).join('/');
const sha = p => createHash('sha256').update(readFileSync(p)).digest('hex');

const SKIP_DIRS = new Set(['node_modules', 'dist', '.git']);
const IMAGE_EXT = /\.(png|jpe?g|gif|webp|svg|ico|bmp|avif)$/i;
function walk(dir) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) out.push(...walk(join(dir, e.name))); }
    else if (e.isFile()) out.push(join(dir, e.name));
  }
  return out;
}
const scanned = walk(root).filter(p => !IMAGE_EXT.test(p));
const byHash = new Map();
for (const p of scanned) {
  const h = sha(p);
  byHash.set(h, [...(byHash.get(h) || []), rel(p)]);
}
const duplicateGroups = [...byHash.entries()]
  .filter(([, files]) => files.length > 1)
  .map(([sha256, files]) => ({ sha256, files: files.sort() }));

const inputs = readdirSync(join(root, '02_inputs')).sort()
  .map(f => join(root, '02_inputs', f));
const inputHashes = inputs.map(p => ({ file: rel(p), sha256: sha(p) }));
const uniqueInputs = new Set(inputHashes.map(h => h.sha256)).size === inputHashes.length;

const html = readFileSync(join(root, 'CrystalCell-04014.html'), 'utf8');
const externalRefs = [...html.matchAll(/(?:src|href)="(https?:)?\/\/[^"]+"/g)].map(m => m[0]);
const docs = ['LICENSE', 'PROVENANCE_AND_LICENSE.md', 'SETUP_ENV.md', 'README.md']
  .map(f => ({ file: f, present: existsSync(join(root, f)) }));
const provText = readFileSync(join(root, 'PROVENANCE_AND_LICENSE.md'), 'utf8');
const aiUseClause = /AI 模型训练/.test(provText) && /AI model training/i.test(provText);

const ok = duplicateGroups.length === 0 && uniqueInputs &&
  externalRefs.length === 0 && docs.every(d => d.present) && aiUseClause;
const report = {
  ok,
  scannedNonImageFiles: scanned.length,
  duplicateGroups,
  inputs: inputHashes, uniqueInputs,
  externalRefs, docs, aiUseClause,
  generatedAt: new Date().toISOString(),
};
writeFileSync(join(here, 'provenance_report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
process.exit(ok ? 0 : 1);
