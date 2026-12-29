/* CrystalScene3D — Three.js renderer for CrystalCell #04014.
 * Atoms and bonds are InstancedMesh (instanceCount = basis * n^3).
 * No shadow maps (fake ground ellipse) so headless/software GL stays fast.
 */
import * as THREE from 'three';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';
import {
  CrystalModel, PlaneSection, ELEMENTS, fracToWorld, neighborsOf, neighborEntries, centralCation, Vec3,
} from './CellGenerator';

export interface SceneState {
  model: CrystalModel;
  section: PlaneSection;
  selectedId: number | null;
  representation: 'ballstick' | 'spacefill';
  cellFrame: boolean;
  polyhedron: boolean;
  rotating: boolean;
}

export class CrystalScene3D {
  angle = 0.6;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private world = new THREE.Group();
  private modelGroup: THREE.Group | null = null;
  private atomMesh: THREE.InstancedMesh | null = null;
  private state: SceneState | null = null;
  private theta = 0.7; private phi = 1.05; private radius = 11;
  private raf = 0; private lastTs = performance.now();
  private ro: ResizeObserver;
  private ray = new THREE.Raycaster();
  private pointers = new Map<number, [number, number]>();
  private dragging = false; private moved = 0;
  private lastX = 0; private lastY = 0; private pinch = 0;
  onPick: (atomId: number) => void = () => {};
  onAngle: (angle: number) => void = () => {};

  constructor(private holder: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    holder.appendChild(this.renderer.domElement);
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 120);
    this.scene.add(new THREE.HemisphereLight(0xfff6e0, 0x8a7a5c, 1.15));
    const sun = new THREE.DirectionalLight(0xffffff, 2.0);
    sun.position.set(6, 10, 7); this.scene.add(sun);
    const rim = new THREE.DirectionalLight(0xbfd9ff, 0.65);
    rim.position.set(-8, 3, -6); this.scene.add(rim);
    const grid = new THREE.GridHelper(18, 18, 0xc9b48a, 0xdfd2b2);
    grid.position.y = -3.6;
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.45;
    this.scene.add(grid);
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(3.4, 40),
      new THREE.MeshBasicMaterial({ color: 0x6b5322, transparent: true, opacity: 0.13, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = -3.59;
    this.scene.add(shadow);
    this.scene.add(this.world);
    this.bindPointer();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(holder);
    this.resize(); this.placeCamera();
    const tick = (ts: number) => {
      this.raf = requestAnimationFrame(tick);
      const dt = Math.min((ts - this.lastTs) / 1000, 0.25); // cap tab-hidden jumps; slow software GL still rotates in real time
      this.lastTs = ts;
      if (this.state?.rotating) {
        this.angle += dt * 0.45;
        this.onAngle(this.angle);
      }
      this.world.rotation.y = this.angle;
      this.renderer.render(this.scene, this.camera);
    };
    this.raf = requestAnimationFrame(tick);
  }

  dispose() { cancelAnimationFrame(this.raf); this.ro.disconnect(); this.renderer.dispose(); }

  private resize() {
    const w = this.holder.clientWidth || 600, h = this.holder.clientHeight || 480;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.fov = this.camera.aspect < 1 ? 48 : 42;
    this.camera.updateProjectionMatrix();
  }
  private placeCamera() {
    this.camera.position.set(
      this.radius * Math.sin(this.phi) * Math.sin(this.theta),
      this.radius * Math.cos(this.phi),
      this.radius * Math.sin(this.phi) * Math.cos(this.theta));
    this.camera.lookAt(0, 0, 0);
  }

  setState(state: SceneState) {
    const prevKey = this.state
      ? `${this.state.model.system}/${this.state.model.n}` : '';
    const key = `${state.model.system}/${state.model.n}`;
    this.state = state;
    if (key !== prevKey) {
      this.radius = 8.8 + state.model.extent * 1.16; // default 2x2x2 framed clear of overlays
      this.placeCamera();
    }
    this.rebuild();
  }

  private rebuild() {
    const st = this.state!;
    const { model, section } = st;
    if (this.modelGroup) {
      this.world.remove(this.modelGroup);
      this.modelGroup.traverse(o => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
      });
    }
    const g = new THREE.Group();
    const sectionSet = new Set(section.sectionIds);
    const sel = st.selectedId;
    const nbs = sel == null ? [] : neighborsOf(model, sel);

    /* atoms — InstancedMesh, count = basis * n^3 */
    const sphere = new THREE.SphereGeometry(1, 26, 18);
    const atomMat = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.08 });
    const atoms = new THREE.InstancedMesh(sphere, atomMat, model.instanceCount);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(),
      pos = new THREE.Vector3(), scl = new THREE.Vector3(), col = new THREE.Color();
    model.atoms.forEach((a, i) => {
      const base = st.representation === 'spacefill'
        ? ELEMENTS[a.element].rSpace : ELEMENTS[a.element].rBall;
      const boost = a.id === sel ? 1.3 : nbs.includes(a.id) ? 1.18 : sectionSet.has(a.id) ? 1.18 : 1;
      pos.set(...a.pos); scl.setScalar(base * boost);
      m4.compose(pos, q, scl);
      atoms.setMatrixAt(i, m4);
      if (a.id === sel) col.set(0xf2761b);
      else if (nbs.includes(a.id)) col.set(0xffc94d);
      else if (sectionSet.has(a.id)) col.set(ELEMENTS[a.element].color).lerp(new THREE.Color(0xffffff), 0.30);
      else col.set(ELEMENTS[a.element].color);
      atoms.setColorAt(i, col);
    });
    atoms.instanceMatrix.needsUpdate = true;
    if (atoms.instanceColor) atoms.instanceColor.needsUpdate = true;
    g.add(atoms);
    this.atomMesh = atoms;

    /* bonds — InstancedMesh cylinders */
    if (st.representation === 'ballstick' && model.bonds.length) {
      const cyl = new THREE.CylinderGeometry(1, 1, 1, 10, 1);
      const bondMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 });
      const bonds = new THREE.InstancedMesh(cyl, bondMat, model.bonds.length);
      const up = new THREE.Vector3(0, 1, 0);
      model.bonds.forEach((bond, i) => {
        const ai = bond.a, bi = bond.b;
        const A = new THREE.Vector3(...model.atoms[ai].pos);
        const B = new THREE.Vector3(...bond.bPos);
        const dir = B.clone().sub(A); const len = dir.length();
        const hot = sel != null && (ai === sel || bi === sel);
        const thick = hot ? 0.11 : 0.062;
        q.setFromUnitVectors(up, dir.clone().normalize());
        m4.compose(A.clone().add(B).multiplyScalar(0.5), q, scl.set(thick, len, thick));
        bonds.setMatrixAt(i, m4);
        bonds.setColorAt(i, col.set(hot ? 0xe07b24 : 0x9a8a6d));
      });
      bonds.instanceMatrix.needsUpdate = true;
      if (bonds.instanceColor) bonds.instanceColor.needsUpdate = true;
      g.add(bonds);
      // ghost atoms where drawn bonds end on a periodic image at the frame
      const ghosts = new Map<string, { pos: Vec3; element: string }>();
      for (const bond of model.bonds) {
        const orig = model.atoms[bond.b].pos;
        if (Math.hypot(orig[0]-bond.bPos[0], orig[1]-bond.bPos[1], orig[2]-bond.bPos[2]) > 1e-6)
          ghosts.set(bond.bPos.map(v => v.toFixed(3)).join(','),
            { pos: bond.bPos, element: model.atoms[bond.b].element });
      }
      if (ghosts.size) {
        const ghostMesh = new THREE.InstancedMesh(
          new THREE.SphereGeometry(1, 20, 14),
          new THREE.MeshStandardMaterial({ roughness: 0.4, transparent: true, opacity: 0.45 }),
          ghosts.size);
        [...ghosts.values()].forEach((gh, i) => {
          pos.set(...gh.pos); scl.setScalar(ELEMENTS[gh.element].rBall * 0.9);
          m4.compose(pos, q.identity(), scl);
          ghostMesh.setMatrixAt(i, m4);
          ghostMesh.setColorAt(i, col.set(ELEMENTS[gh.element].color));
        });
        ghostMesh.instanceMatrix.needsUpdate = true;
        if (ghostMesh.instanceColor) ghostMesh.instanceColor.needsUpdate = true;
        g.add(ghostMesh);
      }
    }

    /* supercell frame (parallelepiped) + unit-cell divisions */
    if (st.cellFrame) {
      const n = model.n, vecs = model.cellVecs;
      const corner = (i: number, j: number, k: number) =>
        new THREE.Vector3(...fracToWorld([i, j, k] as Vec3, vecs, n));
      const linePts: THREE.Vector3[] = [];
      const edge = (a: THREE.Vector3, b: THREE.Vector3) => linePts.push(a, b);
      for (const j of [0, n]) for (const k of [0, n]) edge(corner(0, j, k), corner(n, j, k));
      for (const i of [0, n]) for (const k of [0, n]) edge(corner(i, 0, k), corner(i, n, k));
      for (const i of [0, n]) for (const j of [0, n]) edge(corner(i, j, 0), corner(i, j, n));
      const frameGeo = new THREE.BufferGeometry().setFromPoints(linePts);
      g.add(new THREE.LineSegments(frameGeo,
        new THREE.LineBasicMaterial({ color: 0x8a3f0e, transparent: true, opacity: 0.9 })));
      if (n > 1) {
        const divPts: THREE.Vector3[] = [];
        for (let s = 1; s < n; s++) {
          for (const j of [0, n]) for (const k of [0, n]) divPts.push(corner(s, j, k), corner(s, j, k));
          divPts.push(corner(s, 0, 0), corner(s, n, 0), corner(s, 0, n), corner(s, n, n),
                      corner(s, 0, 0), corner(s, 0, n), corner(s, n, 0), corner(s, n, n));
          divPts.push(corner(0, s, 0), corner(n, s, 0), corner(0, s, n), corner(n, s, n),
                      corner(0, s, 0), corner(0, s, n), corner(n, s, 0), corner(n, s, n));
          divPts.push(corner(0, 0, s), corner(n, 0, s), corner(0, n, s), corner(n, n, s),
                      corner(0, 0, s), corner(0, n, s), corner(n, 0, s), corner(n, n, s));
        }
        g.add(new THREE.LineSegments(
          new THREE.BufferGeometry().setFromPoints(divPts),
          new THREE.LineBasicMaterial({ color: 0xb45a1b, transparent: true, opacity: 0.28 })));
      }
      const cornerGeo = new THREE.SphereGeometry(0.06, 10, 8);
      const cornerMat = new THREE.MeshBasicMaterial({ color: 0x8a3f0e });
      for (const i of [0, n]) for (const j of [0, n]) for (const k of [0, n]) {
        const c = new THREE.Mesh(cornerGeo, cornerMat);
        c.position.copy(corner(i, j, k)); g.add(c);
      }
    }

    /* Miller plane section polygon */
    if (section.polygonFrac.length >= 3) {
      const pts = section.polygonFrac.map(p =>
        new THREE.Vector3(...fracToWorld(p, model.cellVecs, model.n)));
      const shapeGeo = new THREE.BufferGeometry();
      const verts: number[] = [];
      for (let i = 1; i < pts.length - 1; i++) {
        verts.push(...pts[0].toArray(), ...pts[i].toArray(), ...pts[i + 1].toArray());
      }
      shapeGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      shapeGeo.computeVertexNormals();
      /* clean translucent amber fill; crisp tube edges (1px lines vanish) */
      const planeMesh = new THREE.Mesh(shapeGeo, new THREE.MeshBasicMaterial({
        color: 0xf2a950, transparent: true, opacity: 0.20,
        side: THREE.DoubleSide, depthWrite: false,
      }));
      planeMesh.renderOrder = 2;
      g.add(planeMesh);
      const edgeMat = new THREE.MeshBasicMaterial({ color: 0xa34d0d });
      const up = new THREE.Vector3(0, 1, 0);
      for (let i = 0; i < pts.length; i++) {
        const A = pts[i], B = pts[(i + 1) % pts.length];
        const dir = B.clone().sub(A), len = dir.length();
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, len, 8), edgeMat);
        tube.position.copy(A).add(B).multiplyScalar(0.5);
        tube.quaternion.setFromUnitVectors(up, dir.normalize());
        tube.renderOrder = 4;
        g.add(tube);
      }
    }

    /* cation coordination polyhedron (translucent hull of neighbours) */
    if (st.polyhedron) {
      const centreId = sel != null && model.atoms[sel].role === 'cation'
        ? sel : centralCation(model);
      const nbEntries = neighborEntries(model, centreId);
      if (nbEntries.length >= 4) {
        const hullPts = nbEntries.map(e => new THREE.Vector3(...e.pos));
        const hullGeo = new ConvexGeometry(hullPts);
        const hull = new THREE.Mesh(hullGeo, new THREE.MeshStandardMaterial({
          color: 0x16697a, transparent: true, opacity: 0.24,
          side: THREE.DoubleSide, depthWrite: false, roughness: 0.35,
        }));
        hull.renderOrder = 3;
        g.add(hull);
        g.add(new THREE.LineSegments(
          new THREE.EdgesGeometry(hullGeo, 12),
          new THREE.LineBasicMaterial({ color: 0x0d4a57, transparent: true, opacity: 0.8 })));
      }
    }

    this.world.add(g);
    this.modelGroup = g;
  }

  private bindPointer() {
    const el = this.holder;
    el.addEventListener('pointerdown', e => {
      this.pointers.set(e.pointerId, [e.clientX, e.clientY]);
      this.dragging = true; this.moved = 0;
      this.lastX = e.clientX; this.lastY = e.clientY;
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove', e => {
      if (!this.pointers.has(e.pointerId)) return;
      this.pointers.set(e.pointerId, [e.clientX, e.clientY]);
      if (this.pointers.size === 2) {
        const [p, q2] = [...this.pointers.values()];
        const d = Math.hypot(p[0] - q2[0], p[1] - q2[1]);
        if (this.pinch) this.radius = THREE.MathUtils.clamp(this.radius * this.pinch / d, 6, 30);
        this.pinch = d; this.moved += 10; this.placeCamera(); return;
      }
      if (!this.dragging) return;
      const dx = e.clientX - this.lastX, dy = e.clientY - this.lastY;
      this.moved += Math.abs(dx) + Math.abs(dy);
      this.theta -= dx * 0.006;
      this.phi = THREE.MathUtils.clamp(this.phi - dy * 0.005, 0.25, 2.6);
      this.lastX = e.clientX; this.lastY = e.clientY;
      this.placeCamera();
    });
    const end = (e: PointerEvent) => {
      const wasClick = this.dragging && this.moved < 6 && this.pointers.size === 1;
      this.pointers.delete(e.pointerId); this.pinch = 0;
      if (this.pointers.size === 0) this.dragging = false;
      if (wasClick && this.atomMesh) {
        const r = el.getBoundingClientRect();
        const ndc = new THREE.Vector2(
          ((e.clientX - r.left) / r.width) * 2 - 1,
          -((e.clientY - r.top) / r.height) * 2 + 1);
        this.ray.setFromCamera(ndc, this.camera);
        const hits = this.ray.intersectObject(this.atomMesh, false);
        if (hits.length && hits[0].instanceId != null) this.onPick(hits[0].instanceId);
      }
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('wheel', e => {
      e.preventDefault();
      this.radius = THREE.MathUtils.clamp(this.radius + Math.sign(e.deltaY) * 1.1, 6, 30);
      this.placeCamera();
    }, { passive: false });
  }
}
