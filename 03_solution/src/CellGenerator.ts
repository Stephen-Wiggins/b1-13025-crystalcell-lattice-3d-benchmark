/* CellGenerator — crystal geometry + analytic metrics for CrystalCell #04014.
 *
 * Single data source: lattice constants, basis, radii and coordination are
 * imported from ../../02_inputs/crystals_synth_13025.json (no duplicated
 * numbers in code); only visual constants (colours, ball radii) live here.
 * Two systems (textbook lattice constants, synthetic teaching dataset):
 *   cubic-nacl    rock salt, a = 5.64 Å, 8-atom basis, Na+ octahedral CN=6
 *   hex-wurtzite  ZnS, a = 3.82 Å, c = 6.26 Å, u = 3/8, 4-atom basis, Zn2+ tetrahedral CN=4
 *
 * Supercell: atoms are generated per unit cell with fractional coords in
 * [0,1), replicated n x n x n, so instanceCount === basisCount * n^3 exactly.
 *
 * Analytic metrics (verifier recomputes these independently, tol 0.001):
 *   Packing density (APF)
 *     NaCl: 4*(4/3*pi*(rNa^3 + rCl^3)) / a^3            r = 1.02 / 1.81 Å (ionic)
 *     ZnS : 2*(4/3*pi*(rZn^3 + rS^3)) / ((sqrt3/2) a^2 c) r = 1.22 / 1.05 Å (covalent)
 *   Planar atomic density of the section plane (atoms/Å^2)
 *     NaCl (100) 4/a^2 · (110) 2*sqrt2/a^2 · (111) 4/(sqrt3*a^2)
 *       (ion density 8/a^3 x spacing between successive ion planes)
 *     ZnS  (100) 2/(a*c) · (110) 4/(sqrt3*a*c) · (111) d111/Vcell
 *       (effective atoms per plane mesh / mesh area; (111) mesh holds 1 atom)
 *   Miller plane: h*x + k*y + l*z = offset in fractional supercell coords.
 *     Cubic offsets are n/2, n, n — so (111) passes exactly through the
 *     three axis intercepts (n,0,0), (0,n,0), (0,0,n) of the supercell.
 */

import dataset from '../../02_inputs/crystals_synth_13025.json';

export type SystemId = 'cubic-nacl' | 'hex-wurtzite';
export type PlaneId = '100' | '110' | '111';
export type Vec3 = [number, number, number];

interface DatasetSystem {
  id: SystemId; a_angstrom: number; c_angstrom?: number; u_parameter?: number;
  cation_coordination: number; coordination_geometry: string;
  radii_angstrom: Record<string, number>;
  basis: { element: string; role: 'cation' | 'anion'; frac: number[] }[];
}
const DATASET_SYSTEMS = dataset.systems as unknown as DatasetSystem[];

export interface ElementInfo {
  color: number; rBall: number; rSpace: number; radiusA: number;
}
/* visual constants only; radiusA (Å) comes from the dataset JSON */
const ELEMENT_VISUAL: Record<string, Omit<ElementInfo, 'radiusA'>> = {
  Na: { color: 0x7c5cbf, rBall: 0.30, rSpace: 0.58 },
  Cl: { color: 0x3f9e57, rBall: 0.42, rSpace: 0.80 },
  Zn: { color: 0x16697a, rBall: 0.30, rSpace: 0.60 },
  S:  { color: 0xe0a458, rBall: 0.38, rSpace: 0.72 },
};
const RADII: Record<string, number> =
  Object.assign({}, ...DATASET_SYSTEMS.map(sys => sys.radii_angstrom));
export const ELEMENTS: Record<string, ElementInfo> = Object.fromEntries(
  Object.entries(ELEMENT_VISUAL).map(([el, v]) => [el, { ...v, radiusA: RADII[el] }]));

interface BasisAtom { element: string; role: 'cation' | 'anion'; frac: Vec3 }
export interface SystemDef {
  id: SystemId; a: number; c: number; basis: BasisAtom[];
  cation: string; anion: string; coordination: number;
  bondA: number; geometry: { zh: string; en: string };
}
const GEOMETRY_ZH: Record<string, string> = { octahedral: '八面体', tetrahedral: '四面体' };
function toSystemDef(raw: DatasetSystem): SystemDef {
  const a = raw.a_angstrom, c = raw.c_angstrom ?? a;
  return {
    id: raw.id, a, c,
    cation: raw.basis.find(b => b.role === 'cation')!.element,
    anion: raw.basis.find(b => b.role === 'anion')!.element,
    coordination: raw.cation_coordination,
    /* nearest cation-anion distance: cubic a/2; wurtzite sqrt(a^2/3 + ((1/2-u)c)^2) */
    bondA: raw.id === 'cubic-nacl' ? a / 2
      : Math.sqrt(a ** 2 / 3 + ((0.5 - (raw.u_parameter ?? 0.375)) * c) ** 2),
    geometry: { zh: GEOMETRY_ZH[raw.coordination_geometry], en: raw.coordination_geometry },
    basis: raw.basis.map(b => ({
      element: b.element, role: b.role,
      frac: [b.frac[0], b.frac[1], b.frac[2]] as Vec3,
    })),
  };
}
export const SYSTEMS: Record<SystemId, SystemDef> = Object.fromEntries(
  DATASET_SYSTEMS.map(sys => [sys.id, toSystemDef(sys)])) as Record<SystemId, SystemDef>;

export interface AtomSite {
  id: number; element: string; role: 'cation' | 'anion';
  frac: Vec3;          // global fractional coords, 0..n
  pos: Vec3;           // centred world coords
}
export interface Bond { a: number; b: number; bPos: Vec3 }
export interface CrystalModel {
  system: SystemId; n: number; atoms: AtomSite[];
  bonds: Bond[];   // drawn bonds only (both ends inside the supercell box)
  neighborMap: Map<number, { id: number; pos: Vec3 }[]>; // full periodic coordination
  basisCount: number; instanceCount: number;
  cellVecs: [Vec3, Vec3, Vec3];   // world vectors of one unit cell
  extent: number;                  // approx world size, for camera
}

/** World-space unit-cell vectors. Cubic edge 3.1; hex a=2.35, c scaled by c/a. */
export function cellVectors(system: SystemId): [Vec3, Vec3, Vec3] {
  if (system === 'cubic-nacl') {
    const e = 3.1;
    return [[e, 0, 0], [0, 0, e], [0, e, 0]]; // frac y -> world z, frac z -> world y (up)
  }
  const a = 2.35, c = a * (SYSTEMS[system].c / SYSTEMS[system].a);
  return [
    [a, 0, 0],
    [-a / 2, 0, (a * Math.sqrt(3)) / 2],
    [0, c, 0],
  ];
}

const add = (u: Vec3, v: Vec3): Vec3 => [u[0] + v[0], u[1] + v[1], u[2] + v[2]];
const scale = (u: Vec3, s: number): Vec3 => [u[0] * s, u[1] * s, u[2] * s];
export const fracToWorld = (frac: Vec3, vecs: [Vec3, Vec3, Vec3], n: number): Vec3 => {
  const p = add(add(scale(vecs[0], frac[0]), scale(vecs[1], frac[1])), scale(vecs[2], frac[2]));
  const centre = scale(add(add(vecs[0], vecs[1]), vecs[2]), n / 2);
  return [p[0] - centre[0], p[1] - centre[1], p[2] - centre[2]];
};

const modelCache = new Map<string, CrystalModel>();
export function generate(system: SystemId, n: number): CrystalModel {
  const cacheKey = `${system}/${n}`;
  const cached = modelCache.get(cacheKey);
  if (cached) return cached;
  const model = generateUncached(system, n);
  modelCache.set(cacheKey, model);
  return model;
}
function generateUncached(system: SystemId, n: number): CrystalModel {
  const def = SYSTEMS[system];
  const vecs = cellVectors(system);
  const atoms: AtomSite[] = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) {
    for (const b of def.basis) {
      const frac: Vec3 = [b.frac[0] + i, b.frac[1] + j, b.frac[2] + k];
      atoms.push({
        id: atoms.length, element: b.element, role: b.role, frac,
        pos: fracToWorld(frac, vecs, n),
      });
    }
  }
  // bonds: cation-anion nearest neighbours, including periodic images
  // across the supercell boundary so every atom keeps full coordination.
  const bondWorld = system === 'cubic-nacl' ? 3.1 / 2 : 1.45;
  const tol = bondWorld * 1.18;
  const bonds: Bond[] = [];
  const neighborMap = new Map<number, { id: number; pos: Vec3 }[]>();
  const seenSeg = new Set<string>();
  const translations: Vec3[] = [];
  for (const tx of [-n, 0, n]) for (const ty of [-n, 0, n]) for (const tz of [-n, 0, n])
    translations.push([tx, ty, tz]);
  const offsets = translations.map(tr => ({
    tr,
    off: add(add(scale(vecs[0], tr[0]), scale(vecs[1], tr[1])), scale(vecs[2], tr[2])),
  }));
  for (const A of atoms) for (const B of atoms) {
    if (A.role === B.role) continue;
    for (const { tr, off } of offsets) {
      const bx = B.frac[0] + tr[0], by = B.frac[1] + tr[1], bz = B.frac[2] + tr[2];
      if (Math.abs(bx - A.frac[0]) > 0.75 || Math.abs(by - A.frac[1]) > 0.75 ||
          Math.abs(bz - A.frac[2]) > 0.75) continue;
      const bPos: Vec3 = [B.pos[0] + off[0], B.pos[1] + off[1], B.pos[2] + off[2]];
      const d = Math.hypot(A.pos[0] - bPos[0], A.pos[1] - bPos[1], A.pos[2] - bPos[2]);
      if (d >= tol || d < 0.2) continue;
      const list = neighborMap.get(A.id) ?? [];
      list.push({ id: B.id, pos: bPos });
      neighborMap.set(A.id, list);
      if (bx < -1e-6 || bx > n + 1e-6 || by < -1e-6 || by > n + 1e-6 ||
          bz < -1e-6 || bz > n + 1e-6) continue;
      const key = [A.pos, bPos].map(p => p.map(v => v.toFixed(3)).join(',')).sort().join('|');
      if (seenSeg.has(key)) continue;
      seenSeg.add(key);
      bonds.push({ a: A.id, b: B.id, bPos });
    }
  }
  const extent = Math.max(...vecs.map(v => Math.hypot(...v))) * n;
  return {
    system, n, atoms, bonds, neighborMap,
    basisCount: def.basis.length,
    instanceCount: def.basis.length * n * n * n,
    cellVecs: vecs, extent,
  };
}

export function neighborEntries(model: CrystalModel, id: number): { id: number; pos: Vec3 }[] {
  return model.neighborMap.get(id) ?? [];
}
export function neighborsOf(model: CrystalModel, id: number): number[] {
  return neighborEntries(model, id).map(e => e.id);
}

/** Central cation with full coordination (polyhedron centre / probe default). */
export function centralCation(model: CrystalModel): number {
  let best = 0, bestScore = Infinity;
  for (const a of model.atoms) {
    if (a.role !== 'cation') continue;
    const coord = neighborsOf(model, a.id).length;
    const d = Math.hypot(...a.pos);
    const score = d - coord * 3;
    if (score < bestScore) { bestScore = score; best = a.id; }
  }
  return best;
}

/* ---------------- analytic metrics ---------------- */
export function packingDensity(system: SystemId): number {
  const def = SYSTEMS[system];
  const rc = ELEMENTS[def.cation].radiusA, ra = ELEMENTS[def.anion].radiusA;
  const sphere = (4 / 3) * Math.PI * (rc ** 3 + ra ** 3);
  if (system === 'cubic-nacl') return (4 * sphere) / def.a ** 3;
  const vCell = (Math.sqrt(3) / 2) * def.a ** 2 * def.c;
  return (2 * sphere) / vCell;
}

export function planarDensity(system: SystemId, plane: PlaneId): number {
  const { a, c } = SYSTEMS[system];
  if (system === 'cubic-nacl') {
    if (plane === '100') return 4 / a ** 2;
    if (plane === '110') return (2 * Math.SQRT2) / a ** 2;
    return 4 / (Math.sqrt(3) * a ** 2);
  }
  if (plane === '100') return 2 / (a * c);
  if (plane === '110') return 4 / (Math.sqrt(3) * a * c);
  const d111 = 1 / Math.sqrt(4 / a ** 2 + 1 / c ** 2);
  const vCell = (Math.sqrt(3) / 2) * a ** 2 * c;
  return d111 / vCell;
}

export interface PlaneSection {
  plane: PlaneId; hkl: Vec3; offset: number;
  sectionIds: number[]; polygonFrac: Vec3[]; // ordered, fractional coords
  density: number;
}

export function planeSection(model: CrystalModel, plane: PlaneId): PlaneSection {
  const hkl: Vec3 = plane === '100' ? [1, 0, 0] : plane === '110' ? [1, 1, 0] : [1, 1, 1];
  const n = model.n;
  let offset: number;
  if (model.system === 'cubic-nacl') {
    offset = plane === '100' ? n / 2 : n; // (111): exactly through axis intercepts
  } else {
    // choose the atom plane nearest the centre with the most section atoms
    const centreVal = ((hkl[0] + hkl[1] + hkl[2]) * n) / 2;
    const counts = new Map<number, number>();
    for (const a of model.atoms) {
      const v = Math.round((hkl[0] * a.frac[0] + hkl[1] * a.frac[1] + hkl[2] * a.frac[2]) * 1e6) / 1e6;
      counts.set(v, (counts.get(v) ?? 0) + 1);
    }
    let best = -Infinity;
    offset = centreVal;
    for (const [v, cnt] of counts) {
      const score = cnt * 10 - Math.abs(v - centreVal);
      if (score > best) { best = score; offset = v; }
    }
  }
  const sectionIds = model.atoms
    .filter(a => Math.abs(hkl[0] * a.frac[0] + hkl[1] * a.frac[1] + hkl[2] * a.frac[2] - offset) < 1e-6)
    .map(a => a.id);

  // polygon = plane ∩ supercell box [0,n]^3, via box-edge intersections
  const corners: Vec3[] = [];
  for (const x of [0, n]) for (const y of [0, n]) for (const z of [0, n]) corners.push([x, y, z]);
  const val = (p: Vec3) => hkl[0] * p[0] + hkl[1] * p[1] + hkl[2] * p[2] - offset;
  const pts: Vec3[] = [];
  for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) {
    const A = corners[i], B = corners[j];
    const diff = [0, 1, 2].filter(k => A[k] !== B[k]);
    if (diff.length !== 1) continue; // box edges only
    const va = val(A), vb = val(B);
    if (Math.abs(va) < 1e-9) pts.push(A);
    if (va * vb < 0) {
      const t = va / (va - vb);
      pts.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]);
    }
  }
  // dedupe + order around centroid in world space
  const uniq = [...new Map(pts.map(p => [p.map(v => v.toFixed(6)).join(','), p])).values()];
  const world = uniq.map(p => fracToWorld(p, model.cellVecs, n));
  const cen: Vec3 = [0, 1, 2].map(k => world.reduce((s, p) => s + p[k], 0) / world.length) as Vec3;
  const u0: Vec3 = [world[0][0] - cen[0], world[0][1] - cen[1], world[0][2] - cen[2]];
  const ul = Math.hypot(...u0) || 1;
  const u: Vec3 = scale(u0, 1 / ul);
  // plane normal in world = reciprocal direction; use cross of two in-plane vectors
  const w0: Vec3 = [world[1][0] - cen[0], world[1][1] - cen[1], world[1][2] - cen[2]];
  const nrm: Vec3 = [
    u[1] * w0[2] - u[2] * w0[1],
    u[2] * w0[0] - u[0] * w0[2],
    u[0] * w0[1] - u[1] * w0[0],
  ];
  const nl = Math.hypot(...nrm) || 1;
  const nn = scale(nrm, 1 / nl);
  const v: Vec3 = [
    nn[1] * u[2] - nn[2] * u[1],
    nn[2] * u[0] - nn[0] * u[2],
    nn[0] * u[1] - nn[1] * u[0],
  ];
  const order = uniq.map((p, i) => {
    const d: Vec3 = [world[i][0] - cen[0], world[i][1] - cen[1], world[i][2] - cen[2]];
    return { p, ang: Math.atan2(d[0] * v[0] + d[1] * v[1] + d[2] * v[2],
                                d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) };
  }).sort((a, b) => a.ang - b.ang).map(o => o.p);

  return { plane, hkl, offset, sectionIds, polygonFrac: order, density: planarDensity(model.system, plane) };
}
