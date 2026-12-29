/* Playwright black-box rubric for CrystalCell Lattice 3D #04014.
   Usage: node 04_rubric/verify_rubric.mjs [--target <html>] [--expect-fail] [--shots]
   strict (default): all checks pass or exit 1. Writes rubric_report.json.
   Analytic expectations are recomputed here independently (tol 0.001). */
import { chromium } from 'playwright-core';
import { readdirSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const args = process.argv.slice(2);
const target = resolve(args.includes('--target') ? args[args.indexOf('--target') + 1]
  : join(root, 'CrystalCell-04014.html'));
const expectFail = args.includes('--expect-fail');
const shots = args.includes('--shots');
const TOL = 0.001;

/* independent analytic expectations */
const aNaCl = 5.64, aZnS = 3.82, cZnS = 6.26;
const APF = {
  cubic: 4 * (4 / 3) * Math.PI * (1.02 ** 3 + 1.81 ** 3) / aNaCl ** 3,
  hex: 2 * (4 / 3) * Math.PI * (1.22 ** 3 + 1.05 ** 3) / ((Math.sqrt(3) / 2) * aZnS ** 2 * cZnS),
};
const PD = {
  cubic: { '100': 4 / aNaCl ** 2, '110': 2 * Math.SQRT2 / aNaCl ** 2, '111': 4 / (Math.sqrt(3) * aNaCl ** 2) },
  hex: {
    '100': 2 / (aZnS * cZnS),
    '110': 4 / (Math.sqrt(3) * aZnS * cZnS),
    '111': (1 / Math.sqrt(4 / aZnS ** 2 + 1 / cZnS ** 2)) / ((Math.sqrt(3) / 2) * aZnS ** 2 * cZnS),
  },
};

/* Locate a Playwright Chromium on Linux or macOS; return undefined to let
   playwright-core resolve its own default browser registry. */
function findChromium() {
  const bases = [process.env.PLAYWRIGHT_BROWSERS_PATH,
    join(homedir(), '.cache', 'ms-playwright'),                 // Linux
    join(homedir(), 'Library', 'Caches', 'ms-playwright'),      // macOS
  ].filter(Boolean);
  const rels = [
    'chrome-linux64/chrome', 'chrome-linux/chrome',
    'chrome-mac/Chromium.app/Contents/MacOS/Chromium',
    'chrome-mac-arm64/Chromium.app/Contents/MacOS/Chromium',
    'chrome-headless-shell-linux64/chrome-headless-shell',
    'chrome-headless-shell-mac-arm64/chrome-headless-shell',
    'chrome-headless-shell-mac/chrome-headless-shell',
    'chrome-linux/headless_shell', 'chrome-mac/headless_shell',
  ];
  const ver = d => Number((d.match(/-(\d+)$/) || [])[1] || 0);
  for (const base of bases) {
    if (!existsSync(base)) continue;
    const dirs = readdirSync(base).filter(x => x.startsWith('chromium'))
      .sort((x, y) => (y.includes('headless') - x.includes('headless')) || ver(y) - ver(x)); // headless shell first: fastest under software GL
    for (const d of dirs) for (const rel of rels) {
      const p = join(base, d, rel);
      if (existsSync(p)) return p;
    }
  }
  return undefined; // playwright-core default resolution
}

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok, detail: String(detail) });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
const near = (x, y) => Math.abs(Number(x) - y) < TOL;

const chromiumPath = findChromium();
const browser = await chromium.launch({
  ...(chromiumPath ? { executablePath: chromiumPath } : {}),
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader'],
});
const external = [], consoleErrors = [];
async function newPage(viewport, opts = {}) {
  const ctx = await browser.newContext({ viewport, ...opts });
  const page = await ctx.newPage();
  page.setDefaultTimeout(expectFail ? 1200 : 20000);
  page.on('request', req => {
    const u = req.url();
    if (!u.startsWith('file://') && !u.startsWith('data:') && !u.startsWith('blob:')) external.push(u);
  });
  page.on('pageerror', e => consoleErrors.push('pageerror: ' + String(e).slice(0, 160)));
  page.on('console', m => { if (m.type() === 'error') consoleErrors.push('console: ' + m.text().slice(0, 160)); });
  return page;
}
const shotDir = join(here, 'screenshots');
mkdirSync(shotDir, { recursive: true });
async function shot(page, name) {
  if (!shots) return;
  await page.screenshot({ path: join(shotDir, name) }); // screenshots stay in 04_rubric/
}

const page = await newPage({ width: 1440, height: 900 });
await page.goto(pathToFileURL(target).href);
await page.waitForTimeout(1100);
const app = () => page.evaluate(() => ({ ...(document.getElementById('app')?.dataset || {}) }));
async function canvasSig(p = page) {
  return p.evaluate(() => {
    const c = document.querySelector('#gl canvas');
    if (!c) return { mean: 0, sd: 0, rgb: [0, 0, 0] };
    const t = document.createElement('canvas'); t.width = 64; t.height = 64;
    const g = t.getContext('2d'); g.drawImage(c, 0, 0, 64, 64);
    const d = g.getImageData(0, 0, 64, 64).data;
    let sum = 0, sq = 0, n = 0; const ch = [0, 0, 0];
    for (let i = 0; i < d.length; i += 16) {
      const v = d[i] + d[i + 1] + d[i + 2]; sum += v; sq += v * v; n++;
      ch[0] += d[i]; ch[1] += d[i + 1]; ch[2] += d[i + 2];
    }
    const mean = sum / n;
    return { mean: Math.round(mean), sd: Math.round(Math.sqrt(Math.max(0, sq / n - mean * mean))),
             rgb: ch.map(v => Math.round(v / n)) };
  }).catch(() => ({ mean: 0, sd: 0, rgb: [0, 0, 0] }));
}
const click = async sel => {
  try { await page.click(sel); } catch (e) { if (!expectFail) throw e; }
  await page.waitForTimeout(expectFail ? 60 : 420);
};

/* AC0 boot */
let d = (await app().catch(() => null)) || {};
check('AC0 boots cubic NaCl 2x2x2 (default)', d?.system === 'cubic-nacl' && d?.supercell === '2', JSON.stringify(d));
const sig0 = await canvasSig();
check('AC0 canvas non-blank 3D', sig0 && sig0.sd > 25, JSON.stringify(sig0));
const overflow1440 = await page.evaluate(() =>
  document.documentElement.scrollWidth - document.documentElement.clientWidth);
check('AC0 1440x900 no horizontal overflow', overflow1440 <= 1, overflow1440);
await shot(page, 'desktop1440-cubic-111.png');

/* AC4 analytic metrics, cubic (111) default */
check('AC4 coordination = 6', d.coordination === '6', d.coordination);
check('AC4 packing density analytic (<0.001)', near(d.packing, APF.cubic), `${d.packing} vs ${APF.cubic.toFixed(6)}`);
check('AC3 (111) planar density analytic (<0.001)', near(d.planarDensity, PD.cubic['111']),
  `${d.planarDensity} vs ${PD.cubic['111'].toFixed(6)}`);
check('AC3 (111) offset = 2 = n (through axis intercepts)', near(d.planeOffset, 2), d.planeOffset);
check('AC3 (111) section atoms = 12 in 2x2x2', d.sectionCount === '12', d.sectionCount);
check('AC2 default instance count = basis*2^3 = 64', d.instanceCount === '64' && d.basisCount === '8', d.instanceCount);

/* AC5 rotation play/pause */
if (d.rotating !== 'true') await click('[data-testid=rotate-toggle]');
await sleep(700);
const a1 = parseFloat((await app()).angle);
await sleep(800);
const a2 = parseFloat((await app()).angle);
check('AC5 auto-rotate advances', a2 > a1 + 0.05, `${a1} -> ${a2}`);
await click('[data-testid=rotate-toggle]');
await sleep(300);
const a3 = parseFloat((await app()).angle);
await sleep(800);
const a4 = parseFloat((await app()).angle);
check('AC5 pause freezes angle', Math.abs(a4 - a3) < 0.001, `${a3} -> ${a4}`);

/* AC4 probe central cation: 6 neighbours, 2.82 */
await click('[data-testid=probe-center]');
d = await app();
const info = await page.textContent('[data-testid=info-body]').catch(() => '');
check('AC4 probe Na+ with 6 neighbours', d.selected === 'Na' && d.neighbors === '6', `${d.selected}/${d.neighbors}`);
check('AC4 probe info bond 2.82 Å', /2\.82/.test(info || ''), (info || '').slice(0, 80));
await shot(page, 'desktop1440-cubic-probe.png');

/* AC2 supercell instance multiplication */
await click('[data-testid=super-1]');
d = await app();
check('AC2 1x1x1 instances = 8*1^3 = 8', d.instanceCount === '8', d.instanceCount);
check('AC2 supercell keeps selection', d.selected === 'Na', d.selected);
check('AC3 (111) offset scales to 1', near(d.planeOffset, 1), d.planeOffset);
await click('[data-testid=super-2]');
await shot(page, 'desktop1440-cubic-super2.png');
await click('[data-testid=super-3]');
d = await app();
check('AC2 3x3x3 instances = 8*3^3 = 216', d.instanceCount === '216', d.instanceCount);
await shot(page, 'desktop1440-cubic-super3.png');
await click('[data-testid=super-1]');

/* AC3 plane switching densities + section counts */
for (const pl of ['100', '110', '111']) {
  await click(`[data-testid=plane-${pl}]`);
  d = await app();
  check(`AC3 (${pl}) planar density analytic`, near(d.planarDensity, PD.cubic[pl]),
    `${d.planarDensity} vs ${PD.cubic[pl].toFixed(6)}`);
  check(`AC3 (${pl}) section atoms > 0`, Number(d.sectionCount) > 0, d.sectionCount);
}
await shot(page, 'desktop1440-cubic-111b.png');

/* AC4 polyhedron + cell toggles change pixels */
const sigPolyOn = await canvasSig();
await click('[data-testid=poly-toggle]');
d = await app();
const sigPolyOff = await canvasSig();
check('AC4 polyhedron toggle state', d.polyhedron === 'off', d.polyhedron);
check('AC4 polyhedron toggle changes pixels',
  Math.abs(sigPolyOn.mean - sigPolyOff.mean) + Math.abs(sigPolyOn.sd - sigPolyOff.sd) > 0,
  JSON.stringify({ sigPolyOn, sigPolyOff }));
await click('[data-testid=poly-toggle]');
await click('[data-testid=cell-toggle]');
d = await app();
check('AC2 cell frame toggle', d.cell === 'off', d.cell);
await click('[data-testid=cell-toggle]');

/* AC5 representation preserves state */
await click('[data-testid=repr-spacefill]');
d = await app();
check('AC5 space-filling preserves system/selection/plane',
  d.representation === 'spacefill' && d.system === 'cubic-nacl' && d.selected === 'Na' && d.plane === '111',
  JSON.stringify({ r: d.representation, s: d.selected, p: d.plane }));
await shot(page, 'desktop1440-cubic-spacefill.png');
await click('[data-testid=repr-ballstick]');

/* AC1 hexagonal switch */
const sigCubic = await canvasSig();
await click('[data-testid=sys-hex]');
await page.waitForTimeout(300);
d = await app();
const sigHex = await canvasSig();
check('AC1 hexagonal system state', d.system === 'hex-wurtzite', d.system);
check('AC1 hex looks different from cubic',
  Math.abs(sigCubic.mean - sigHex.mean) + Math.abs(sigCubic.sd - sigHex.sd) +
  sigCubic.rgb.reduce((s2, v, i) => s2 + Math.abs(v - sigHex.rgb[i]), 0) > 8,
  JSON.stringify({ sigCubic, sigHex }));
check('AC4 hex coordination = 4', d.coordination === '4', d.coordination);
check('AC4 hex packing analytic (<0.001)', near(d.packing, APF.hex), `${d.packing} vs ${APF.hex.toFixed(6)}`);
check('AC2 hex instances = 4*1^3', d.instanceCount === '4', d.instanceCount);
await click('[data-testid=probe-center]');
d = await app();
const infoHex = await page.textContent('[data-testid=info-body]').catch(() => '');
check('AC4 probe Zn2+ with 4 neighbours / 2.34 Å',
  d.selected === 'Zn' && d.neighbors === '4' && /2\.34/.test(infoHex || ''),
  `${d.selected}/${d.neighbors} ${(infoHex || '').slice(0, 60)}`);
await shot(page, 'desktop1440-hex-111.png');
for (const pl of ['100', '110', '111']) {
  await click(`[data-testid=plane-${pl}]`);
  d = await app();
  check(`AC3 hex (${pl}) planar density analytic`, near(d.planarDensity, PD.hex[pl]),
    `${d.planarDensity} vs ${PD.hex[pl].toFixed(6)}`);
  check(`AC3 hex (${pl}) section atoms > 0`, Number(d.sectionCount) > 0, d.sectionCount);
}
await click('[data-testid=super-2]');
d = await app();
check('AC2 hex 2x2x2 instances = 4*8 = 32', d.instanceCount === '32', d.instanceCount);
await shot(page, 'desktop1440-hex-super2.png');

/* AC5 bilingual preserves state */
const before = await app();
await click('[data-testid=lang-toggle]');
d = await app();
const bodyText = await page.textContent('body');
check('AC5 EN renders English', d.lang === 'en' && /Coordination|Packing/.test(bodyText || ''));
check('AC5 EN preserves system/supercell/selection',
  d.system === before.system && d.supercell === before.supercell && d.selected === before.selected,
  `${before.system}/${before.supercell}/${before.selected} -> ${d.system}/${d.supercell}/${d.selected}`);
await shot(page, 'desktop1440-hex-en.png');

/* AC1 canvas click picks atom */
await click('[data-testid=probe-clear]');
const box = await page.locator('#gl').boundingBox().catch(() => null);
let picked = false;
outer: for (const fy of box ? [0.36, 0.44, 0.52, 0.60] : []) {
  for (const fx of [0.34, 0.44, 0.54, 0.64]) {
    await page.mouse.click(box.x + box.width * fx, box.y + box.height * fy);
    await sleep(180);
    if ((await app()).selected !== 'none') { picked = true; break outer; }
  }
}
check('AC1 clicking canvas atom selects it', picked);

/* 1280x720 no overlap/overflow */
const p720 = await newPage({ width: 1280, height: 720 });
await p720.goto(pathToFileURL(target).href);
await p720.waitForTimeout(1000);
const layout720 = await p720.evaluate(() => {
  const ov = document.documentElement.scrollWidth - document.documentElement.clientWidth;
  const stage = document.querySelector('.stage')?.getBoundingClientRect();
  const panel = document.querySelector('.panel')?.getBoundingClientRect();
  const overlap = stage && panel ? !(stage.left >= panel.right - 1 || panel.left >= stage.right - 1) : true;
  return { ov, overlap, stageH: stage ? Math.round(stage.height) : 0 };
});
check('AC0 1280x720 no overflow / panel-stage overlap',
  layout720.ov <= 1 && !layout720.overlap && layout720.stageH > 300, JSON.stringify(layout720));
await shot(p720, 'desktop1280x720.png');

/* mobile 390 */
const mp = await newPage({ width: 390, height: 844 }, { isMobile: true, hasTouch: true });
await mp.goto(pathToFileURL(target).href);
await mp.waitForTimeout(1000);
const mob = await mp.evaluate(() => ({
  overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  canvas: !!document.querySelector('#gl canvas'),
  system: document.getElementById('app')?.dataset.system,
}));
check('AC5 mobile 390 no overflow, canvas present', mob.overflow <= 1 && mob.canvas, JSON.stringify(mob));
await shot(mp, 'mobile390-cubic.png');
await mp.tap('[data-testid=sys-hex]').catch(() => mp.click('[data-testid=sys-hex]').catch(() => {}));
await mp.waitForTimeout(600);
const msys = await mp.evaluate(() => document.getElementById('app')?.dataset.system);
check('AC5 mobile system switch works', msys === 'hex-wurtzite', msys);
await shot(mp, 'mobile390-hex.png');

check('OFFLINE zero external requests', external.length === 0, external.slice(0, 3).join(', '));
check('console/pageerror = 0', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));

await browser.close();
const failed = results.filter(r => !r.ok);
const report = {
  target: relative(root, target).split(sep).join('/'), // package-relative, no local paths
  mode: expectFail ? 'baseline-expect-fail' : 'strict',
  passed: results.length - failed.length, total: results.length,
  externalRequests: external, consoleErrors, results,
  generatedAt: new Date().toISOString(),
};
writeFileSync(join(here, expectFail ? 'rubric_report_baseline.json' : 'rubric_report.json'),
  JSON.stringify(report, null, 2));
console.log(`\n${report.passed}/${report.total} checks passed (${report.mode})`);
if (expectFail) {
  if (failed.length === 0) { console.error('ERROR: baseline unexpectedly passed'); process.exit(1); }
  console.log(`baseline fails as expected (${failed.length} failures)`);
  process.exit(0);
}
process.exit(failed.length ? 1 : 0);
